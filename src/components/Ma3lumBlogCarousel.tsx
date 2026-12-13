import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Calendar, ChevronLeft, ChevronRight, FileText, Newspaper, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface BlogCarouselPost {
  id: string;
  title: string;
  excerpt: string | null;
  image_url: string | null;
  published_at: string | null;
}

interface Ma3lumBlogCarouselProps {
  posts: BlogCarouselPost[];
  badgeText: string;
  titleText: string;
  subtitleText: string;
  allPostsText: string;
  readMoreText: string;
  locale: string;
}

export function Ma3lumBlogCarousel({
  posts,
  badgeText,
  titleText,
  subtitleText,
  allPostsText,
  readMoreText,
  locale,
}: Ma3lumBlogCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);

  const shouldLoop = posts.length >= 3;
  const items = shouldLoop ? [...posts, ...posts] : posts;

  useEffect(() => {
    if (!shouldLoop) return;
    const el = scrollerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 36;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!pausedRef.current && el.scrollWidth > el.clientWidth) {
        const halfWidth = el.scrollWidth / 2;
        el.scrollLeft += speedPxPerSec * dt;
        if (el.scrollLeft >= halfWidth) {
          el.scrollLeft -= halfWidth;
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [shouldLoop, posts.length]);

  if (posts.length === 0) return null;

  const setPaused = (next: boolean) => {
    pausedRef.current = next;
    setIsPaused(next);
  };

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const cardStep = 290;
    if (shouldLoop) {
      const halfWidth = el.scrollWidth / 2;
      if (direction === -1 && el.scrollLeft < cardStep) {
        el.scrollLeft += halfWidth;
      } else if (direction === 1 && el.scrollLeft + cardStep >= halfWidth) {
        el.scrollLeft -= halfWidth;
      }
    }
    el.scrollBy({ left: direction * cardStep, behavior: "smooth" });
  };

  return (
    <section className="relative py-16 sm:py-20 lg:py-24 bg-gradient-to-b from-background via-[#F5F7FB]/80 to-background dark:via-slate-900/40 overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -end-24 w-72 h-72 rounded-full bg-[#2455B8]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -start-24 w-72 h-72 rounded-full bg-[#F28B19]/10 blur-3xl" />

      <div className="relative mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
          <div>
            <div className="inline-flex items-center gap-2 bg-[#F28B19]/15 text-[#17275B] dark:text-amber-300 border border-[#F28B19]/25 rounded-full px-4 py-1.5 mb-3">
              <Sparkles size={14} className="text-[#F28B19]" />
              <span className="text-xs sm:text-sm font-extrabold">{badgeText}</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#17275B] dark:text-white mb-2">
              {titleText}
            </h2>
            <p className="text-muted-foreground text-base sm:text-lg max-w-2xl">
              {subtitleText}
            </p>
          </div>
          <Link to="/blog" className="hidden sm:block">
            <Button
              variant="outline"
              size="lg"
              className="rounded-xl border-[#2455B8]/30 text-[#17275B] hover:bg-[#2455B8]/5 hover:border-[#2455B8] dark:text-slate-100 font-bold gap-2"
            >
              <Newspaper size={17} className="text-[#2455B8]" />
              <span>{allPostsText}</span>
            </Button>
          </Link>
        </div>

        {!shouldLoop ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl">
            {posts.map((post) => (
              <BlogShowcaseCard
                key={post.id}
                post={post}
                readMoreText={readMoreText}
                locale={locale}
              />
            ))}
          </div>
        ) : (
          <div
            className="group/blog relative"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
          >
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="المقالات التالية"
              className="hidden md:flex absolute -end-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="المقالات السابقة"
              className="hidden md:flex absolute -start-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="pointer-events-none hidden sm:block absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-l from-transparent to-[#F5F7FB]/80 dark:to-slate-950/80" />
            <div className="pointer-events-none hidden sm:block absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-r from-transparent to-[#F5F7FB]/80 dark:to-slate-950/80" />

            <div
              ref={scrollerRef}
              dir="ltr"
              className="flex gap-6 overflow-x-auto py-4 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              aria-label="أحدث المقالات"
              data-paused={isPaused ? "true" : "false"}
            >
              {items.map((post, idx) => (
                <div
                  key={`${post.id}-${idx}`}
                  dir="rtl"
                  className="w-[245px] sm:w-[270px] shrink-0"
                >
                  <BlogShowcaseCard
                    post={post}
                    readMoreText={readMoreText}
                    locale={locale}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="sm:hidden mt-6 text-center">
          <Link to="/blog">
            <Button variant="outline" size="lg" className="w-full rounded-xl font-bold gap-2">
              <Newspaper size={17} className="text-[#2455B8]" />
              <span>{allPostsText}</span>
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

function BlogShowcaseCard({
  post,
  readMoreText,
  locale,
}: {
  post: BlogCarouselPost;
  readMoreText: string;
  locale: string;
}) {
  const dateLabel = post.published_at
    ? new Date(post.published_at).toLocaleDateString(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <Link
      to="/blog/$postId"
      params={{ postId: post.id }}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl rounded-s-md border border-slate-200/90 dark:border-slate-800 border-s-[6px] border-s-[#17275B] bg-white dark:bg-slate-900 shadow-md transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl hover:shadow-[#17275B]/15"
    >
      {/* Post Cover */}
      <div className="relative h-56 overflow-hidden bg-gradient-to-br from-[#17275B] via-[#1E3A8A] to-[#2455B8]">
        {post.image_url ? (
          <img
            src={post.image_url}
            alt={post.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-5 text-center text-white">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 border border-white/20 backdrop-blur-sm">
              <Newspaper size={28} className="text-[#F28B19]" />
            </div>
            <p className="line-clamp-2 text-sm font-extrabold leading-snug text-white/95">
              {post.title}
            </p>
          </div>
        )}

        {/* Subtle spine lighting overlay */}
        <div className="pointer-events-none absolute inset-y-0 start-0 w-3 bg-gradient-to-l from-transparent to-black/25" />

        {/* Date badge */}
        {dateLabel && (
          <span className="absolute top-3 start-3 inline-flex items-center gap-1 rounded-full bg-white/95 dark:bg-slate-900/95 px-2.5 py-1 text-[11px] font-bold text-[#17275B] dark:text-slate-100 shadow-sm backdrop-blur-sm">
            <Calendar size={11} className="text-[#2455B8]" />
            <span>{dateLabel}</span>
          </span>
        )}

        {/* Article pill */}
        <span className="absolute top-3 end-3 rounded-full bg-[#F28B19] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm">
          مقال
        </span>
      </div>

      {/* Post Details */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-extrabold text-sm sm:text-base text-[#17275B] dark:text-white line-clamp-2 group-hover:text-[#2455B8] transition-colors">
          {post.title}
        </h3>

        {post.excerpt && (
          <p className="mt-2 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {post.excerpt}
          </p>
        )}

        <div className="mt-auto pt-3.5 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-[#2455B8] dark:text-blue-400">
          <span className="inline-flex items-center gap-1.5">
            <FileText size={13} className="text-[#F28B19]" />
            <span>{readMoreText}</span>
          </span>
          <ArrowLeft
            size={15}
            className="transition-transform duration-300 group-hover:-translate-x-1"
          />
        </div>
      </div>
    </Link>
  );
}
