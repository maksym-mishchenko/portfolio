import { NextRequest } from "next/server";
import { z } from "zod";
import { githubBlogFileUrl } from "@/lib/blog-urls";
import { safeEqual } from "@/lib/safe-equal";

const STAGING_SECRET = process.env.STAGING_SECRET ?? "";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN ?? "";

const approveRequestSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
});

const githubFileSchema = z.object({
  content: z.string().min(1),
  sha: z.string().min(1),
});

const githubWriteResultSchema = z.object({
  commit: z
    .object({
      sha: z.string().min(1),
    })
    .optional(),
});

function isAuthorized(request: NextRequest): boolean {
  const cookieStore = request.cookies;
  return safeEqual(cookieStore.get("staging_auth")?.value, STAGING_SECRET);
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = approveRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid slug" }, { status: 400 });
  }
  const { slug } = parsed.data;

  if (!GITHUB_TOKEN) {
    return Response.json({ error: "GitHub token not configured" }, { status: 500 });
  }

  const apiUrl = githubBlogFileUrl(slug);

  // Fetch current file
  const existing = await fetch(apiUrl, {
    redirect: "error",
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github.v3+json",
    },
  });

  if (!existing.ok) {
    return Response.json({ error: "Post not found" }, { status: 404 });
  }

  const fileData = githubFileSchema.safeParse(await existing.json());
  if (!fileData.success) {
    return Response.json({ error: "Unexpected GitHub file response" }, { status: 502 });
  }

  const currentContent = Buffer.from(fileData.data.content, "base64").toString("utf-8");

  // Remove draft: true from frontmatter
  const updated = currentContent
    .replace(/^draft:\s*true\s*\n/m, "")
    .replace(/^draft:\s*false\s*\n/m, "");

  const res = await fetch(apiUrl, {
    redirect: "error",
    method: "PUT",
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: "application/vnd.github.v3+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: `blog: publish "${slug}"`,
      content: Buffer.from(updated).toString("base64"),
      sha: fileData.data.sha,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return Response.json({ error: "GitHub API error", details: err }, { status: 502 });
  }

  const result = githubWriteResultSchema.safeParse(await res.json());

  return Response.json({
    success: true,
    url: `https://mmishchenko.dev/blog/${slug}`,
    commit: result.success ? result.data.commit?.sha.slice(0, 7) : undefined,
  });
}
