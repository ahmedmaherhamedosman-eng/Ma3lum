import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, Calendar, Clock, FileText, Newspaper, Search, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { parseBlogMeta, readingMinutes, formatBlogDate, stripBlogMeta, thumbUrl } from "@/lib/blog";
import { readCache, writeCache } from "@/lib/swr-cache";

export const Route = createFileRoute("/blog/")({
  head: () => ({
    meta: [
      { title: "المدونة — معلوم التعليمية" },
      { name: "description", content: "مقالات ونصائح تعليمية من فريق منصة معلوم" },
      { property: "og:title", content: "المدونة — معلوم التعليمية" },
      { property: "og:description", content: "مقالات ونصائح تعليمية من فريق منصة معلوم" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://ma3lum.vercel.app/blog" },
    ],
    links: [{ rel: "canonical", href: "https://ma3lum.vercel.app/blog" }],
  }),
  component: BlogPage,
});

interface Post {
  id: string;
  title: string;
  excerpt: string | null;
  image_url: string | null;
  published_at: string | null;
  created_at: string;
}

function BlogPage() {
  const [posts, setPosts] = useState<Post[]>(() => readCache<Post[]>("blog-posts") || []);
  const [loading, setLoading] = useState(() => !readCache("blog-posts"));
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("posts")
        .select("id, title, excerpt, image_url, published_at, created_at")
        .eq("status", "published")
        .order("published_at", { ascending: false });
      if (data) { setPosts(data); writeCache("blog-posts", data); }
      setLoading(false);
    };
    load();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      const cat = parseBlogMeta(p.excerpt).category;
      if (cat) set.add(cat);
    });
    return Array.from(set);
  }, [posts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      const meta = parseBlogMeta(p.excerpt);
      const matchCat = category === "all" || meta.category === category;
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.excerpt || "").toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [posts, search, category]);

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-slate-950 py-10 lg:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-[#F28B19]/15 text-[#17275B] dark:text-amber-300 border border-[#F28B19]/25 rounded-full px-4 py-1.5 mb-3">
            <Sparkles size={14} className="text-[#F28B19]" />
            <span className="text-xs sm:text-sm font-extrabold">مدونة معلوم التعليمية</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#17275B] dark:text-white mb-3">
            مقالات ونصائح <span className="text-[#2455B8]">للتفوق الدراسي</span>
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto">
            أدلة عملية، استراتيجيات مذاكرة، وموضوعات تعليمية مبسطة لمساعدتك في رحلة التعلم
          </p>
        </div>

        {/* Search & Category Filter */}
        <div className="mb-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-sm">
            <Search className="h-4 w-4 text-muted-foreground absolute start-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في المقالات..."
              className="ps-10 bg-white dark:bg-slate-900 rounded-xl border-slate-200/80 dark:border-slate-800"
            />
          </div>

          {categories.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setCategory("all")}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  category === "all"
                    ? "bg-[#17275B] text-white"
                    : "bg-white dark:bg-slate-900 text-muted-foreground border border-slate-200 dark:border-slate-800 hover:text-[#2455B8]"
                }`}
              >
                الكل ({posts.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    category === cat
                      ? "bg-[#17275B] text-white"
                      : "bg-white dark:bg-slate-900 text-muted-foreground border border-slate-200 dark:border-slate-800 hover:text-[#2455B8]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label="جارٍ تحميل المقالات">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-slate-800 dark:bg-slate-900">
                <Skeleton className="h-44 w-full rounded-none" />
                <div className="space-y-3 p-4">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-5 w-11/12" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <div className="flex items-center justify-between pt-2">
                    <Skeleton className="h-9 w-24 rounded-xl" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 text-center py-16 px-4">
            <Newspaper size={40} className="mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground text-base font-medium">
              {posts.length === 0 ? "لا توجد مقالات حالياً" : "لا توجد مقالات مطابقة لبحثك"}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((post, idx) => {
              const meta = parseBlogMeta(post.excerpt);
              return (
                <Link
                  key={post.id}
                  to="/blog/$postId"
                  params={{ postId: meta.slug || post.id }}
                  className="group relative flex h-full flex-col overflow-hidden rounded-2xl rounded-s-md border border-slate-200/90 dark:border-slate-800 border-s-[6px] border-s-[#17275B] bg-white dark:bg-slate-900 shadow-md transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:shadow-[#17275B]/15"
                >
                  <div className="relative h-52 overflow-hidden bg-gradient-to-br from-[#17275B] via-[#1E3A8A] to-[#2455B8]">
                    {post.image_url ? (
                      <img
                        src={thumbUrl(post.image_url)}
                        alt={post.title}
                        width={800}
                        height={450}
                        loading={idx === 0 ? "eager" : "lazy"}
                        fetchPriority={idx === 0 ? "high" : undefined}
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-5 text-center text-white">
                        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 border border-white/20">
                          <Newspaper size={28} className="text-[#F28B19]" />
                        </div>
                        <p className="line-clamp-2 text-sm font-extrabold text-white/95">
                          {post.title}
                        </p>
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-y-0 start-0 w-3 bg-gradient-to-l from-transparent to-black/25" />
                    <span className="absolute top-3 start-3 inline-flex items-center gap-1 rounded-full bg-white/95 dark:bg-slate-900/95 px-2.5 py-1 text-[11px] font-bold text-[#17275B] dark:text-slate-100 shadow-sm">
                      <Calendar size={11} className="text-[#2455B8]" />
                      <time>{formatBlogDate(post.published_at || post.created_at)}</time>
                    </span>
                    <span className="absolute top-3 end-3 rounded-full bg-[#F28B19] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm">
                      {meta.category || "مقال"}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-1.5">
                      <Clock size={12} className="text-[#2455B8]" />
                      <span>{readingMinutes(null, meta)} دقائق قراءة</span>
                    </div>
                    <h2 className="font-extrabold text-base text-[#17275B] dark:text-white mb-2 line-clamp-2 group-hover:text-[#2455B8] transition-colors">
                      {post.title}
                    </h2>
                    {post.excerpt && (
                      <p className="text-muted-foreground text-xs leading-relaxed line-clamp-2">
                        {stripBlogMeta(post.excerpt)}
                      </p>
                    )}
                    <div className="mt-auto pt-3.5 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-[#2455B8] dark:text-blue-400">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText size={13} className="text-[#F28B19]" />
                        <span>اقرأ المقال</span>
                      </span>
                      <ArrowLeft size={15} className="transition-transform duration-300 group-hover:-translate-x-1" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
