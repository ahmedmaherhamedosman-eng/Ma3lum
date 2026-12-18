import { useNavigate } from "@tanstack/react-router";
import { memo, useState } from "react";
import { StarRating } from "@/components/StarRating";
import { getCourseSubjectTheme, resolveCourseCoverUrl, type CourseSubjectKey } from "@/lib/courseSubject";
import { formatPrice } from "@/lib/currency";
import { useTranslation } from "@/lib/i18n";
import {
  Atom,
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Calculator,
  ListVideo,
  MonitorSmartphone,
  BookOpenCheck,
  FlaskConical,
  Languages,
  Microscope,
  PlayCircle,
  Sparkles,
  Users,
} from "lucide-react";

const SUBJECT_ICONS: Record<CourseSubjectKey, typeof Atom> = {
  physics: Atom,
  chemistry: FlaskConical,
  biology: Microscope,
  math: Calculator,
  english: BookOpen,
  chinese: Languages,
  digital: MonitorSmartphone,
  arabic: BookOpenCheck,
  general: Sparkles,
};

export interface CourseCardProps {
  courseId?: string;
  title: string;
  description: string;
  instructor: string;
  category: string;
  level: string;
  students: number;
  lessons: number;
  price: number | "مجاني";
  currency?: string;
  image: string;
  rating?: number;
  ratingCount?: number;
  isEnrolled?: boolean;
  /** First card in a grid: eager + fetchPriority high for LCP. */
  priority?: boolean;
}

export const CourseCard = memo(function CourseCard({
  courseId,
  title,
  description,
  instructor,
  category,
  level,
  students,
  lessons,
  price,
  currency,
  image,
  rating = 0,
  ratingCount = 0,
  isEnrolled,
  priority = false,
}: CourseCardProps) {
  const navigate = useNavigate();
  const [loading] = useState(false);
  const { t, lang } = useTranslation();
  const priceLabel = typeof price === "number" ? formatPrice(price, currency) : String(price);

  const isFree = price === "مجاني" || price === 0;
  const subjectTheme = getCourseSubjectTheme(title, category);
  const coverSrc = resolveCourseCoverUrl(title, category, image);
  const SubjectIcon = SUBJECT_ICONS[subjectTheme.key];

  const goToCourse = () => {
    if (!courseId) return;
    window.location.href = `/courses/${courseId}`;
  };

  const handleStart = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    // Phase 2 (Ahmed): cards always open the course page, never a lesson.
    if (!courseId) { navigate({ to: "/courses" }); return; }
    goToCourse();
  };

  const ctaLabel = loading
    ? "..."
    : isEnrolled
    ? t("card.enterCourse")
    : isFree
    ? t("card.startLearning")
    : `${t("card.subscribe")} — ${priceLabel}`;

  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border-2 border-[#1649A8]/75 bg-gradient-to-b from-white via-white to-sky-50/40 text-slate-900 shadow-[0_14px_34px_-14px_rgba(11,59,145,0.25)] transition-[transform,border-color] duration-300 hover:-translate-y-1.5 hover:border-[#0B3B91] hover:shadow-[0_24px_50px_-16px_rgba(11,59,145,0.36)] dark:border-blue-500/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100"
    >
      {/* Top 3D Subject Cover */}
      <button
        type="button"
        onClick={handleStart}
        disabled={loading}
        className="relative aspect-[16/9] w-full cursor-pointer overflow-hidden bg-gradient-to-br from-[#102F78] via-[#087BC0] to-[#13B9CE] text-start disabled:opacity-70"
        aria-label={`فتح كورس ${title}`}
      >
        <img
          src={coverSrc}
          alt={title}
          width={800}
          height={450}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className="h-full w-full object-contain"
        />


        {/* Play button on hover */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100">
          <div className="scale-90 rounded-full bg-white/95 p-2.5 shadow-xl ring-4 ring-white/30 transition-transform duration-300 group-hover:scale-100">
            <PlayCircle className="h-7 w-7 text-[#0B3B91]" fill="currentColor" />
          </div>
        </div>

        {/* Top badges */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          {isEnrolled ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
              <BadgeCheck className="h-3 w-3" />
              {t("card.enrolled")}
            </span>
          ) : (
            <span />
          )}

          <span className="inline-flex max-w-[52%] items-center gap-1.5 truncate rounded-full border border-[#0B3B91]/25 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-900 shadow-md ring-1 ring-black/5 dark:bg-slate-950 dark:text-slate-100">
            <SubjectIcon className="h-3.5 w-3.5 shrink-0 text-[#0B3B91] dark:text-sky-400" />
            <span className="truncate">{category || subjectTheme.badgeText}</span>
          </span>
        </div>

      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col px-4 pb-4 pt-1.5 sm:px-5 sm:pb-5">
        {/* Course Title */}
        <button
          type="button"
          onClick={handleStart}
          disabled={loading}
          className="cursor-pointer text-center disabled:opacity-70"
        >
          <h3 className="line-clamp-2 min-h-[3.1rem] text-[1.08rem] font-extrabold leading-snug tracking-tight text-slate-900 transition-colors group-hover:text-[#0B3B91] dark:text-white dark:group-hover:text-sky-400 sm:text-lg">
            {title}
          </h3>
        </button>

        {/* Subtle Subject Divider */}
        <div className="my-2 flex items-center justify-center gap-2">
          <span className="h-px w-8 bg-blue-200 dark:bg-blue-800" />
          <SubjectIcon className="h-4 w-4 text-[#0B3B91]/80 dark:text-sky-400/80" />
          <span className="h-px w-8 bg-blue-200 dark:bg-blue-800" />
        </div>

        {/* Description (max 2 lines) */}
        <p className="line-clamp-2 min-h-[2.35rem] text-center text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>

        {/* Lessons & Real Rating Row */}
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-orange-50 px-3 py-1 text-[11px] font-bold text-orange-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            <ListVideo className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            {lessons} {lessons === 1 ? t("courses.lesson") : t("courses.lessons")}
          </span>

          <span className="inline-flex items-center gap-1.5">
            {level && (
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#0B3B91] dark:bg-blue-500/15 dark:text-sky-300">
                {level}
              </span>
            )}
            {rating > 0 && (
              <span className="flex items-center gap-1" title={`${rating.toFixed(1)} (${ratingCount})`}>
                <StarRating value={rating} size="sm" readOnly />
              </span>
            )}
            {students > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#0B3B91] dark:bg-blue-500/15 dark:text-sky-300">
                <Users className="h-3.5 w-3.5" />
                {students.toLocaleString(lang === "ar" ? "ar-EG" : lang === "fr" ? "fr-FR" : "en-US")}
              </span>
            )}
          </span>
        </div>

        {/* Footer: Ma3lum Branding + Royal Blue CTA */}
        <div className="mt-auto space-y-2.5 pt-3.5">
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <span className="truncate text-[11px] font-bold text-slate-700 dark:text-slate-300">
              {instructor || "معلوم التعليمية"}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {instructor && !/معلوم/.test(instructor) && (
                <span className="text-[10px] font-semibold text-[#0B3B91] dark:text-sky-400">
                  معلوم التعليمية
                </span>
              )}
              <img
                src="https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w128"
                alt="شعار معلوم"
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="h-6 w-auto object-contain"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleStart}
            disabled={loading}
            className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3B91] focus-visible:ring-offset-2 disabled:opacity-50 ${
              isEnrolled || isFree
                ? "bg-gradient-to-l from-[#072462] via-[#0B3B91] to-[#1D4ED8] text-white shadow-md shadow-blue-900/25 hover:from-[#061D4F] hover:to-[#1E40AF] hover:shadow-lg"
                : "bg-gradient-to-l from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25 hover:from-amber-600 hover:to-orange-600 hover:shadow-lg"
            }`}
          >
            <span>{ctaLabel}</span>
            {!loading && <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />}
          </button>
        </div>
      </div>
    </article>
  );
});
