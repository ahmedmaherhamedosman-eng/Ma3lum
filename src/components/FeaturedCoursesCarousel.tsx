import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CourseCard } from "@/components/CourseCard";

export interface FeaturedCourseItem {
  id: string;
  title: string;
  description: string | null;
  instructor: string;
  category: string;
  level: string;
  students_count: number;
  lessons_count: number;
  price: number;
  currency: string | null;
  image_url: string | null;
}

interface FeaturedCoursesCarouselProps {
  courses: FeaturedCourseItem[];
  enrolledIds: Set<string>;
}

export function FeaturedCoursesCarousel({ courses, enrolledIds }: FeaturedCoursesCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);

  const shouldLoop = courses.length >= 3;
  const items = shouldLoop ? [...courses, ...courses] : courses;

  useEffect(() => {
    if (!shouldLoop) return;
    const el = scrollerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let inView = true;
    const observer = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((e) => { inView = e[0]?.isIntersecting ?? true; }, { threshold: 0.1 })
      : null;
    observer?.observe(el);
    let lastTime = performance.now();
    const speedPxPerSec = 38;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!pausedRef.current && inView && !document.hidden && el.scrollWidth > el.clientWidth) {
        const halfWidth = el.scrollWidth / 2;
        el.scrollLeft += speedPxPerSec * dt;
        if (el.scrollLeft >= halfWidth) {
          el.scrollLeft -= halfWidth;
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => { window.cancelAnimationFrame(rafId); observer?.disconnect(); };
  }, [shouldLoop, courses.length]);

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

  if (!shouldLoop) {
    return (
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => (
          <CourseCard
            key={course.id}
            courseId={course.id}
            title={course.title}
            description={course.description || ""}
            instructor={course.instructor}
            category={course.category}
            level={course.level}
            students={course.students_count}
            lessons={course.lessons_count}
            price={course.price === 0 ? "مجاني" : course.price}
            currency={course.currency ?? undefined}
            image={course.image_url || "/placeholder.svg"}
            isEnrolled={enrolledIds.has(course.id)}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className="group/carousel relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      {/* Navigation Arrows */}
      <button
        type="button"
        onClick={() => scrollByCard(1)}
        aria-label="الكورسات التالية"
        className="hidden md:flex absolute -end-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-white/95 text-foreground shadow-lg transition-transform hover:scale-105 hover:border-blue-500/40 hover:text-blue-600 dark:bg-slate-900/95"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => scrollByCard(-1)}
        aria-label="الكورسات السابقة"
        className="hidden md:flex absolute -start-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border bg-white/95 text-foreground shadow-lg transition-transform hover:scale-105 hover:border-blue-500/40 hover:text-blue-600 dark:bg-slate-900/95"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      {/* Edge Gradients */}
      <div className="pointer-events-none hidden sm:block absolute inset-y-0 start-0 z-10 w-8 bg-gradient-to-l from-transparent to-background/60" />
      <div className="pointer-events-none hidden sm:block absolute inset-y-0 end-0 z-10 w-8 bg-gradient-to-r from-transparent to-background/60" />

      {/* Horizontal Marquee / Carousel Track (dir=ltr for consistent scrollLeft wrapping) */}
      <div
        ref={scrollerRef}
        dir="ltr"
        className="flex gap-6 carousel-scroller overflow-x-auto py-3 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="دوراتنا المميزة"
        data-paused={isPaused ? "true" : "false"}
      >
        {items.map((course, idx) => (
          <div
            key={`${course.id}-${idx}`}
            dir="rtl"
            className="w-[285px] sm:w-[305px] shrink-0"
          >
            <CourseCard
              courseId={course.id}
              title={course.title}
              description={course.description || ""}
              instructor={course.instructor}
              category={course.category}
              level={course.level}
              students={course.students_count}
              lessons={course.lessons_count}
              price={course.price === 0 ? "مجاني" : course.price}
              currency={course.currency ?? undefined}
              image={course.image_url || "/placeholder.svg"}
              isEnrolled={enrolledIds.has(course.id)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
