// Blog metadata helpers.
//
// The `posts` table has no slug / category / SEO columns, so article
// metadata is stored as an HTML comment at the top of `content`:
//   <!--MA3LUM_META:{...json...}-->
// These helpers parse it back out and strip it before rendering.

export interface BlogMeta {
  slug?: string;
  meta_title?: string;
  meta_description?: string;
  keywords?: string[];
  category?: string;
  tags?: string[];
  reading_minutes?: number;
}

const META_RE = /<!--MA3LUM_META:([\s\S]*?)-->/;

export function parseBlogMeta(content: string | null | undefined): BlogMeta {
  if (!content) return {};
  const match = content.match(META_RE);
  if (!match) return {};
  try {
    return JSON.parse(match[1]) as BlogMeta;
  } catch {
    return {};
  }
}

export function stripBlogMeta(content: string | null | undefined): string {
  if (!content) return "";
  return content.replace(META_RE, "").trim();
}

export function isHtmlContent(content: string): boolean {
  return /<\s*(p|h2|h3|ul|ol|table|blockquote)[\s>]/i.test(content);
}

export function estimateReadingMinutes(content: string | null | undefined): number {
  const text = stripBlogMeta(content).replace(/<[^>]+>/g, " ");
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

export function readingMinutes(
  content: string | null | undefined,
  meta: BlogMeta,
): number {
  return meta.reading_minutes && meta.reading_minutes > 0
    ? meta.reading_minutes
    : estimateReadingMinutes(content);
}

export function formatBlogDate(date: string): string {
  return new Date(date).toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function thumbUrl(url: string | null | undefined, width = 640): string | undefined {
  if (!url) return undefined;
  return url.replace(/([?&]sz=)w\d+/, `$1w${width}`);
}

export const BLOG_AUTHOR = "منصة معلوم";
export const SITE_URL = "https://ma3lum.vercel.app";
