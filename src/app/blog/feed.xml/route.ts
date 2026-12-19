import { getAllPosts } from "@/lib/blog";
import { blogPostPath } from "@/lib/blog-urls";

export function GET() {
  const posts = getAllPosts();
  const siteUrl = "https://mmishchenko.dev";

  const items = posts
    .map(
      (post) => `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${siteUrl}${escapeXml(blogPostPath(post.slug))}</link>
      <guid isPermaLink="true">${siteUrl}${escapeXml(blogPostPath(post.slug))}</guid>
      <description>${escapeXml(post.description)}</description>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
    </item>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Maksym Mishchenko — Blog</title>
    <link>${siteUrl}/blog</link>
    <description>Software engineering, security, and building tools that solve real problems.</description>
    <language>en</language>
    <atom:link href="${siteUrl}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "s-maxage=3600, stale-while-revalidate",
    },
  });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
