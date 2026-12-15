import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { parseBlogMeta } from "@/lib/blog";
import { SITE_URL } from "@/lib/site-url";

// Dynamic sitemap generated from live data: static public pages plus every
// published course, published blog post (slug URL when available) and active
// private-lesson package. Admin/auth/checkout routes are never included.

interface SitemapEntry {
  loc: string;
  lastmod?: string | null;
  changefreq: string;
  priority: string;
}

const STATIC_PAGES: SitemapEntry[] = [
  { loc: "/", changefreq: "daily", priority: "1.0" },
  { loc: "/courses", changefreq: "daily", priority: "0.9" },
  { loc: "/blog", changefreq: "weekly", priority: "0.8" },
  { loc: "/categories", changefreq: "weekly", priority: "0.8" },
  { loc: "/private-lessons", changefreq: "weekly", priority: "0.8" },
  { loc: "/tutoring", changefreq: "weekly", priority: "0.8" },
  { loc: "/live-classes", changefreq: "weekly", priority: "0.7" },
  { loc: "/quizzes", changefreq: "weekly", priority: "0.7" },
  { loc: "/books", changefreq: "weekly", priority: "0.6" },
  { loc: "/about", changefreq: "monthly", priority: "0.6" },
  { loc: "/contact", changefreq: "monthly", priority: "0.5" },
  { loc: "/teach-with-us", changefreq: "monthly", priority: "0.5" },
  { loc: "/privacy", changefreq: "yearly", priority: "0.3" },
  { loc: "/terms", changefreq: "yearly", priority: "0.3" },
  { loc: "/refund", changefreq: "yearly", priority: "0.3" },
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lastmodDate(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
}

async function buildSitemap(): Promise<string> {
  const entries: SitemapEntry[] = [...STATIC_PAGES];

  const [coursesResult, postsResult, packagesResult] = await Promise.all([
    supabase
      .from("courses")
      .select("id, updated_at")
      .eq("is_published", true)
      .order("updated_at", { ascending: false }),
    supabase
      .from("posts")
      .select("id, excerpt, published_at, updated_at")
      .eq("status", "published")
      .order("published_at", { ascending: false }),
    supabase
      .from("private_lesson_packages")
      .select("slug, updated_at")
      .eq("is_active", true),
  ]);

  for (const course of coursesResult.data || []) {
    entries.push({
      loc: `/courses/${course.id}`,
      lastmod: lastmodDate(course.updated_at),
      changefreq: "weekly",
      priority: "0.9",
    });
  }

  for (const post of postsResult.data || []) {
    const slug = parseBlogMeta(post.excerpt).slug;
    entries.push({
      loc: `/blog/${slug || post.id}`,
      lastmod: lastmodDate(post.updated_at || post.published_at),
      changefreq: "monthly",
      priority: "0.7",
    });
  }

  for (const pkg of packagesResult.data || []) {
    if (!pkg.slug) continue;
    entries.push({
      loc: `/private-lessons/${pkg.slug}`,
      lastmod: lastmodDate(pkg.updated_at),
      changefreq: "monthly",
      priority: "0.7",
    });
  }

  const urls = entries
    .map((entry) => {
      const lastmod = entry.lastmod
        ? `<lastmod>${entry.lastmod}</lastmod>`
        : "";
      return `  <url><loc>${escapeXml(`${SITE_URL}${entry.loc}`)}</loc>${lastmod}<changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const xml = await buildSitemap();
          return new Response(xml, {
            headers: {
              "Content-Type": "application/xml; charset=utf-8",
              "Cache-Control":
                "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
            },
          });
        } catch {
          // Never serve a broken sitemap: fall back to the static pages.
          const urls = STATIC_PAGES.map(
            (entry) =>
              `  <url><loc>${escapeXml(`${SITE_URL}${entry.loc}`)}</loc><changefreq>${entry.changefreq}</changefreq><priority>${entry.priority}</priority></url>`,
          ).join("\n");
          return new Response(
            `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
            {
              headers: {
                "Content-Type": "application/xml; charset=utf-8",
                "Cache-Control": "public, max-age=0, s-maxage=300",
              },
            },
          );
        }
      },
    },
  },
});
