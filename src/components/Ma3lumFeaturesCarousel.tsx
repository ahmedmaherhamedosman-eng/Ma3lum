import { useEffect, useRef, useState, type ComponentType } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface FeatureCarouselItem {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  iconBox: string;
  glow: string;
  hoverBorder: string;
  accentBar: string;
}

interface Ma3lumFeaturesCarouselProps {
  features: FeatureCarouselItem[];
}

export function Ma3lumFeaturesCarousel({ features }: Ma3lumFeaturesCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);

  const shouldLoop = features.length >= 3;
  const items = shouldLoop ? [...features, ...features] : features;

  useEffect(() => {
    const el = scrollerRef.current;
    if (el) {
      el.scrollLeft = 0;
    }
    if (!shouldLoop || !el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 34;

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
  }, [shouldLoop, features.length]);

  const setPaused = (next: boolean) => {
    pausedRef.current = next;
    setIsPaused(next);
  };

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const cardStep = 330;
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
    <div
      className="group/features relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <button
        type="button"
        onClick={() => scrollByCard(1)}
        aria-label="الميزة التالية"
        className="hidden md:flex absolute -end-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => scrollByCard(-1)}
        aria-label="الميزة السابقة"
        className="hidden md:flex absolute -start-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div className="pointer-events-none hidden sm:block absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-l from-transparent to-background/80" />
      <div className="pointer-events-none hidden sm:block absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-r from-transparent to-background/80" />

      <div
        ref={scrollerRef}
        dir="ltr"
        className="flex items-stretch gap-6 overflow-x-auto py-4 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="مميزات منصة معلوم"
        data-paused={isPaused ? "true" : "false"}
      >
        {items.map((feature, idx) => {
          const Icon = feature.icon;
          const displayNum = String((idx % features.length) + 1).padStart(2, "0");
          return (
            <div
              key={`${feature.title}-${idx}`}
              dir="rtl"
              className="w-[285px] sm:w-[310px] shrink-0"
            >
              <article
                className={`group relative flex h-full min-h-[235px] flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl dark:border-slate-800 dark:bg-card ${feature.hoverBorder}`}
              >
                <div className={`absolute inset-x-0 top-0 h-1 ${feature.accentBar}`} />
                <div
                  className={`pointer-events-none absolute -top-10 -end-10 h-32 w-32 rounded-full blur-2xl transition-colors duration-300 ${feature.glow}`}
                />

                <div className="relative mb-5 flex items-center justify-between">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl border shadow-xs transition-transform duration-300 group-hover:scale-105 ${feature.iconBox}`}
                  >
                    <Icon className="h-9 w-9" />
                  </div>
                  <span className="rounded-full bg-[#F5F7FB] px-3 py-1 text-xs font-extrabold tracking-wider text-[#17275B]/70 ring-1 ring-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                    {displayNum}
                  </span>
                </div>

                <h3 className="relative mb-2.5 text-[17px] font-extrabold text-[#17275B] dark:text-white leading-snug">
                  {feature.title}
                </h3>

                <p className="relative flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                  {feature.description}
                </p>

                <div className="relative mt-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <span className="h-1 w-8 rounded-full bg-[#F28B19] transition-all duration-300 group-hover:w-16" />
                  <span className="text-[11px] font-bold text-[#2455B8]/70 dark:text-sky-400">
                    مَعلُوم
                  </span>
                </div>
              </article>
            </div>
          );
        })}
      </div>
    </div>
  );
}
