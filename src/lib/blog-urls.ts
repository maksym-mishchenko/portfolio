export function blogPostPath(slug: string): string {
  return `/blog/${encodeURIComponent(slug)}`;
}

export function githubBlogFileUrl(slug: string): URL {
  const url = new URL("https://api.github.com");
  url.pathname = `/repos/maksym-mishchenko/portfolio/contents/content/blog/${encodeURIComponent(slug)}.mdx`;
  return url;
}
