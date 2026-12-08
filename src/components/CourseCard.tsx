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
      className="group relative flex min-h-[31rem] h-full flex-col overflow-hidden rounded-[1.35rem] border border-primary/10 bg-card text-card-foreground shadow-[0_8px_30px_-18px_oklch(0.25_0.08_255_/_0.45)] transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/35 hover:shadow-[0_24px_55px_-20px_oklch(0.42_0.16_255_/_0.38)]"
    >
      <div className="absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r from-primary via-primary-glow to-warm" />
      {/* Image */}
      <button
        onClick={handleStart}
        disabled={loading}
        className="relative h-52 overflow-hidden text-start disabled:opacity-70 sm:h-56"
        aria-label={`فتح كورس ${title}`}
      >
        {image ? (
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
        ) : (
          <div className="w-full h-full gradient-hero flex items-center justify-center">
            <BookOpen className="w-12 h-12 text-white/40" />
          </div>
        )}

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent opacity-90 transition-opacity group-hover:opacity-100" />
        <div className="absolute -end-10 -top-10 h-28 w-28 rounded-full bg-white/15 blur-2xl transition-transform duration-500 group-hover:scale-150" />

        {/* Play button on hover */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="bg-white rounded-full p-3 shadow-xl scale-90 group-hover:scale-100 transition-transform">
            <PlayCircle className="w-7 h-7 text-primary" fill="currentColor" />
          </div>
        </div>

        {/* Top badges */}
        <div className="absolute top-3 start-3 flex gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-900 shadow-sm backdrop-blur-md dark:bg-slate-950/80 dark:text-white">
            <Sparkles className="h-3 w-3 text-primary" />
            {category}
          </span>
        </div>

        {/* Price badge */}
        <div className="absolute top-3 end-3">
          <span
            className={`text-xs font-bold px-3 py-1.5 rounded-full shadow-md ${
              isFree
                ? "bg-primary text-primary-foreground"
                : "bg-gradient-to-r from-warm to-[oklch(0.75_0.18_60)] text-warm-foreground"
            }`}
          >
            {isFree ? t("courses.free") : priceLabel}
          </span>
        </div>

        {/* Enrolled badge */}
        {isEnrolled && (
          <div className="absolute bottom-3 start-3">
            <span className="flex items-center gap-1 rounded-full border border-white/20 bg-primary px-2.5 py-1 text-[10px] font-bold text-primary-foreground shadow-md">
              <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
              <BadgeCheck className="h-3 w-3" />
              {t("card.enrolled")}
            </span>
          </div>
        )}

        {/* Level on image bottom */}
        {level && (
          <div className="absolute bottom-3 end-3">
            <span className="rounded-full border border-white/20 bg-slate-950/75 px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm backdrop-blur-md">
              {level}
            </span>
          </div>
        )}
      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {/* Title */}
        <button onClick={handleStart} disabled={loading} className="text-start disabled:opacity-70">
          <h3 className="min-h-[2.8rem] line-clamp-2 text-[1.05rem] font-extrabold leading-snug text-card-foreground transition-colors group-hover:text-primary">
            {title}
          </h3>
        </button>

        {/* Description */}
        <p className="mt-2 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>

        {/* Rating */}
        <div className="mt-4 flex items-center gap-2 rounded-lg bg-muted/45 px-2.5 py-2">
          <StarRating value={rating} size="sm" readOnly />
          <span className="text-xs font-semibold text-foreground">
            {rating > 0 ? rating.toFixed(1) : "—"}
          </span>
          {ratingCount > 0 && (
            <span className="text-[11px] text-muted-foreground">({ratingCount} {t("card.rating")})</span>
          )}
        </div>

        {/* Stats */}
        <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-lg border border-blue-500/10 bg-blue-500/10 px-2.5 py-1 text-blue-700 dark:text-blue-300">
            <Users className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            {students.toLocaleString(lang === "ar" ? "ar-EG" : lang === "fr" ? "fr-FR" : "en-US")}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/10 bg-amber-500/10 px-2.5 py-1 text-amber-700 dark:text-amber-300">
            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            {lessons} {lessons === 1 ? t("courses.lesson") : t("courses.lessons")}
          </span>
        </div>

        {/* Footer */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/60 pt-4">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 ring-1 ring-primary/15">
              <img src="/logo.png" alt="شعار معلوم" className="h-full w-full object-contain" />
            </div>
            <span className="text-xs font-medium text-muted-foreground truncate">
              {instructor || "معلوم"}
            </span>
          </div>
          <button
            onClick={handleStart}
            disabled={loading}
            className={`inline-flex max-w-[58%] items-center justify-center gap-1 rounded-xl px-3 py-2 text-[11px] font-bold transition-all disabled:opacity-50 ${
              isEnrolled
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:-translate-y-0.5 hover:bg-primary/90"
                : isFree
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/30 hover:-translate-y-0.5 hover:bg-primary/90"
                : "bg-gradient-to-r from-warm to-amber-500 text-white shadow-md shadow-warm/25 hover:-translate-y-0.5 hover:from-amber-500 hover:to-orange-500"
            }`}
          >
            {ctaLabel}
            {!loading && <ArrowLeft className="w-3 h-3" />}
          </button>
        </div>
      </div>
    </article>
  );
}
