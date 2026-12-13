import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  parseBlogMeta,
  stripBlogMeta,
  isHtmlContent,
  readingMinutes,
  formatBlogDate,
  BLOG_AUTHOR,
  SITE_URL,
} from "@/lib/blog";

export const Route = createFileRoute("/blog/$postId")({
  head: () => ({
    meta: [
      { title: "مقال — معلوم" },
      { name: "description", content: "اقرأ المقال على منصة معلوم" },
    ],
  }),
  component: BlogPostPage,
});

interface Post {
  id: string;
  title: string;
  content: string | null;
  excerpt: string | null;
  image_url: string | null;
  published_at: string | null;
  created_at: string;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function setMetaTag(attr: string, key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`,
  );
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** Add stable ids to every <h2> and return the table of contents. */
function buildToc(html: string): { html: string; toc: { id: string; label: string }[] } {
  const toc: { id: string; label: string }[] = [];
  let index = 0;
  const withIds = html.replace(
    /<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi,
    (_match, attrs: string | undefined, inner: string) => {
      index += 1;
      const id = `section-${index}`;
      const label = decodeEntities(inner.replace(/<[^>]+>/g, "")).trim();
      if (label) toc.push({ id, label });
      const existing = attrs || "";
      const cleaned = existing.replace(/\s+id="[^"]*"/i, "");
      return `<h2${cleaned} id="${id}">${inner}</h2>`;
    },
  );
  return { html: withIds, toc };
}

const CONTENT_CLASSES = [
  "max-w-none text-foreground leading-relaxed",
  "[&_h2]:text-2xl [&_h2]:md:text-[1.7rem] [&_h2]:font-extrabold [&_h2]:text-foreground [&_h2]:mt-10 [&_h2]:mb-4 [&_h2]:scroll-mt-24",
  "[&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-foreground [&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:scroll-mt-24",
  "[&_p]:mb-5 [&_p]:leading-8 [&_p]:text-foreground/90",
  "[&_ul]:list-disc [&_ul]:pr-6 [&_ul]:mb-5 [&_ol]:list-decimal [&_ol]:pr-6 [&_ol]:mb-5",
  "[&_li]:mb-2 [&_li]:leading-8 [&_li]:text-foreground/90",
  "[&_a]:text-primary [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4",
  "[&_strong]:text-foreground [&_strong]:font-bold",
  "[&_table]:w-full [&_table]:mb-6 [&_table]:border-collapse [&_table]:text-sm",
  "[&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-3 [&_th]:text-right [&_th]:font-bold",
  "[&_td]:border [&_td]:border-border [&_td]:p-3 [&_td]:align-top",
  "[&_blockquote]:border-r-4 [&_blockquote]:border-primary [&_blockquote]:pr-4 [&_blockquote]:my-6 [&_blockquote]:text-muted-foreground",
  "[&_img]:rounded-2xl [&_img]:my-6 [&_img]:max-w-full",
].join(" ");

function BlogPostPage() {
  const { postId } = Route.useParams();
  const [post, setPost] = useState<Post | null>(null);
  const [related, setRelated] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      let found: Post | null = null;

      if (UUID_RE.test(postId)) {
        const { data } = await supabase
          .from("posts")
          .select("*")
          .eq("id", postId)
          .eq("status", "published")
          .single();
        if (data) found = data as Post;
      }

      // Slug fallback: posts have no slug column, the slug lives in the
      // metadata comment inside content, so match it client-side.
      if (!found) {
        const { data } = await supabase
          .from("posts")
          .select("*")
          .eq("status", "published")
          .order("published_at", { ascending: false });
        const rows = (data || []) as Post[];
        found =
          rows.find((row) => parseBlogMeta(row.content).slug === postId) ||
          null;
        if (found) {
          setRelated(rows.filter((row) => row.id !== found!.id));
        }
      }

      if (found && UUID_RE.test(postId)) {
        const { data } = await supabase
          .from("posts")
          .select("id, title, content, excerpt, image_url, published_at, created_at")
          .eq("status", "published")
          .neq("id", found.id)
          .order("published_at", { ascending: false })
          .limit(9);
        setRelated((data || []) as Post[]);
      }

      setPost(found);
      setLoading(false);
    };
    load();
  }, [postId]);

  const meta = useMemo(() => parseBlogMeta(post?.content), [post]);
  const body = useMemo(() => stripBlogMeta(post?.content), [post]);
  const html = isHtmlContent(body);
  const { html: bodyHtml, toc } = useMemo(
    () => (html ? buildToc(body) : { html: body, toc: [] }),
    [body, html],
  );
  const minutes = readingMinutes(post?.content, meta);
  const canonical = post ? `${SITE_URL}/blog/${post.id}` : `${SITE_URL}/blog`;

  const relatedSorted = useMemo(() => {
    if (!meta.category) return related.slice(0, 3);
    const same = related.filter(
      (row) => parseBlogMeta(row.content).category === meta.category,
    );
    const rest = related.filter((row) => !same.includes(row));
    return [...same, ...rest].slice(0, 3);
  }, [related, meta.category]);

  // Dynamic document title / meta / Open Graph / canonical / JSON-LD.
  useEffect(() => {
    if (!post) return;
    const title = meta.meta_title || `${post.title} | معلوم`;
    const description = meta.meta_description || post.excerpt || "";
    const previousTitle = document.title;
    document.title = title;

    setMetaTag("name", "description", description);
    if (meta.keywords?.length) {
      setMetaTag("name", "keywords", meta.keywords.join("، "));
    }
    setMetaTag("property", "og:type", "article");
    setMetaTag("property", "og:title", title);
    setMetaTag("property", "og:description", description);
    setMetaTag("property", "og:url", canonical);
    setMetaTag("property", "og:site_name", "منصة معلوم");
    setMetaTag("property", "og:locale", "ar_AR");
    if (post.image_url) setMetaTag("property", "og:image", post.image_url);
    setMetaTag("name", "twitter:card", "summary_large_image");
    setMetaTag("name", "twitter:title", title);
    setMetaTag("name", "twitter:description", description);
    if (post.image_url) setMetaTag("name", "twitter:image", post.image_url);
    if (post.published_at) {
      setMetaTag("property", "article:published_time", post.published_at);
    }
    if (meta.category) {
      setMetaTag("property", "article:section", meta.category);
    }

    let canonicalEl = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!canonicalEl) {
      canonicalEl = document.createElement("link");
      canonicalEl.setAttribute("rel", "canonical");
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute("href", canonical);

    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: post.title,
        description,
        image: post.image_url ? [post.image_url] : undefined,
        datePublished: post.published_at || post.created_at,
        dateModified: post.published_at || post.created_at,
        author: { "@type": "Organization", name: BLOG_AUTHOR, url: SITE_URL },
        publisher: {
          "@type": "Organization",
          name: BLOG_AUTHOR,
          url: SITE_URL,
        },
        mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
        articleSection: meta.category,
        keywords: meta.keywords?.join(", "),
        inLanguage: "ar",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "الرئيسية", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "المدونة",
            item: `${SITE_URL}/blog`,
          },
          { "@type": "ListItem", position: 3, name: post.title, item: canonical },
        ],
      },
    ];
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "blog-article-jsonld";
    script.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(script);

    return () => {
      document.title = previousTitle;
      script.remove();
    };
  }, [post, meta, canonical]);

  if (loading) {
    return (
      <div className="py-12">
        <div className="mx-auto max-w-3xl px-4 space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-40" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-bold text-foreground mb-4">المقال غير موجود</h1>
        <Link to="/blog">
          <Button variant="hero">العودة للمدونة</Button>
        </Link>
      </div>
    );
  }

  const shareUrl = encodeURIComponent(canonical);
  const shareTitle = encodeURIComponent(post.title);
  const shareLinks = [
    {
      label: "واتساب",
      href: `https://wa.me/?text=${shareTitle}%20${shareUrl}`,
    },
    {
      label: "إكس (تويتر)",
      href: `https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}`,
    },
    {
      label: "فيسبوك",
      href: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`,
    },
    {
      label: "تيليجرام",
      href: `https://t.me/share/url?url=${shareUrl}&text=${shareTitle}`,
    },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(canonical);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="py-12 lg:py-16">
      <article className="mx-auto max-w-3xl px-4 sm:px-6">
        <nav aria-label="مسار التنقل" className="text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">الرئيسية</Link>
          <span className="mx-2">/</span>
          <Link to="/blog" className="hover:text-primary">المدونة</Link>
          {meta.category && (
            <>
              <span className="mx-2">/</span>
              <span>{meta.category}</span>
            </>
          )}
        </nav>

        <div className="mb-8">
          {meta.category && (
            <span className="inline-block text-xs font-bold text-primary bg-primary/10 rounded-full px-3 py-1 mb-4">
              {meta.category}
            </span>
          )}
          <h1 className="text-3xl md:text-4xl font-extrabold text-foreground leading-tight mb-4">
            {post.title}
          </h1>
          {post.excerpt && (
            <p className="text-muted-foreground text-lg leading-relaxed mb-5">
              {post.excerpt}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{BLOG_AUTHOR}</span>
            <time dateTime={post.published_at || post.created_at}>
              {formatBlogDate(post.published_at || post.created_at)}
            </time>
            <span>وقت القراءة: {minutes} دقائق</span>
          </div>
        </div>

        {post.image_url && (
          <div className="rounded-2xl overflow-hidden mb-8">
            <img src={post.image_url} alt={post.title} className="w-full h-auto" />
          </div>
        )}

        {toc.length > 1 && (
          <aside className="bg-card border border-border rounded-2xl p-5 mb-10">
            <h2 className="font-extrabold text-foreground mb-3">محتويات المقال</h2>
            <ol className="space-y-2 text-sm">
              {toc.map((item, i) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} className="text-muted-foreground hover:text-primary">
                    {i + 1}. {item.label}
                  </a>
                </li>
              ))}
            </ol>
          </aside>
        )}

        {html ? (
          <div
            className={CONTENT_CLASSES}
            style={{ direction: "rtl" }}
            dangerouslySetInnerHTML={{ __html: bodyHtml }}
          />
        ) : (
          <div className={CONTENT_CLASSES} style={{ direction: "rtl" }}>
            {body ? (
              body
                .split("\n")
                .map((para, i) =>
                  para.trim() ? (
                    <p key={i} className="mb-4 text-foreground/90">{para}</p>
                  ) : null,
                )
            ) : (
              <p className="text-muted-foreground">لا يوجد محتوى لهذا المقال</p>
            )}
          </div>
        )}

        {meta.tags && meta.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-10">
            {meta.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs font-semibold bg-muted text-muted-foreground rounded-full px-3 py-1"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="border-t border-border mt-10 pt-6">
          <p className="font-bold text-foreground mb-3">شارك المقال</p>
          <div className="flex flex-wrap gap-2">
            {shareLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold border border-border rounded-full px-4 py-2 hover:border-primary hover:text-primary"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={copyLink}
              className="text-sm font-semibold border border-border rounded-full px-4 py-2 hover:border-primary hover:text-primary"
            >
              {copied ? "تم نسخ الرابط ✓" : "نسخ الرابط"}
            </button>
          </div>
        </div>

        <div className="gradient-hero rounded-2xl p-6 md:p-8 mt-10 text-center">
          <h2 className="text-2xl font-extrabold text-white mb-3">
            جاهز تبدأ التعلم مع معلوم؟
          </h2>
          <p className="text-white/85 mb-5 leading-relaxed">
            أكثر من 750 درسًا في 8 دورات للتحصيلي وSAAT، بسعر 80 ريالًا للدورة
            الواحدة، شرح من الصفر خطوة بخطوة.
          </p>
          <Link to="/courses">
            <Button variant="secondary" size="lg">تصفح الدورات</Button>
          </Link>
        </div>

        {relatedSorted.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-extrabold text-foreground mb-6">
              مقالات ذات صلة
            </h2>
            <div className="grid sm:grid-cols-3 gap-5">
              {relatedSorted.map((row) => {
                const rowMeta = parseBlogMeta(row.content);
                return (
                  <Link
                    key={row.id}
                    to="/blog/$postId"
                    params={{ postId: row.id }}
                    className="bg-card rounded-2xl border border-border overflow-hidden card-hover block"
                  >
                    <div className="h-32 overflow-hidden">
                      {row.image_url ? (
                        <img
                          src={row.image_url}
                          alt={row.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full gradient-hero" />
                      )}
                    </div>
                    <div className="p-4">
                      {rowMeta.category && (
                        <span className="text-xs font-bold text-primary">
                          {rowMeta.category}
                        </span>
                      )}
                      <h3 className="font-bold text-foreground mt-1 mb-2 line-clamp-2">
                        {row.title}
                      </h3>
                      <span className="text-xs text-muted-foreground">
                        {readingMinutes(row.content, rowMeta)} دقائق قراءة
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
