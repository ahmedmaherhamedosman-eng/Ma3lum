import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StarRating } from "@/components/StarRating";
import { formatPrice } from "@/lib/currency";
import { useTranslation } from "@/lib/i18n";
import { Users, PlayCircle, Clock, BookOpen, ArrowLeft, BadgeCheck, Sparkles } from "lucide-react";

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
}

export function CourseCard({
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
}: CourseCardProps) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const { t, lang } = useTranslation();
  const priceLabel = typeof price === "number" ? formatPrice(price, currency) : String(price);

  const isFree = price === "مجاني" || price === 0;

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
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-500/35 hover:shadow-[0_20px_45px_-18px_rgba(37,99,235,0.22)] dark:hover:shadow-[0_20px_45px_-18px_rgba(59,130,246,0.28)]"
    >
      {/* Cover Image */}
      <button
        type="button"
        onClick={handleStart}
        disabled={loading}
        className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden bg-muted text-start disabled:opacity-70"
        aria-label={`فتح كورس ${title}`}
      >
        {image ? (
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="gradient-hero flex h-full w-full items-center justify-center">
            <BookOpen className="h-12 w-12 text-sky-200/80" />
          </div>
        )}

        {/* Subtle gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent transition-opacity duration-300 group-hover:from-slate-950/85" />

        {/* Play button on hover */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100">
          <div className="scale-90 rounded-full bg-white/95 p-3 shadow-xl ring-4 ring-white/25 backdrop-blur-md transition-transform duration-300 group-hover:scale-100">
            <PlayCircle className="h-7 w-7 text-blue-600" fill="currentColor" />
          </div>
        </div>

        {/* Top badges */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="inline-flex max-w-[60%] items-center gap-1.5 truncate rounded-full border border-white/25 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-900 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-100">
            <Sparkles className="h-3 w-3 shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="truncate">{category}</span>
          </span>

          <span
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md ${
              isFree
                ? "bg-blue-600/95 text-white"
                : "bg-gradient-to-r from-warm to-amber-500 text-white"
            }`}
          >
            {isFree ? t("courses.free") : priceLabel}
          </span>
        </div>

        {/* Bottom image badges */}
        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
          {isEnrolled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-600/90 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm backdrop-blur-md">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              <BadgeCheck className="h-3 w-3" />
              {t("card.enrolled")}
            </span>
          ) : (
            <span />
          )}

          {level && (
            <span className="rounded-full border border-white/15 bg-slate-950/70 px-2.5 py-1 text-[10px] font-medium text-white/95 shadow-sm backdrop-blur-md">
              {level}
            </span>
          )}
        </div>
      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">
        {/* Title */}
        <button
          type="button"
          onClick={handleStart}
          disabled={loading}
          className="cursor-pointer text-start disabled:opacity-70"
        >
          <h3 className="line-clamp-2 min-h-[2.75rem] text-base font-bold leading-snug tracking-tight text-card-foreground transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400">
            {title}
          </h3>
        </button>

        {/* Description */}
        <p className="mt-1.5 line-clamp-2 min-h-[2.35rem] text-[13px] leading-relaxed text-muted-foreground">
          {description}
        </p>

        {/* Rating & Stats */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-border/50 py-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <StarRating value={rating} size="sm" readOnly />
            <span className="font-bold text-foreground">
              {rating > 0 ? rating.toFixed(1) : "—"}
            </span>
            {ratingCount > 0 && (
              <span className="text-[11px] text-muted-foreground">
                ({ratingCount})
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-700 dark:text-blue-300">
              <Users className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              {students.toLocaleString(lang === "ar" ? "ar-EG" : lang === "fr" ? "fr-FR" : "en-US")}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              {lessons} {lessons === 1 ? t("courses.lesson") : t("courses.lessons")}
            </span>
          </div>
        </div>

        {/* Instructor & CTA Footer */}
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-1 ring-border shadow-xs">
              <img src="/logo.png" alt="شعار معلوم" className="h-full w-full object-contain" />
            </div>
            <span className="truncate text-xs font-medium text-muted-foreground">
              {instructor || "معلوم"}
            </span>
          </div>

          <button
            type="button"
            onClick={handleStart}
            disabled={loading}
            className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-50 ${
              isEnrolled || isFree
                ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md hover:shadow-blue-600/30 dark:bg-blue-500 dark:hover:bg-blue-600"
                : "bg-gradient-to-r from-warm to-amber-500 text-white shadow-sm shadow-warm/25 hover:-translate-y-0.5 hover:from-amber-500 hover:to-orange-500 hover:shadow-md"
            }`}
          >
            <span>{ctaLabel}</span>
            {!loading && <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />}
          </button>
        </div>
      </div>
    </article>
  );
}
