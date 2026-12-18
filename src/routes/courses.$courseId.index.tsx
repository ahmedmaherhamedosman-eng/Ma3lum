import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/hooks/useCart";
import { useFawaterkCheckout } from "@/hooks/useFawaterkCheckout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StarRating } from "@/components/StarRating";
import { CourseContent, type ChapterWithLessons } from "@/components/CourseContent";
import { isQuizResource, type LessonQuizResource } from "@/lib/lessonQuizResources";
import { RatingDistribution } from "@/components/RatingDistribution";
import { ReviewsList, type ReviewItem } from "@/components/ReviewsList";
import { ReviewForm } from "@/components/ReviewForm";
import { SimilarCourses } from "@/components/SimilarCourses";
import { getCourseTaxonomy } from "@/lib/courseSubject";
import { formatPrice } from "@/lib/currency";
import { issueCertificateIfEligible } from "@/lib/issueCertificate";
import { Ma3lumVideoPlayer } from "@/components/Ma3lumVideoPlayer";
import { Award, CheckCircle2, LockKeyhole, Trophy } from "lucide-react";

interface CourseSeo {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  price: number;
  is_free: boolean;
  lessons_count: number;
}

function seoDescription(course: CourseSeo): string {
  const raw = (course.description || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const fallback = `${course.title} على منصة معلوم التعليمية — شرح من الصفر مع اختبارات وتدريبات.`;
  const text = raw || fallback;
  return text.length > 160 ? `${text.slice(0, 157).trim()}…` : text;
}

export const Route = createFileRoute("/courses/$courseId/")({
  loader: async ({ params }): Promise<{ course: CourseSeo | null }> => {
    try {
      const { data } = await supabase
        .from("courses")
        .select("id, title, description, image_url, price, is_free, lessons_count")
        .eq("id", params.courseId)
        .eq("is_published", true)
        .single();
      return { course: (data as CourseSeo | null) || null };
    } catch {
      return { course: null };
    }
  },
  head: ({ loaderData, params }) => {
    const course = loaderData?.course;
    if (!course) {
      return {
        meta: [
          { title: "تفاصيل الكورس — معلوم التعليمية" },
          {
            name: "description",
            content: "شاهد تفاصيل الكورس والدروس على منصة معلوم التعليمية",
          },
        ],
      };
    }
    const canonical = `https://ma3lum.vercel.app/courses/${params.courseId}`;
    const title = `${course.title} — معلوم التعليمية`;
    const description = seoDescription(course);
    const image = course.image_url || "https://ma3lum.vercel.app/logo.png";
    const price = course.is_free ? 0 : Number(Number(course.price || 0).toFixed(2));
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonical },
        { property: "og:image", content: image },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: canonical }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Course",
            name: course.title,
            description,
            url: canonical,
            image,
            inLanguage: "ar",
            provider: {
              "@type": "EducationalOrganization",
              name: "معلوم التعليمية",
              alternateName: ["معلوم", "Ma3lum"],
              url: "https://ma3lum.vercel.app/",
            },
            hasCourseInstance: {
              "@type": "CourseInstance",
              courseMode: "online",
            },
            offers: {
              "@type": "Offer",
              price,
              priceCurrency: "SAR",
              availability: "https://schema.org/InStock",
              url: canonical,
            },
          }),
        },
      ],
    };
  },
  component: CourseDetailPage,
});

interface Course {
  id: string;
  title: string;
  description: string | null;
  instructor: string;
  category: string;
  level: string;
  price: number;
  currency: string | null;
  image_url: string | null;
  lessons_count: number;
  students_count: number;
  is_free: boolean;
  stripe_price_id: string | null;
  rating_avg: number;
  rating_count: number;
  views_count: number;
  certificate_requirement?: string;
}

interface LessonRow {
  id: string;
  title: string;
  duration_minutes: number | null;
  is_preview: boolean | null;
  chapter_id: string | null;
}

interface ChapterRow {
  id: string;
  title: string;
}

interface ReviewRow {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  user_id: string;
}

interface ProfileNameRow {
  user_id: string;
  full_name: string | null;
}

interface CourseCategoryLink {
  category_id: string;
}

function CourseDetailPage() {
  const { courseId } = Route.useParams();
  const navigate = useNavigate();
  const { addToCart, isInCart } = useCart();
  const { openCheckout, loading: checkoutLoading } = useFawaterkCheckout();

  const [course, setCourse] = useState<Course | null>(null);
  const [chapters, setChapters] = useState<ChapterWithLessons[]>([]);
  const [uncategorized, setUncategorized] = useState<ChapterWithLessons["lessons"]>([]);
  const [allLessonIds, setAllLessonIds] = useState<string[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [allRatings, setAllRatings] = useState<number[]>([]);
  const [enrollment, setEnrollment] = useState<{ id: string; progress_percentage: number } | null>(null);
  const [myReview, setMyReview] = useState<{ id: string; rating: number; comment: string | null } | null>(null);
  const [canReview, setCanReview] = useState(false);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState("description");
  const [htmlQuizzes, setHtmlQuizzes] = useState<
    Array<{
      id: string;
      course_id: string | null;
      lesson_id: string | null;
      title: string;
      description: string | null;
      difficulty: string;
      estimated_minutes: number | null;
      image_url: string | null;
      completion_passing_percentage: number;
    }>
  >([]);
  const [quizResources, setQuizResources] = useState<LessonQuizResource[]>([]);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());
  const [finalExamPassed, setFinalExamPassed] = useState(false);
  const [certificate, setCertificate] = useState<{ id: string; verification_code: string } | null>(null);
  const [issuingCert, setIssuingCert] = useState(false);

  useEffect(() => {
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const uid = session?.user?.id || null;
      setUserId(uid);
      setUserEmail(session?.user?.email);

      const [courseRes, chaptersRes, lessonsRes, reviewsRes, catLinksRes, enrollmentCountRes] = await Promise.all([
        supabase
          .from("courses")
          .select("id, title, description, instructor, category, level, price, currency, image_url, lessons_count, students_count, is_free, stripe_price_id, rating_avg, rating_count, views_count, certificate_requirement")
          .eq("id", courseId)
          .single(),
        supabase.from("chapters").select("id, title").eq("course_id", courseId).order("sort_order"),
        supabase
          .from("lessons")
          .select("id, title, duration_minutes, is_preview, chapter_id")
          .eq("course_id", courseId)
          .eq("is_published", true)
          .order("sort_order")
          .order("created_at")
          .order("id"),
        supabase
          .from("course_reviews")
          .select("id, rating, comment, created_at, user_id")
          .eq("course_id", courseId)
          .order("created_at", { ascending: false }),
        supabase.from("course_categories").select("category_id").eq("course_id", courseId),
        supabase.rpc("get_course_enrollment_count", { _course_id: courseId }),
      ]);

      if (courseRes.data) {
        const courseData = courseRes.data as Course;
        if (enrollmentCountRes.error) {
          console.error("[courses/$courseId] enrollment count error:", enrollmentCountRes.error);
          toast.error("تعذر تحميل عدد الطلاب", { description: enrollmentCountRes.error.message });
          setCourse(courseData);
        } else {
          setCourse({ ...courseData, students_count: enrollmentCountRes.data });
        }
      }

      const lessonsData = (lessonsRes.data || []) as LessonRow[];
      const chaptersData = (chaptersRes.data || []) as ChapterRow[];
      const uncat = lessonsData
        .filter((l) => !l.chapter_id)
        .map((l) => ({
          id: l.id,
          title: l.title,
          duration_minutes: l.duration_minutes,
          is_preview: !!l.is_preview,
        }));
      const built: ChapterWithLessons[] = chaptersData.map((ch) => ({
        id: ch.id,
        title: ch.title,
        lessons: lessonsData
          .filter((l) => l.chapter_id === ch.id)
          .map((l) => ({ id: l.id, title: l.title, duration_minutes: l.duration_minutes, is_preview: !!l.is_preview })),
      }));
      setChapters(built);
      setUncategorized(uncat);
      setAllLessonIds(lessonsData.map((l) => l.id));

      const revRows = (reviewsRes.data || []) as ReviewRow[];
      const authorIds = Array.from(new Set(revRows.map((r) => r.user_id)));
      let nameMap: Record<string, string> = {};
      if (authorIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name")
          .in("user_id", authorIds);
        nameMap = Object.fromEntries((((profiles as ProfileNameRow[] | null) || []).map((p) => [p.user_id, p.full_name || "طالب"])));
      }
      setReviews(
        revRows.map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          created_at: r.created_at,
          author_name: nameMap[r.user_id] || "طالب",
        })),
      );
      setAllRatings(revRows.map((r) => r.rating));

      setCategoryIds((((catLinksRes.data as CourseCategoryLink[] | null) || []).map((l) => l.category_id)));

      const { data: hqData } = await supabase
        .from("html_quizzes")
        .select("id, course_id, lesson_id, title, description, difficulty, estimated_minutes, image_url, completion_passing_percentage")
        .eq("course_id", courseId)
        .eq("is_published", true)
        .order("sort_order");
      setHtmlQuizzes(hqData || []);
      // Quiz attachments for every lesson (shown under its lesson in the
      // sidebar). RLS on lesson_resources withholds locked lessons' files.
      const { data: quizResData } = await supabase
        .from("lesson_resources")
        .select("id, title, file_url, file_type, lesson_id, lessons!inner(course_id)")
        .eq("lessons.course_id", courseId)
        .order("sort_order");
      setQuizResources(((quizResData || []) as unknown as LessonQuizResource[]).filter(isQuizResource));


      if (uid) {
        const [enrRes, roleRes, myRevRes, canRevRes, certRes] = await Promise.all([
          supabase
            .from("enrollments")
            .select("id, progress_percentage")
            .eq("user_id", uid)
            .eq("course_id", courseId)
            .maybeSingle(),
          supabase.from("user_roles").select("role").eq("user_id", uid).in("role", ["admin", "instructor"]),
          supabase
            .from("course_reviews")
            .select("id, rating, comment")
            .eq("user_id", uid)
            .eq("course_id", courseId)
            .maybeSingle(),
          supabase.rpc("can_review_course", { _user_id: uid, _course_id: courseId }),
          supabase
            .from("certificates")
            .select("id, verification_code")
            .eq("user_id", uid)
            .eq("course_id", courseId)
            .maybeSingle(),
        ]);
        if (enrRes.data) setEnrollment(enrRes.data);
        if (roleRes.data && roleRes.data.length > 0) setIsAdmin(true);
        if (myRevRes.data) setMyReview(myRevRes.data);
        setCanReview(!!canRevRes.data);
        if (certRes.data) setCertificate(certRes.data);

        const { data: progressRows, error: progressError } = await supabase
          .from("lesson_progress")
          .select("lesson_id, completed")
          .eq("user_id", uid)
          .eq("course_id", courseId);
        if (progressError) {
          toast.error("تعذر تحميل تقدم الدروس", { description: progressError.message });
        } else {
          setCompletedLessonIds(new Set(
            (progressRows || []).filter((row) => row.completed).map((row) => row.lesson_id)
          ));
        }

        const finalQuiz = (hqData || []).find((quiz) => quiz.lesson_id === null);
        if (finalQuiz) {
          const { data: passedAttempt, error: attemptError } = await supabase
            .from("quiz_attempts")
            .select("id")
            .eq("user_id", uid)
            .eq("html_quiz_record_id", finalQuiz.id)
            .eq("html_quiz_id", "full")
            .gte("percentage", finalQuiz.completion_passing_percentage)
            .limit(1)
            .maybeSingle();
          if (attemptError) {
            toast.error("تعذر تحميل نتيجة الاختبار الشامل", { description: attemptError.message });
          } else {
            setFinalExamPassed(!!passedAttempt);
          }
        }
      }

      setLoading(false);
    };
    load();
  }, [courseId]);

  const handleEnrollFree = async () => {
    setEnrolling(true);
    try {
      // Re-check session live (don't rely on stale userId state)
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user.id ?? userId;

      if (!uid) {
        toast.info("سجّل دخولك للبدء في الكورس");
        navigate({ to: "/login" });
        return;
      }

      // Enroll (ignore duplicate errors)
      const { data: existing } = await supabase
        .from("enrollments")
        .select("id, progress_percentage")
        .eq("user_id", uid)
        .eq("course_id", courseId)
        .maybeSingle();
      if (!existing) {
        const { data: createdRows, error: enrollErr } = await supabase
          .rpc("enroll_free_course", { _course_id: courseId });
        const created = Array.isArray(createdRows) ? createdRows[0] : createdRows;
        if (enrollErr) {
          console.error("[courses/$courseId] enroll error:", enrollErr);
          toast.error("تعذر تسجيلك في الكورس", { description: enrollErr.message });
          return;
        }
        if (created) setEnrollment(created);
      } else {
        setEnrollment(existing);
      }

      // Find first lesson
      const { data: firstLesson, error: lessonErr } = await supabase
        .from("lessons")
        .select("id")
        .eq("course_id", courseId)
        .eq("is_published", true)
        .order("sort_order")
        .limit(1)
        .maybeSingle();

      if (lessonErr) {
        console.error("[courses/$courseId] first lesson error:", lessonErr);
        toast.error("تعذر تحميل دروس الكورس", { description: lessonErr.message });
        return;
      }

      if (!firstLesson?.id) {
        toast.info("لا توجد دروس منشورة في هذا الكورس بعد");
        return;
      }

      // Hard navigation guarantees the lesson page mounts fresh
      window.location.href = `/courses/${courseId}/lessons/${firstLesson.id}`;
    } catch (err: unknown) {
      console.error("[courses/$courseId] handleEnrollFree fatal:", err);
      const message = err instanceof Error ? err.message : "حدث خطأ غير متوقع";
      toast.error("حصل خطأ غير متوقع", { description: message });
    } finally {
      setEnrolling(false);
    }
  };

  const handleGetCertificate = async () => {
    if (!userId) return;
    setIssuingCert(true);
    try {
      const cert = await issueCertificateIfEligible(userId, courseId);
      if (cert) {
        setCertificate(cert);
        toast.success("🏅 تهانينا! تم إصدار شهادتك بنجاح");
        navigate({ to: "/certificates/$code", params: { code: cert.verification_code } });
      } else {
        toast.error("تعذر إصدار الشهادة", {
          description: "تأكد من إكمال جميع الدروس و/أو اجتياز الاختبار المطلوب للشهادة",
        });
      }
    } finally {
      setIssuingCert(false);
    }
  };

  const handleBuyNow = async () => {
    if (!userId) {
      toast.info("سجّل الدخول أولاً");
      navigate({ to: "/login" });
      return;
    }
    await openCheckout({
      kind: "course",
      courseIds: [courseId],
      customerEmail: userEmail,
      successUrl: `${window.location.origin}/courses/${courseId}?checkout=success`,
      cancelUrl: `${window.location.origin}/courses/${courseId}`,
    });
  };

  const reloadReviews = async () => {
    const { data } = await supabase
      .from("course_reviews")
      .select("id, rating, comment, created_at, user_id")
      .eq("course_id", courseId)
      .order("created_at", { ascending: false });
    const rows = (data || []) as ReviewRow[];
    const authorIds = Array.from(new Set(rows.map((r) => r.user_id)));
    let nameMap: Record<string, string> = {};
    if (authorIds.length > 0) {
      const { data: profiles } = await supabase.from("profiles").select("user_id, full_name").in("user_id", authorIds);
      nameMap = Object.fromEntries((((profiles as ProfileNameRow[] | null) || []).map((p) => [p.user_id, p.full_name || "طالب"])));
    }
    setReviews(
      rows.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        created_at: r.created_at,
        author_name: nameMap[r.user_id] || "طالب",
      })),
    );
    setAllRatings(rows.map((r) => r.rating));
    if (userId) {
      const mine = rows.find((r) => r.user_id === userId);
      setMyReview(mine ? { id: mine.id, rating: mine.rating, comment: mine.comment } : null);
    }
  };

  if (loading) {
    return (
      <div className="py-12 mx-auto max-w-5xl px-4 space-y-6">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    );
  }
  if (!course) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-bold mb-4">الكورس غير موجود</h1>
        <Link to="/courses">
          <Button variant="hero">العودة للكورسات</Button>
        </Link>
      </div>
    );
  }

  const isFree = course.is_free || course.price === 0;
  const isEnrolled = !!enrollment;
  const canAccessLessons = isEnrolled || isAdmin; // Full paywall: intro video only for visitors
  const totalLessons = chapters.reduce((a, c) => a + c.lessons.length, 0) + uncategorized.length;
  // A free course whose every lesson is preview-open is watchable by visitors
  // with no account (e.g. Digital Transformation); start goes straight in.
  const allLessonsOpen =
    isFree &&
    totalLessons > 0 &&
    [...uncategorized, ...chapters.flatMap((c) => c.lessons)].every((l) => l.is_preview);
  const finalExam = htmlQuizzes.find((quiz) => quiz.course_id === courseId && quiz.lesson_id === null);
  const otherHtmlQuizzes = htmlQuizzes.filter((quiz) => quiz.lesson_id !== null);
  const allLessonsCompleted = allLessonIds.length > 0 &&
    allLessonIds.every((lessonId) => completedLessonIds.has(lessonId));
  const totalMinutes =
    chapters.reduce((a, c) => a + c.lessons.reduce((b, l) => b + (l.duration_minutes || 0), 0), 0) +
    uncategorized.reduce((a, l) => a + (l.duration_minutes || 0), 0);
  const totalHours = Math.floor(totalMinutes / 60);
  const remainingMin = totalMinutes % 60;
  const durationLabel =
    totalMinutes === 0 ? null : totalHours > 0 ? `${totalHours} س ${remainingMin} د` : `${totalMinutes} د`;
  const firstLessonId =
    uncategorized[0]?.id || chapters.find((c) => c.lessons.length > 0)?.lessons[0]?.id || allLessonIds[0];

  return (
    <div className="min-h-screen pb-20 lg:pb-0 bg-gradient-to-b from-secondary/30 via-background to-background">
      <div className="relative">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-32 -end-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute top-20 -start-32 w-96 h-96 bg-accent/10 rounded-full blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <nav className="text-xs text-muted-foreground mb-5 flex items-center gap-2">
            <Link to="/" className="hover:text-primary transition-colors">
              الرئيسية
            </Link>
            <span>›</span>
            <Link to="/courses" className="hover:text-primary transition-colors">
              الكورسات
            </Link>
            <span>›</span>
            <span className="text-foreground/70 truncate max-w-[200px]">{course.title}</span>
          </nav>

          <div className="grid lg:grid-cols-[1fr_380px] gap-6 lg:gap-8 items-start">
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
              <Ma3lumVideoPlayer
                mode="course_preview"
                courseId={courseId}
                title={`${course.title} — معاينة`}
                poster={course.image_url}
                className="mb-6"
              />

              <div className="flex flex-wrap gap-2 mb-4">
                <span className="text-xs font-semibold bg-primary/10 text-primary px-3 py-1.5 rounded-full">
                  {getCourseTaxonomy(course).category}
                </span>
                <span className="text-xs font-semibold bg-accent/15 text-warm-foreground px-3 py-1.5 rounded-full">
                  {getCourseTaxonomy(course).level}
                </span>
                {isAdmin && (
                  <span className="text-xs font-semibold bg-success/15 text-success px-3 py-1.5 rounded-full">
                    مدير
                  </span>
                )}
              </div>

              <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-4 leading-tight">{course.title}</h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground mb-4">
                {Number(course.rating_avg) > 0 && course.rating_count > 0 && (
                  <StarRating
                    value={Number(course.rating_avg)}
                    size="sm"
                    readOnly
                    showValue
                    count={course.rating_count}
                  />
                )}
                {course.students_count > 0 && (
                  <span className="flex items-center gap-1.5">
                    <span className="text-base">👥</span>
                    {course.students_count.toLocaleString("ar-EG")} طالب
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <span className="text-base">📚</span>
                  {totalLessons} درس
                </span>
                {durationLabel && (
                  <span className="flex items-center gap-1.5">
                    <span className="text-base">⏱</span>
                    {durationLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 p-3 bg-card/60 border border-border/40 rounded-xl">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center text-sm font-bold text-primary">
                  {course.instructor?.charAt(0) || "م"}
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">المدرّس</p>
                  <p className="text-sm font-semibold text-foreground">{course.instructor || "معلوم التعليمية"}</p>
                </div>
              </div>
            </div>

            <aside className="lg:col-start-2 lg:row-start-1 lg:row-span-2 space-y-6 lg:sticky lg:top-24">
              <div className="bg-card rounded-2xl border border-border/60 p-6 shadow-xl shadow-primary/5">
              <div className="flex items-baseline gap-2 mb-5">
                <span className={`text-4xl font-extrabold ${isFree ? "text-success" : "text-foreground"}`}>
                  {isFree ? "مجاني" : formatPrice(course.price, course.currency)}
                </span>
                {!isFree && <span className="text-sm text-muted-foreground">دفعة واحدة</span>}
              </div>

              {isEnrolled ? (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-foreground font-semibold">تقدمك في الكورس</span>
                      <span className="text-primary font-bold">{enrollment!.progress_percentage}%</span>
                    </div>
                    <Progress value={enrollment!.progress_percentage} className="h-2.5" />
                  </div>
                  {firstLessonId && (
                    <Button
                      variant="hero"
                      size="lg"
                      className="w-full"
                      onClick={() => {
                        window.location.href = `/courses/${courseId}/lessons/${firstLessonId}`;
                      }}
                    >
                      {enrollment!.progress_percentage > 0 ? "أكمل التعلم ▶" : "ابدأ التعلم ▶"}
                    </Button>
                  )}
                  {course.certificate_requirement !== "none" && (
                    certificate ? (
                      <Link to="/certificates/$code" params={{ code: certificate.verification_code }} className="block">
                        <Button variant="warm" size="lg" className="w-full gap-2">
                          <Award className="h-5 w-5" />
                          عرض وتحميل الشهادة
                        </Button>
                      </Link>
                    ) : enrollment!.progress_percentage >= 100 ? (
                      <Button
                        variant="warm"
                        size="lg"
                        className="w-full gap-2"
                        onClick={handleGetCertificate}
                        disabled={issuingCert}
                      >
                        <Award className="h-5 w-5" />
                        {issuingCert ? "جارٍ إصدار الشهادة..." : "احصل على الشهادة"}
                      </Button>
                    ) : null
                  )}
                </div>
              ) : isAdmin ? (
                <>
                  {firstLessonId && (
                    <Button
                      variant="hero"
                      size="lg"
                      className="w-full"
                      onClick={() => {
                        window.location.href = `/courses/${courseId}/lessons/${firstLessonId}`;
                      }}
                    >
                      دخول المدير ▶
                    </Button>
                  )}
                </>
              ) : isFree ? (
                <Button
                  variant="hero"
                  size="lg"
                  className="w-full"
                  onClick={
                    allLessonsOpen && firstLessonId
                      ? () => {
                          window.location.href = `/courses/${courseId}/lessons/${firstLessonId}`;
                        }
                      : handleEnrollFree
                  }
                  disabled={enrolling}
                >
                  {allLessonsOpen
                    ? "ابدأ المشاهدة مجانًا من غير حساب ▶"
                    : enrolling
                      ? "جاري التسجيل..."
                      : "ابدأ الآن مجاناً 🎉"}
                </Button>
              ) : (
                <div className="space-y-2.5">
                  <Button variant="hero" size="lg" className="w-full" onClick={handleBuyNow} disabled={checkoutLoading}>
                    {checkoutLoading ? "..." : `اشترِ الآن — ${formatPrice(course.price, course.currency)}`}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      if (!userId) {
                        navigate({ to: "/login" });
                        return;
                      }
                      if (isInCart(courseId)) navigate({ to: "/cart" });
                      else addToCart(courseId);
                    }}
                  >
                    {isInCart(courseId) ? "🛒 عرض السلة" : "🛒 أضف للسلة"}
                  </Button>
                </div>
              )}

              <div className="mt-5 pt-5 border-t border-border/60 space-y-3">
                <p className="text-xs font-semibold text-foreground mb-2">هذا الكورس يشمل:</p>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="text-base">📚</span>
                  <span>{totalLessons} درس تفاعلي</span>
                </div>
                {durationLabel && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="text-base">⏱</span>
                    <span>{durationLabel} من المحتوى</span>
                  </div>
                )}
                {course.certificate_requirement !== "none" && (
                  <>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="text-base">🏆</span>
                      <span>شهادة إتمام معتمدة</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="text-base">♾️</span>
                      <span>وصول مدى الحياة</span>
                    </div>
                  </>
                )}
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="text-base">📱</span>
                  <span>متاح على جميع الأجهزة</span>
                </div>
              </div>
              </div>

              {/* Sticky Lessons Sidebar */}
              <div className="bg-card rounded-2xl border border-border/60 p-4 sm:p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/60">
                  <h2 className="text-base font-extrabold text-foreground">📚 قائمة الدروس</h2>
                  <span className="text-xs font-bold bg-primary/10 text-primary px-2.5 py-0.5 rounded-full">
                    {totalLessons} درس
                  </span>
                </div>

                <div className="lg:max-h-[520px] lg:overflow-y-auto lg:pe-1 pb-2">
                  <CourseContent
                    courseId={courseId}
                    chapters={[
                      ...(uncategorized.length > 0
                        ? [
                            {
                              id: "_uncat",
                              title: "دروس عامة",
                              lessons: uncategorized.map((l) => ({
                                ...l,
                                completed: completedLessonIds.has(l.id),
                              })),
                            },
                          ]
                        : []),
                      ...chapters.map((ch) => ({
                        ...ch,
                        lessons: ch.lessons.map((l) => ({
                          ...l,
                          completed: completedLessonIds.has(l.id),
                        })),
                      })),
                    ]}
                    canAccess={canAccessLessons}
                    quizzes={htmlQuizzes}
                    quizResources={quizResources}
                  />
                </div>

                {finalExam && (
                  <section className="rounded-xl border border-primary/25 bg-muted/20 p-4 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <div className={`rounded-lg p-2 shrink-0 ${finalExamPassed ? "bg-success/10 text-success" : "bg-primary/10 text-primary"}`}>
                        {finalExamPassed ? <CheckCircle2 className="h-5 w-5" /> : <Trophy className="h-5 w-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-primary">الخطوة الأخيرة · الاختبار الشامل</p>
                        <h3 className="font-bold text-sm text-foreground">{finalExam.title}</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {finalExamPassed
                            ? "اجتزت الاختبار الشامل بنجاح."
                            : allLessonsCompleted
                              ? `النجاح من ${finalExam.completion_passing_percentage}%.`
                              : `أكمل الدروس المنشورة (${completedLessonIds.size}/${allLessonIds.length}) لفتح الاختبار.`}
                        </p>
                      </div>
                    </div>
                    {finalExamPassed ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                        <CheckCircle2 className="h-3.5 w-3.5" /> مكتمل
                      </span>
                    ) : allLessonsCompleted && (isEnrolled || isAdmin) ? (
                      <Button asChild variant="hero" size="sm" className="w-full">
                        <Link to="/quizzes/$quizId" params={{ quizId: finalExam.id }}>ابدأ الاختبار الشامل</Link>
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <LockKeyhole className="h-3.5 w-3.5" />
                        {isEnrolled || isAdmin ? "مغلق حتى إكمال الدروس" : "سجّل في الكورس أولاً"}
                      </span>
                    )}
                  </section>
                )}

                {!canAccessLessons && [...uncategorized, ...chapters.flatMap((c) => c.lessons)].some((l) => !l.is_preview) && (
                  <p className="text-center text-xs text-muted-foreground">🔒 سجّل في الكورس لمشاهدة كل الدروس</p>
                )}
              </div>
            </aside>

            <div className="min-w-0 lg:col-start-1 lg:row-start-2">
              <Tabs
                value={tab === "content" ? "description" : tab}
                onValueChange={setTab}
                className="bg-card rounded-2xl border border-border/60 p-5 sm:p-6 shadow-sm"
              >
                <TabsList className="w-full justify-start bg-secondary/50 p-1 rounded-xl h-auto flex-wrap">
                  <TabsTrigger
                    value="description"
                    className="rounded-lg font-bold text-foreground/80 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                  >
                    الوصف
                  </TabsTrigger>
                  {otherHtmlQuizzes.length > 0 && (
                    <TabsTrigger
                      value="quizzes"
                      className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm"
                    >
                      📝 اختبارات ({otherHtmlQuizzes.length})
                    </TabsTrigger>
                  )}
                  <TabsTrigger
                    value="reviews"
                    className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm"
                  >
                    التقييمات ({course.rating_count})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="description" className="mt-6">
                  <p className="text-foreground leading-relaxed whitespace-pre-line">
                    {course.description?.trim() || "لا يوجد وصف متاح لهذا الكورس بعد."}
                  </p>
                </TabsContent>

                <TabsContent value="quizzes" className="mt-6">
                  {otherHtmlQuizzes.length === 0 ? (
                    <p className="text-center text-muted-foreground text-sm">لا توجد اختبارات</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3">
                      {otherHtmlQuizzes.map((q) => (
                        <Link
                          key={q.id}
                          to="/quizzes/$quizId"
                          params={{ quizId: q.id }}
                          className="bg-muted/30 hover:bg-muted/60 rounded-xl border border-border p-4 transition-colors block"
                        >
                          <h4 className="font-bold text-foreground mb-1">{q.title}</h4>
                          {q.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{q.description}</p>
                          )}
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>
                              {q.difficulty === "easy" ? "🟢 سهل" : q.difficulty === "hard" ? "🔴 صعب" : "🟡 متوسط"}
                            </span>
                            <span>•</span>
                            <span>⏱ {q.estimated_minutes || 15} د</span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="reviews" className="mt-6 space-y-6">
                  {course.rating_count > 0 ? (
                    <RatingDistribution ratings={allRatings} />
                  ) : (
                    <p className="text-center text-muted-foreground text-sm">لا توجد تقييمات بعد</p>
                  )}

                  {userId && canReview && (
                    <ReviewForm courseId={courseId} userId={userId} existingReview={myReview} onSaved={reloadReviews} />
                  )}
                  {userId && !canReview && !myReview && (
                    <div className="bg-muted/40 rounded-xl p-4 text-sm text-muted-foreground text-center">
                      💡 يمكنك إضافة تقييم بعد إكمال 50% من الكورس على الأقل
                    </div>
                  )}

                  <ReviewsList reviews={reviews} />
                </TabsContent>
              </Tabs>
            </div>
          </div>

          <SimilarCourses courseId={courseId} categoryIds={categoryIds} title={course.title} category={course.category} />
        </div>
      </div>

      {/* Sticky Mobile Action Bar */}
      <div className="lg:hidden fixed bottom-[calc(4.1rem+env(safe-area-inset-bottom))] inset-x-0 z-30 border-t border-border/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-4 py-2.5 shadow-[0_-8px_24px_rgb(15_23_42_/_0.08)]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {isEnrolled ? (
              <>
                <p className="text-[11px] text-muted-foreground font-medium">تقدمك في الكورس</p>
                <p className="text-base font-extrabold text-primary tabular-nums">{enrollment!.progress_percentage}% مكتمل</p>
              </>
            ) : (
              <>
                <p className="text-[11px] text-muted-foreground font-medium truncate">{course.title}</p>
                <p className={`text-lg font-extrabold leading-tight ${isFree ? "text-success" : "text-foreground"}`}>
                  {isFree ? "مجاني" : formatPrice(course.price, course.currency)}
                </p>
              </>
            )}
          </div>

          <div className="shrink-0">
            {isEnrolled && firstLessonId ? (
              <Button
                variant="hero"
                size="default"
                className="rounded-xl px-5 font-bold"
                onClick={() => {
                  window.location.href = `/courses/${courseId}/lessons/${firstLessonId}`;
                }}
              >
                {enrollment!.progress_percentage > 0 ? "أكمل التعلم ▶" : "ابدأ التعلم ▶"}
              </Button>
            ) : isAdmin && firstLessonId ? (
              <Button
                variant="hero"
                size="default"
                className="rounded-xl px-5 font-bold"
                onClick={() => {
                  window.location.href = `/courses/${courseId}/lessons/${firstLessonId}`;
                }}
              >
                دخول المدير ▶
              </Button>
            ) : isFree ? (
              <Button
                variant="hero"
                size="default"
                className="rounded-xl px-5 font-bold"
                onClick={
                  allLessonsOpen && firstLessonId
                    ? () => {
                        window.location.href = `/courses/${courseId}/lessons/${firstLessonId}`;
                      }
                    : handleEnrollFree
                }
                disabled={enrolling}
              >
                {allLessonsOpen ? "شاهد مجانًا ▶" : enrolling ? "جاري التسجيل..." : "ابدأ مجاناً 🎉"}
              </Button>
            ) : (
              <Button
                variant="hero"
                size="default"
                className="rounded-xl px-5 font-bold"
                onClick={handleBuyNow}
                disabled={checkoutLoading}
              >
                {checkoutLoading ? "..." : "اشترِ الآن"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
