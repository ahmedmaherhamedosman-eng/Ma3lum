import { SectionDecor } from "@/components/HomeDecor";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/currency";
import { thumbUrl } from "@/lib/blog";
import { useSteppedCarousel } from "@/hooks/useSteppedCarousel";
import type { Tables } from "@/integrations/supabase/types";

export type LibraryBook = Tables<"books">;

interface Ma3lumLibrarySectionProps {
  books: LibraryBook[];
  loading?: boolean;
}

export function Ma3lumLibrarySection({ books, loading = false }: Ma3lumLibrarySectionProps) {
  const shouldLoop = books.length >= 3;
  const items = shouldLoop ? [...books, ...books] : books;
  const { scrollerRef, isPaused, setPaused, scrollByCard } = useSteppedCarousel({
    shouldLoop,
    cardStep: 294,
    intervalMs: 3200,
    resetKey: books.length,
  });

  if (books.length === 0) {
    if (!loading) return null;
    return (
      <section className="relative py-16 sm:py-20 lg:py-24 bg-gradient-to-b from-orange-50/80 via-[#fff7ec] to-background dark:via-slate-900/40 overflow-hidden" aria-busy="true" aria-label="جارٍ تحميل المكتبة">
        <SectionDecor variant="rings" />
        <div className="relative mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
          <div className="mb-10 space-y-3">
            <Skeleton className="h-7 w-40 rounded-full" />
            <Skeleton className="h-10 w-56 max-w-full" />
            <Skeleton className="h-5 w-96 max-w-full" />
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-slate-800 dark:bg-slate-900">
                <Skeleton className="h-56 w-full rounded-none" />
                <div className="space-y-3 p-4">
                  <Skeleton className="h-5 w-11/12" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative py-16 sm:py-20 lg:py-24 bg-gradient-to-b from-orange-50/80 via-[#fff7ec] to-background dark:via-slate-900/40 overflow-hidden">
      <SectionDecor variant="rings" />
      {/* Subtle decorative accents (lightweight radial gradients, zero blur filter) */}
      <div className="pointer-events-none absolute -top-24 -start-24 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(36,85,184,0.12)_0%,transparent_70%)]" />
      <div className="pointer-events-none absolute -bottom-24 -end-24 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(242,139,25,0.12)_0%,transparent_70%)]" />

      <div className="relative mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
          <div>
            <div className="inline-flex items-center gap-2 bg-[#F28B19]/15 text-[#17275B] dark:text-amber-300 border border-[#F28B19]/25 rounded-full px-4 py-1.5 mb-3">
              <Sparkles size={14} className="text-[#F28B19]" />
              <span className="text-xs sm:text-sm font-extrabold">مكتبة رقمية شاملة</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#17275B] dark:text-white mb-2">
              مكتبة <span className="text-[#2455B8] dark:text-blue-400">معلوم</span>
            </h2>
            <p className="text-muted-foreground text-base sm:text-lg max-w-2xl">
              كتب وملخصات PDF مختارة بعناية لكل المراحل الدراسية — تصفّح وحمّل مباشرة
            </p>
          </div>
          <Link to="/books" className="hidden sm:block">
            <Button
              variant="outline"
              size="lg"
              className="rounded-xl border-[#2455B8]/30 text-[#17275B] hover:bg-[#2455B8]/5 hover:border-[#2455B8] dark:text-slate-100 font-bold gap-2"
            >
              <BookOpen size={17} className="text-[#2455B8]" />
              <span>تصفح كل الكتب</span>
            </Button>
          </Link>
        </div>

        {/* Carousel / Grid */}
        {!shouldLoop ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl">
            {books.map((book) => (
              <BookShowcaseCard key={book.id} book={book} />
            ))}
          </div>
        ) : (
          <div
            className="group/library relative"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
          >
            {/* Navigation Arrows */}
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="الكتب التالية"
              className="hidden md:flex absolute -end-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="الكتب السابقة"
              className="hidden md:flex absolute -start-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Edge Gradients */}
            <div className="pointer-events-none hidden sm:block absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-l from-transparent to-[#F5F7FB]/80 dark:to-slate-950/80" />
            <div className="pointer-events-none hidden sm:block absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-r from-transparent to-[#F5F7FB]/80 dark:to-slate-950/80" />

            {/* Horizontal Auto-Scrolling Track */}
            <div
              ref={scrollerRef}
              dir="ltr"
              className="flex gap-6 carousel-scroller overflow-x-auto py-4 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              aria-label="مكتبة معلوم"
              data-paused={isPaused ? "true" : "false"}
            >
              {items.map((book, idx) => (
                <div
                  key={`${book.id}-${idx}`}
                  dir="rtl"
                  className="w-[245px] sm:w-[270px] shrink-0"
                >
                  <BookShowcaseCard book={book} />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="sm:hidden mt-6 text-center">
          <Link to="/books">
            <Button variant="outline" size="lg" className="w-full rounded-xl font-bold gap-2">
              <BookOpen size={17} className="text-[#2455B8]" />
              <span>تصفح كل الكتب</span>
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

function BookShowcaseCard({ book }: { book: LibraryBook }) {
  const isFree = book.is_free || book.price === 0;

  return (
    <Link
      to="/books/$bookId"
      params={{ bookId: book.id }}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl rounded-s-md border border-slate-200/90 dark:border-slate-800 border-s-[6px] border-s-[#17275B] bg-white dark:bg-slate-900 shadow-md transition-transform duration-300 hover:-translate-y-2 hover:shadow-2xl hover:shadow-[#17275B]/15"
    >
      {/* Book Cover */}
      <div className="relative h-56 overflow-hidden bg-gradient-to-br from-[#17275B] via-[#1E3A8A] to-[#2455B8]">
        {book.cover_url ? (
          <img
            src={thumbUrl(book.cover_url, 400)}
            alt={book.title}
            width={600}
            height={800}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-5 text-center text-white">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 border border-white/20">
              <BookOpen size={28} className="text-[#F28B19]" />
            </div>
            <p className="line-clamp-2 text-sm font-extrabold leading-snug text-white/95">
              {book.title}
            </p>
          </div>
        )}

        {/* Subtle spine lighting overlay */}
        <div className="pointer-events-none absolute inset-y-0 start-0 w-3 bg-gradient-to-l from-transparent to-black/25" />

        {/* Level badge */}
        {book.education_level && (
          <span className="absolute top-3 start-3 rounded-full bg-white/95 dark:bg-slate-900/95 px-2.5 py-1 text-[11px] font-bold text-[#17275B] dark:text-slate-100 shadow-sm">
            {book.education_level}
          </span>
        )}

        {/* Price badge */}
        <span
          className={`absolute top-3 end-3 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm ${
            isFree ? "bg-emerald-600" : "bg-[#F28B19]"
          }`}
        >
          {isFree ? "مجاني" : formatPrice(book.price, book.currency)}
        </span>
      </div>

      {/* Book Details */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-extrabold text-sm sm:text-base text-[#17275B] dark:text-white line-clamp-2 group-hover:text-[#2455B8] transition-colors">
          {book.title}
        </h3>

        {book.author && (
          <p className="mt-1 text-xs font-medium text-muted-foreground truncate">
            ✍️ {book.author}
          </p>
        )}

        {book.description && (
          <p className="mt-2 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
            {book.description}
          </p>
        )}

        <div className="mt-auto pt-3.5 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-[#2455B8] dark:text-blue-400">
          <span className="inline-flex items-center gap-1.5">
            <FileText size={13} className="text-[#F28B19]" />
            <span>قراءة وتحميل PDF</span>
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
