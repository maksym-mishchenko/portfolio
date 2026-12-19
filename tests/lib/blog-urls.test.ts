import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/blog/feed.xml/route";
import { blogPostPath } from "@/lib/blog-urls";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("blog URLs", () => {
  it("keeps navigation, feed links and permalinks consistent", async () => {
    const blog = await import("@/lib/blog");
    vi.spyOn(blog, "getAllPosts").mockReturnValue([
      { ...blog.getAllPosts()[0], slug: "Café & Tea" },
    ]);
    const path = blogPostPath("Café & Tea");
    expect(path).toBe("/blog/Caf%C3%A9%20%26%20Tea");
    const xml = await GET().text();
    expect(xml).toContain(`<link>https://mmishchenko.dev${path}</link>`);
    expect(xml).toContain(`<guid isPermaLink="true">https://mmishchenko.dev${path}</guid>`);
  });

  it.each(["publish", "approve"])("uses the same GitHub file for %s reads and writes", async (action) => {
    const auth = crypto.randomUUID();
    vi.stubEnv("BLOG_PUBLISH_SECRET", auth);
    vi.stubEnv("STAGING_SECRET", auth);
    vi.stubEnv("GITHUB_TOKEN", crypto.randomUUID());
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({
        sha: "abc123",
        content: Buffer.from("---\ndraft: true\n---\nPost").toString("base64"),
      }))
      .mockResolvedValueOnce(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    const { POST } = action === "publish"
      ? await import("@/app/api/blog/publish/route")
      : await import("@/app/api/staging/approve/route");
    const response = await POST(new NextRequest("https://example.org/", {
      method: "POST",
      headers: action === "publish" ? { "x-publish-secret": auth } : { cookie: `staging_auth=${auth}` },
      body: JSON.stringify({ slug: "notes-2026", title: "Notes", content: "Post" }),
    }));
    expect(response.status).toBe(200);
    expect(fetchMock.mock.calls.map(([url, options]) => [
      String(url), options?.method ?? "GET", options?.redirect,
    ])).toEqual(["GET", "PUT"].map(method => [
      "https://api.github.com/repos/maksym-mishchenko/portfolio/contents/content/blog/notes-2026.mdx",
      method,
      "error",
    ]));
  });
});
