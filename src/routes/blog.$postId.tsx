import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Copy,
  ListOrdered,
  Newspaper,
  Share2,
  Sparkles,
  User,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  parseBlogMeta,
  stripBlogMeta,
  isHtmlContent,
  readingMinutes,
  formatBlogDate,
  thumbUrl,
  BLOG_AUTHOR,
  SITE_URL,
} from "@/lib/blog";

interface PostSeo {
  id: string;
  title: string;
  excerpt: string | null;
  image_url: string | null;
  published_at: string | null;
  created_at: string;
  slug: string | null;
}

const BLOG_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/blog/$postId")({
  loader: async ({ params }): Promise<{ post: PostSeo | null }> => {
    try {
      const columns =
        "id, title, excerpt, image_url, published_at, created_at";
      if (BLOG_UUID_RE.test(params.postId)) {
        const { data } = await supabase
          .from("posts")
          .select(columns)
          .eq("id", params.postId)
          .eq("status", "published")
          .single();
        if (!data) return { post: null };
        const slug = parseBlogMeta(data.excerpt).slug || null;
        // Old UUID links permanently move to the readable slug URL.
        if (slug && slug !== params.postId) {
          throw redirect({
            to: "/blog/$postId",
            params: { postId: slug },
            replace: true,
          });
        }
        return { post: { ...(data as Omit<PostSeo, "slug">), slug } };
      }
      const { data: rows } = await supabase
        .from("posts")
        .select(columns)
        .eq("status", "published");
      const match = (rows || []).find(
        (row) => parseBlogMeta(row.excerpt).slug === params.postId,
      );
      if (!match) return { post: null };
      return {
        post: {
          ...(match as Omit<PostSeo, "slug">),
          slug: params.postId,
        },
      };
    } catch (error) {
      // Re-throw redirects; swallow data errors so the page still renders.
      if (error && typeof error === "object" && "to" in error) throw error;
      return { post: null };
    }
  },
  head: ({ loaderData, params }) => {
    const post = loaderData?.post;
    if (!post) {
      return {
        meta: [
          { title: "مقال — معلوم التعليمية" },
          { name: "description", content: "اقرأ المقال على منصة معلوم التعليمية" },
        ],
      };
    }
    const meta = parseBlogMeta(post.excerpt);
    const canonical = `${SITE_URL}/blog/${post.slug || params.postId}`;
    const title = `${meta.meta_title || post.title} — معلوم التعليمية`;
    const description = (
      meta.meta_description ||
      stripBlogMeta(post.excerpt) ||
      `${post.title} — اقرأ المقال على منصة معلوم التعليمية`
    )
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
    const image = post.image_url || `${SITE_URL}/logo.png`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: canonical },
        { property: "og:image", content: image },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: canonical }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: post.title,
            description,
            image,
            datePublished: post.published_at || post.created_at,
            author: { "@type": "Organization", name: "معلوم التعليمية" },
            publisher: {
              "@type": "Organization",
              name: "معلوم التعليمية",
              logo: {
                "@type": "ImageObject",
                url: `${SITE_URL}/logo.png`,
              },
            },
            mainEntityOfPage: canonical,
          }),
        },
      ],
    };
  },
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInlineMarkdown(text: string): string {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

/** Converts plain text / simple markdown into clean semantic HTML so unformatted posts look organized. */
function plainTextToHtml(raw: string): string {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let listType: "ul" | "ol" | null = null;

  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    if (line.startsWith("### ")) {
      closeList();
      out.push(`<h3>${formatInlineMarkdown(line.slice(4).trim())}</h3>`);
    } else if (line.startsWith("## ") || line.startsWith("# ")) {
      closeList();
      const text = line.replace(/^#{1,2}\s+/, "").trim();
      out.push(`<h2>${formatInlineMarkdown(text)}</h2>`);
    } else if (/^[-*•]\s+/.test(line)) {
      if (listType !== "ul") {
        closeList();
        listType = "ul";
        out.push("<ul>");
      }
      out.push(`<li>${formatInlineMarkdown(line.replace(/^[-*•]\s+/, ""))}</li>`);
    } else if (/^\d+[.)]\s+/.test(line)) {
      if (listType !== "ol") {
        closeList();
        listType = "ol";
        out.push("<ol>");
      }
      out.push(`<li>${formatInlineMarkdown(line.replace(/^\d+[.)]\s+/, ""))}</li>`);
    } else {
      closeList();
      out.push(`<p>${formatInlineMarkdown(line)}</p>`);
    }
  }
  closeList();
  return out.join("\n");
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
  "max-w-none text-foreground leading-relaxed text-[16px] sm:text-[17px]",
  "[&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-extrabold [&_h2]:text-[#17275B] dark:[&_h2]:text-white [&_h2]:mt-10 [&_h2]:mb-4 [&_h2]:scroll-mt-24 [&_h2]:border-s-4 [&_h2]:border-[#F28B19] [&_h2]:ps-3.5",
  "[&_h3]:text-lg [&_h3]:sm:text-xl [&_h3]:font-bold [&_h3]:text-[#2455B8] dark:[&_h3]:text-blue-400 [&_h3]:mt-7 [&_h3]:mb-3 [&_h3]:scroll-mt-24",
  "[&_p]:mb-5 [&_p]:leading-8 [&_p]:text-foreground/90",
  "[&_ul]:list-disc [&_ul]:ps-6 [&_ul]:mb-5 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:ps-6 [&_ol]:mb-5 [&_ol]:space-y-2",
  "[&_li]:leading-8 [&_li]:text-foreground/90 [&_li]:marker:text-[#F28B19]",
  "[&_a]:text-[#2455B8] dark:[&_a]:text-blue-400 [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-[#F28B19]",
  "[&_strong]:text-[#17275B] dark:[&_strong]:text-white [&_strong]:font-bold",
  "[&_table]:w-full [&_table]:mb-6 [&_table]:border-collapse [&_table]:text-sm [&_table]:rounded-xl [&_table]:overflow-hidden [&_table]:block [&_table]:overflow-x-auto",
  "[&_th]:border [&_th]:border-slate-200 dark:[&_th]:border-slate-700 [&_th]:bg-[#17275B]/5 [&_th]:p-3 [&_th]:text-start [&_th]:font-bold [&_th]:text-[#17275B] dark:[&_th]:text-white",
  "[&_td]:border [&_td]:border-slate-200 dark:[&_td]:border-slate-700 [&_td]:p-3 [&_td]:align-top",
  "[&_blockquote]:border-s-4 [&_blockquote]:border-[#F28B19] [&_blockquote]:bg-[#F5F7FB] dark:[&_blockquote]:bg-slate-800/60 [&_blockquote]:rounded-e-xl [&_blockquote]:p-4 [&_blockquote]:my-6 [&_blockquote]:text-foreground/85",
  "[&_img]:rounded-2xl [&_img]:my-6 [&_img]:max-w-full [&_img]:shadow-md",
].join(" ");

function BlogPostPage() {
  const { postId } = Route.useParams();
  const [post, setPost] = useState<Post | null>(null);
  const [related, setRelated] = useState<Omit<Post, "content">[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / docHeight) * 100))));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      let found: Post | null = null;
      // Related cards never need full article bodies (~397KB of content);
      // category/reading-time metadata lives in `excerpt` too.
      const relatedQuery = supabase
        .from("posts")
        .select("id, title, excerpt, image_url, published_at, created_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(10);
      const postColumns =
        "id, title, content, excerpt, image_url, published_at, created_at";

      if (UUID_RE.test(postId)) {
        const [{ data }, { data: relatedData }] = await Promise.all([
          supabase
            .from("posts")
            .select(postColumns)
            .eq("id", postId)
            .eq("status", "published")
            .single(),
          relatedQuery,
        ]);
        if (data) found = data as Post;
        if (found) {
          setRelated(
            ((relatedData || []) as Omit<Post, "content">[])
              .filter((row) => row.id !== found!.id)
              .slice(0, 9),
          );
        }
      } else {
        // Slug lives in the meta comment duplicated into `excerpt`, so
        // resolving it only needs id+excerpt, then fetch the one article.
        const [{ data: slugRows }, { data: relatedData }] = await Promise.all([
          supabase
            .from("posts")
            .select("id, excerpt")
            .eq("status", "published"),
          relatedQuery,
        ]);
        const match = (slugRows || []).find(
          (row) => parseBlogMeta(row.excerpt).slug === postId,
        );
        if (match) {
          const { data } = await supabase
            .from("posts")
            .select(postColumns)
            .eq("id", match.id)
            .eq("status", "published")
            .single();
          if (data) found = data as Post;
        }
        if (found) {
          setRelated(
            ((relatedData || []) as Omit<Post, "content">[])
              .filter((row) => row.id !== found!.id)
              .slice(0, 9),
          );
        }
      }

      setPost(found);
      setLoading(false);
    };
    load();
  }, [postId]);

  const meta = useMemo(() => parseBlogMeta(post?.content), [post?.content]);
  const body = useMemo(() => stripBlogMeta(post?.content), [post?.content]);
  const html = useMemo(() => isHtmlContent(body), [body]);
  const structuredHtml = useMemo(
    () => (html ? body : body ? plainTextToHtml(body) : ""),
    [html, body],
  );
  const { html: bodyHtml, toc } = useMemo(
    () => (structuredHtml ? buildToc(structuredHtml) : { html: "", toc: [] }),
    [structuredHtml],
  );
  const minutes = useMemo(
    () => (post ? readingMinutes(post.content, meta) : 4),
    [post, meta],
  );
  const canonical = useMemo(
    () => `${SITE_URL}/blog/${meta.slug || post?.id || postId}`,
    [meta.slug, post?.id, postId],
  );
  const relatedSorted = useMemo(() => {
    if (related.length === 0) return [];
    const sameCategory = meta.category
      ? related.filter((r) => parseBlogMeta(r.excerpt).category === meta.category)
      : [];
    const others = related.filter((r) => !sameCategory.includes(r));
    return [...sameCategory, ...others].slice(0, 3);
  }, [related, meta.category]);

  useEffect(() => {
    if (!post) return;
    const previousTitle = document.title;
    const description =
      meta.description ||
      stripBlogMeta(post.excerpt) ||
      `${post.title} — اقرأ المقال على منصة معلوم`;
    document.title = `${post.title} — معلوم التعليمية`;

    setMetaTag("name", "description", description);
    setMetaTag("property", "og:title", post.title);
    setMetaTag("property", "og:description", description);
    setMetaTag("property", "og:type", "article");
    setMetaTag("property", "og:url", canonical);
    if (post.image_url) {
      setMetaTag("property", "og:image", post.image_url);
      setMetaTag("name", "twitter:image", post.image_url);
    }

    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: post.title,
      description,
      image: post.image_url || `${SITE_URL}/logo.png`,
      datePublished: post.published_at || post.created_at,
      author: { "@type": "Organization", name: BLOG_AUTHOR },
      publisher: { "@type": "Organization", name: BLOG_AUTHOR },
      mainEntityOfPage: canonical,
    });
    document.head.appendChild(script);

    return () => {
      document.title = previousTitle;
      script.remove();
    };
  }, [post, meta, canonical]);

  if (loading) {
    return (
      <div className="min-h-[75vh] bg-[#F5F7FB] dark:bg-slate-950 py-12">
        <div className="mx-auto max-w-4xl px-4 space-y-5">
          <Skeleton className="h-8 w-2/3 rounded-xl" />
          <Skeleton className="h-72 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#F5F7FB] dark:bg-slate-950 px-4">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-10 text-center max-w-md w-full shadow-sm">
          <Newspaper size={40} className="mx-auto text-[#2455B8] mb-3" />
          <h1 className="text-2xl font-extrabold text-[#17275B] dark:text-white mb-3">
            المقال غير موجود
          </h1>
          <Link to="/blog">
            <Button className="bg-[#17275B] hover:bg-[#2455B8] text-white rounded-xl">
              العودة للمدونة
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const shareUrl = encodeURIComponent(canonical);
  const shareTitle = encodeURIComponent(post.title);
  const shareLinks = [
    { label: "واتساب", href: `https://wa.me/?text=${shareTitle}%20${shareUrl}` },
    { label: "إكس", href: `https://twitter.com/intent/tweet?text=${shareTitle}&url=${shareUrl}` },
    { label: "فيسبوك", href: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}` },
    { label: "تيليجرام", href: `https://t.me/share/url?url=${shareUrl}&text=${shareTitle}` },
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

  const hasToc = toc.length > 1;

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-slate-950 pb-16">
      {/* Reading Progress Bar */}
      <div className="fixed top-16 sm:top-[4.5rem] inset-x-0 z-30 h-1 bg-slate-200/70 dark:bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-[#2455B8] to-[#F28B19] transition-all duration-150"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      {/* Article Hero Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
              <Link to="/" className="hover:text-[#2455B8] transition-colors">الرئيسية</Link>
              <span>›</span>
              <Link to="/blog" className="hover:text-[#2455B8] transition-colors">المدونة</Link>
              {meta.category && (
                <>
                  <span>›</span>
                  <span className="font-semibold text-[#17275B] dark:text-slate-200">{meta.category}</span>
                </>
              )}
            </nav>
            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2455B8] hover:underline"
            >
              <ArrowRight size={14} />
              <span>كل المقالات</span>
            </Link>
          </div>

          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {meta.category && (
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#17275B] dark:text-amber-300 bg-[#F28B19]/15 border border-[#F28B19]/25 rounded-full px-3 py-1">
                  <Sparkles size={12} className="text-[#F28B19]" />
                  {meta.category}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2455B8] dark:text-blue-300 bg-[#2455B8]/10 rounded-full px-3 py-1">
                <Clock size={12} />
                {minutes} دقائق قراءة
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-[#F5F7FB] dark:bg-slate-800 rounded-full px-3 py-1">
                <Calendar size={12} />
                <time dateTime={post.published_at || post.created_at}>
                  {formatBlogDate(post.published_at || post.created_at)}
                </time>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#17275B] dark:text-white leading-tight mb-4">
              {post.title}
            </h1>

            {post.excerpt && (
              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed border-s-4 border-[#F28B19] ps-4 py-1 mb-5">
                {stripBlogMeta(post.excerpt)}
              </p>
            )}

            <div className="flex items-center gap-2.5 text-sm">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#17275B] text-white">
                <User size={15} />
              </span>
              <div>
                <p className="font-bold text-xs sm:text-sm text-[#17275B] dark:text-slate-100">{BLOG_AUTHOR}</p>
                <p className="text-[11px] text-muted-foreground">فريق التحرير التعليمي</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content + Sticky TOC Sidebar */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8">
        <div
          className={
            hasToc
              ? "grid lg:grid-cols-[1fr_290px] gap-8 items-start"
              : "max-w-4xl mx-auto"
          }
        >
          {/* Article Body Card */}
          <article className="min-w-0 space-y-6">
            {post.image_url && (
              <div className="rounded-3xl overflow-hidden shadow-lg shadow-[#17275B]/10 border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                <img
                  src={thumbUrl(post.image_url, 1024)}
                  alt={post.title}
                  width={1200}
                  height={675}
                  fetchPriority="high"
                  decoding="async"
                  className="w-full max-h-[460px] object-cover"
                />
              </div>
            )}

            {/* Mobile TOC */}
            {hasToc && (
              <aside className="lg:hidden bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                <h2 className="font-extrabold text-sm text-[#17275B] dark:text-white mb-3 flex items-center gap-2">
                  <ListOrdered size={16} className="text-[#F28B19]" />
                  <span>محتويات المقال</span>
                </h2>
                <ol className="space-y-2 text-sm">
                  {toc.map((item, i) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="text-muted-foreground hover:text-[#2455B8] font-medium transition-colors"
                      >
                        {i + 1}. {item.label}
                      </a>
                    </li>
                  ))}
                </ol>
              </aside>
            )}

            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-10 shadow-sm">
              {bodyHtml ? (
                <div
                  className={CONTENT_CLASSES}
                  style={{ direction: "rtl" }}
                  dangerouslySetInnerHTML={{ __html: bodyHtml }}
                />
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  لا يوجد محتوى لهذا المقال حالياً.
                </p>
              )}

              {meta.tags && meta.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-10 pt-6 border-t border-slate-100 dark:border-slate-800">
                  {meta.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs font-bold bg-[#F5F7FB] dark:bg-slate-800 text-[#17275B] dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 rounded-full px-3 py-1"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Share Bar */}
              <div className="border-t border-slate-100 dark:border-slate-800 mt-8 pt-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#17275B] dark:text-white">
                  <Share2 size={16} className="text-[#F28B19]" />
                  <span>شارك المقال:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {shareLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold border border-slate-200 dark:border-slate-700 bg-[#F5F7FB] dark:bg-slate-800 rounded-full px-3.5 py-2 hover:border-[#2455B8] hover:text-[#2455B8] transition-colors"
                    >
                      {link.label}
                    </a>
                  ))}
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 text-xs font-bold border border-slate-200 dark:border-slate-700 bg-[#F5F7FB] dark:bg-slate-800 rounded-full px-3.5 py-2 hover:border-[#2455B8] hover:text-[#2455B8] transition-colors"
                  >
                    {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    <span>{copied ? "تم النسخ" : "نسخ الرابط"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom CTA */}
            <div className="rounded-3xl bg-gradient-to-br from-[#17275B] via-[#1E3A8A] to-[#2455B8] p-7 sm:p-9 text-center text-white shadow-lg shadow-[#17275B]/15">
              <h2 className="text-xl sm:text-2xl font-extrabold mb-2.5">
                جاهز لتطوير مستواك مع معلوم؟
              </h2>
              <p className="text-white/85 text-sm sm:text-base mb-5 max-w-xl mx-auto leading-relaxed">
                اكتشف دوراتنا التفاعلية وكتبنا الرقمية المصممة بعناية لتفهم المواد خطوة بخطوة.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link to="/courses">
                  <Button className="bg-[#F28B19] hover:bg-[#d97810] text-white font-bold rounded-xl px-6 gap-2" size="lg">
                    <BookOpen size={17} />
                    <span>تصفح الدورات</span>
                  </Button>
                </Link>
                <Link to="/books">
                  <Button variant="outline" className="border-white/30 bg-white/10 hover:bg-white/20 text-white rounded-xl px-6" size="lg">
                    مكتبة معلوم
                  </Button>
                </Link>
              </div>
            </div>
          </article>

          {/* Desktop Sticky TOC Sidebar */}
          {hasToc && (
            <aside className="hidden lg:block sticky top-24 space-y-5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                <h2 className="font-extrabold text-sm text-[#17275B] dark:text-white mb-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <ListOrdered size={16} className="text-[#F28B19]" />
                  <span>محتويات المقال</span>
                </h2>
                <ol className="space-y-2.5 text-xs sm:text-sm">
                  {toc.map((item, i) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="flex items-start gap-2 text-muted-foreground hover:text-[#2455B8] font-medium transition-colors leading-snug"
                      >
                        <span className="text-[11px] font-bold text-[#F28B19] tabular-nums shrink-0 mt-0.5">
                          {i + 1}.
                        </span>
                        <span>{item.label}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl bg-gradient-to-br from-[#17275B] to-[#2455B8] p-5 text-white shadow-md">
                <p className="text-xs font-bold text-[#F28B19] mb-1">منصة معلوم</p>
                <h3 className="font-extrabold text-sm mb-2">ابدأ رحلتك التعليمية الآن</h3>
                <p className="text-xs text-white/80 mb-4 leading-relaxed">
                  شروحات مبسطة، اختبارات تفاعلية، وشهادات معتمدة.
                </p>
                <Link to="/courses">
                  <Button size="sm" className="w-full bg-white text-[#17275B] hover:bg-white/90 font-bold rounded-xl">
                    استكشف الكورسات
                  </Button>
                </Link>
              </div>
            </aside>
          )}
        </div>

        {/* Related Articles (3D-spine Ma3lum cards) */}
        {relatedSorted.length > 0 && (
          <section className="mt-14">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="text-2xl font-extrabold text-[#17275B] dark:text-white">
                مقالات ذات صلة
              </h2>
              <Link to="/blog" className="text-xs font-bold text-[#2455B8] hover:underline">
                عرض كل المقالات
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedSorted.map((row) => {
                const rowMeta = parseBlogMeta(row.excerpt);
                return (
                  <Link
                    key={row.id}
                    to="/blog/$postId"
                    params={{
                      postId: parseBlogMeta(row.excerpt).slug || row.id,
                    }}
                    className="group relative flex h-full flex-col overflow-hidden rounded-2xl rounded-s-md border border-slate-200/90 dark:border-slate-800 border-s-[6px] border-s-[#17275B] bg-white dark:bg-slate-900 shadow-md transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl"
                  >
                    <div className="relative h-44 overflow-hidden bg-gradient-to-br from-[#17275B] to-[#2455B8]">
                      {row.image_url ? (
                        <img
                          src={thumbUrl(row.image_url, 400)}
                          alt={row.title}
                          width={640}
                          height={360}
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white">
                          <Newspaper size={28} className="text-[#F28B19]" />
                        </div>
                      )}
                      {rowMeta.category && (
                        <span className="absolute top-3 start-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#17275B] shadow-sm">
                          {rowMeta.category}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-extrabold text-sm sm:text-base text-[#17275B] dark:text-white mb-2 line-clamp-2 group-hover:text-[#2455B8] transition-colors">
                        {row.title}
                      </h3>
                      <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-[#2455B8]">
                        <span>{readingMinutes(null, rowMeta)} دقائق قراءة</span>
                        <ArrowLeft size={14} className="transition-transform group-hover:-translate-x-1" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
