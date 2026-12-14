import { ChevronLeft, ChevronRight } from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { useSteppedCarousel } from "@/hooks/useSteppedCarousel";

export interface CarouselCourseItem {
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
  rating_avg?: number | null;
  rating_count?: number | null;
}

interface Ma3lumCoursesCarouselProps {
  courses: CarouselCourseItem[];
  enrolledIds: Set<string>;
}

export function Ma3lumCoursesCarousel({ courses, enrolledIds }: Ma3lumCoursesCarouselProps) {
  const shouldLoop = courses.length >= 3;
  const items = shouldLoop ? [...courses, ...courses] : courses;
  const { scrollerRef, isPaused, setPaused, scrollByCard } = useSteppedCarousel({
    shouldLoop,
    cardStep: 344,
    intervalMs: 2400,
    resetKey: courses,
  });

  const renderCard = (course: CarouselCourseItem, key: string) => (
    <CourseCard
      key={key}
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
      rating={course.rating_avg ?? 0}
      ratingCount={course.rating_count ?? 0}
      isEnrolled={enrolledIds.has(course.id)}
    />
  );

  if (!shouldLoop) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl">
        {courses.map((course) => renderCard(course, course.id))}
      </div>
    );
  }

  return (
    <div
      className="group/courses relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <button
        type="button"
        onClick={() => scrollByCard(1)}
        aria-label="الكورسات التالية"
        className="hidden md:flex absolute -end-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => scrollByCard(-1)}
        aria-label="الكورسات السابقة"
        className="hidden md:flex absolute -start-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#17275B] shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900/95 dark:text-white"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div className="pointer-events-none hidden sm:block absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-l from-transparent to-background/80" />
      <div className="pointer-events-none hidden sm:block absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-r from-transparent to-background/80" />

      <div
        ref={scrollerRef}
        dir="ltr"
        className="flex gap-6 overflow-x-auto py-4 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="أبرز الكورسات"
        data-paused={isPaused ? "true" : "false"}
      >
        {items.map((course, idx) => (
          <div
            key={`${course.id}-${idx}`}
            dir="rtl"
            className="w-[290px] sm:w-[320px] shrink-0"
          >
            {renderCard(course, `${course.id}-${idx}`)}
          </div>
        ))}
      </div>
    </div>
  );
}
