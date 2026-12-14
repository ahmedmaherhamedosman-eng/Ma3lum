import { useNavigate } from "@tanstack/react-router";
import { memo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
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
  Clock,
  FlaskConical,
  Languages,
  Microscope,
  PlayCircle,
  Sparkles,
  Star,
  Users,
} from "lucide-react";

const SUBJECT_ICONS: Record<CourseSubjectKey, typeof Atom> = {
  physics: Atom,
  chemistry: FlaskConical,
  biology: Microscope,
  math: Calculator,
  english: BookOpen,
  chinese: Languages,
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
  const [loading, setLoading] = useState(false);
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

  const goToFirstLesson = async (): Promise<{ ok: boolean; reason?: string }> => {
    if (!courseId) {
      console.error("[CourseCard] goToFirstLesson: courseId مفقود");
      return { ok: false, reason: "معرّف الكورس غير متوفر" };
    }
    console.log("[CourseCard] جاري جلب أول درس للكورس:", courseId);
    const { data: firstLesson, error } = await supabase
      .from("lessons")
      .select("id, title, is_published, sort_order")
      .eq("course_id", courseId)
      .eq("is_published", true)
      .order("sort_order")
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("[CourseCard] فشل استعلام الدروس:", error);
      return { ok: false, reason: `خطأ في قاعدة البيانات: ${error.message}` };
    }

    if (!firstLesson?.id) {
      console.warn("[CourseCard] لم يتم العثور على أي درس منشور لهذا الكورس:", courseId);
      return { ok: false, reason: "لا توجد دروس منشورة في هذا الكورس بعد" };
    }

    console.log("[CourseCard] الانتقال للدرس:", firstLesson);
    window.location.href = `/courses/${courseId}/lessons/${firstLesson.id}`;
    return { ok: true };
  };

  const handleStart = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!courseId) {
      navigate({ to: "/courses" });
      return;
    }
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();

      // Not free + not logged in → send to login
      if (!isFree && !session) {
        toast.info("يجب تسجيل الدخول لشراء الكورس");
        navigate({ to: "/login" });
        return;
      }

      // Logged in → check actual enrollment status from DB (don't trust the prop)
      let alreadyEnrolled = false;
      if (session) {
        const { data: existing, error: enrollCheckErr } = await supabase
          .from("enrollments")
          .select("id")
          .eq("user_id", session.user.id)
          .eq("course_id", courseId)
          .maybeSingle();
        if (enrollCheckErr) {
          console.error("[CourseCard] فشل التحقق من التسجيل:", enrollCheckErr);
        }
        alreadyEnrolled = !!existing;

        // Free course + logged in but not enrolled → enroll now
        if (!alreadyEnrolled && isFree) {
          const { error: enrollErr } = await supabase
            .from("enrollments")
            .insert({ user_id: session.user.id, course_id: courseId });
          if (enrollErr) {
            console.error("[CourseCard] فشل التسجيل في الكورس المجاني:", enrollErr);
            toast.error("تعذّر تسجيلك في الكورس", { description: enrollErr.message });
          } else {
            alreadyEnrolled = true;
          }
        }
      }

      // Anyone with access (enrolled OR free preview) → go straight to first lesson
      if (alreadyEnrolled || isFree) {
        const result = await goToFirstLesson();
        if (result.ok) return;
        // فشل الانتقال للدرس — أظهر السبب وانتقل لصفحة الكورس
        toast.error("تعذّر فتح الدرس", {
          description: result.reason ?? "سبب غير معروف — راجع الـ Console",
        });
        console.warn("[CourseCard] الانتقال لصفحة الكورس بدلاً من الدرس. السبب:", result.reason);
      }

      // Fallback to course details
      goToCourse();
    } catch (err: unknown) {
      console.error("[CourseCard] handleStart error:", err);
      const message = err instanceof Error ? err.message : "خطأ غير متوقع";
      toast.error("حصل خطأ — جرّب تاني", { description: message });
      goToCourse();
    } finally {
      setLoading(false);
    }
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
      className="group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border-2 border-[#1649A8]/75 bg-gradient-to-b from-white via-white to-sky-50/40 text-slate-900 shadow-[0_14px_34px_-14px_rgba(11,59,145,0.25)] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#0B3B91] hover:shadow-[0_24px_50px_-16px_rgba(11,59,145,0.36)] dark:border-blue-500/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100"
    >
      {/* Top 3D Subject Cover */}
      <button
        type="button"
        onClick={handleStart}
        disabled={loading}
        className="relative h-48 w-full cursor-pointer overflow-hidden bg-[#072462] text-start disabled:opacity-70 sm:h-52"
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
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />

        {/* Subtle depth gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#072462]/55 via-transparent to-[#072462]/25" />

        {/* Play button on hover */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100">
          <div className="scale-90 rounded-full bg-white/95 p-2.5 shadow-xl ring-4 ring-white/30 backdrop-blur-md transition-transform duration-300 group-hover:scale-100">
            <PlayCircle className="h-7 w-7 text-[#0B3B91]" fill="currentColor" />
          </div>
        </div>

        {/* Top badges */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          {isEnrolled ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm backdrop-blur-md">
              <BadgeCheck className="h-3 w-3" />
              {t("card.enrolled")}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#0B3B91]/90 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm backdrop-blur-md">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {isFree ? "محتوى متميز" : priceLabel}
            </span>
          )}

          <span className="inline-flex max-w-[52%] items-center gap-1.5 truncate rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-900 shadow-sm backdrop-blur-md dark:bg-slate-950/90 dark:text-slate-100">
            <SubjectIcon className="h-3.5 w-3.5 shrink-0 text-[#0B3B91] dark:text-sky-400" />
            <span className="truncate">{category || subjectTheme.badgeText}</span>
          </span>
        </div>

        {/* Signature Blue/Orange Wave + White Arch Transition */}
        <svg
          viewBox="0 0 400 54"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-11 w-full"
        >
          <path
            d="M0,18 Q200,52 400,14 L400,54 L0,54 Z"
            fill="#F59E0B"
            fillOpacity="0.92"
          />
          <path
            d="M0,28 Q200,4 400,28 L400,54 L0,54 Z"
            className="fill-white dark:fill-slate-900"
          />
        </svg>

        {/* Centered Orange Course Pill */}
        <div className="pointer-events-none absolute inset-x-0 bottom-1 flex justify-center">
          <span className="rounded-full bg-gradient-to-l from-amber-500 to-orange-500 px-4 py-0.5 text-[11px] font-extrabold text-white shadow-md ring-2 ring-white dark:ring-slate-900">
            {isFree ? "دورة" : priceLabel}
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
            <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            {lessons} {lessons === 1 ? t("courses.lesson") : t("courses.lessons")}
          </span>

          {rating > 0 ? (
            <div className="flex items-center gap-1" title={`${rating.toFixed(1)} (${ratingCount})`}>
              <StarRating value={rating} size="sm" readOnly />
            </div>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#0B3B91] dark:bg-blue-500/15 dark:text-sky-300">
              <Users className="h-3.5 w-3.5" />
              {students.toLocaleString(lang === "ar" ? "ar-EG" : lang === "fr" ? "fr-FR" : "en-US")}
            </span>
          )}
        </div>

        {/* Footer: Ma3lum Branding + Royal Blue CTA */}
        <div className="mt-auto space-y-2.5 pt-3.5">
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <span className="truncate text-[11px] font-bold text-slate-700 dark:text-slate-300">
              {instructor || "معلوم التعليمية"}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-semibold text-[#0B3B91] dark:text-sky-400">
                معلوم التعليمية
              </span>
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
