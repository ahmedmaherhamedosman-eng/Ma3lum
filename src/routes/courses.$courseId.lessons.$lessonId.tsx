import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { LessonSidebar, type SidebarChapter, type SidebarQuizItem, type QuizStatusMap } from "@/components/LessonSidebar";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Menu,
  X,
  Clock,
  BookOpen,
  FileText,
  MessageCircle,
  Eye,
  PlayCircle,
  Trophy,
  Folder,
  File as FileIcon,
  ClipboardCheck,
  ExternalLink,
  Maximize2,
  Minimize2,
  Award,
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { QuizAttemptsSummary } from "@/components/quizzes/QuizAttemptsSummary";
import {
  parseHtmlQuizResult,
  saveHtmlQuizAttempt,
  type HtmlQuizAttemptRow,
} from "@/lib/htmlQuizAttempts";
import { LessonComments } from "@/components/LessonComments";
import { issueCertificateIfEligible } from "@/lib/issueCertificate";
import { Ma3lumVideoPlayer } from "@/components/Ma3lumVideoPlayer";
import { getGoogleDriveDownloadUrl, isGoogleDriveUrl } from "@/lib/mediaLinks";

export const Route = createFileRoute("/courses/$courseId/lessons/$lessonId")({
  head: () => ({
    meta: [
      { title: "مشاهدة الدرس — معلوم" },
      { name: "description", content: "شاهد الدرس وتعلم مع منصة معلوم" },
    ],
  }),
  component: LessonViewerPage,
});

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  sort_order: number;
  duration_minutes: number | null;
  course_id: string;
  chapter_id: string | null;
  is_preview: boolean;
  is_published?: boolean;
}

interface Resource {
  id: string;
  title: string;
  file_url: string;
  file_type: string | null;
}

interface LessonProgressRow {
  lesson_id: string;
  completed: boolean | null;
}

function getFileTypeColor(type: string | null) {
  const t = (type || "").toLowerCase();
  if (["pdf"].includes(t)) return "bg-red-500/10 text-red-600 dark:text-red-400";
  if (["doc", "docx"].includes(t)) return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
  if (["xls", "xlsx", "csv"].includes(t)) return "bg-green-500/10 text-green-600 dark:text-green-400";
  if (["zip", "rar", "7z"].includes(t)) return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(t)) return "bg-pink-500/10 text-pink-600 dark:text-pink-400";
  if (["mp4", "mov", "webm"].includes(t)) return "bg-purple-500/10 text-purple-600 dark:text-purple-400";
  return "bg-primary/10 text-primary";
}

function LessonViewerPage() {
  const { courseId, lessonId } = Route.useParams();
  const navigate = useNavigate();

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [allLessons, setAllLessons] = useState<Lesson[]>([]);
  const [chapters, setChapters] = useState<{ id: string; title: string }[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [progressPct, setProgressPct] = useState(0);
  const [courseTitle, setCourseTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [studentLabel, setStudentLabel] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [resumeSeconds, setResumeSeconds] = useState(0);
  const [autoCompleted, setAutoCompleted] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [commentsCount, setCommentsCount] = useState(0);
  const [courseQuizzes, setCourseQuizzes] = useState<Tables<"html_quizzes">[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<HtmlQuizAttemptRow[]>([]);
  const [activeSidebarQuizId, setActiveSidebarQuizId] = useState<string | null>(null);
  const [openQuizId, setOpenQuizId] = useState<string | null>(null);
  const [quizFullscreenId, setQuizFullscreenId] = useState<string | null>(null);
  const [courseCertificate, setCourseCertificate] = useState<{ id: string; verification_code: string } | null>(null);
  const [issuingCert, setIssuingCert] = useState(false);
  const quizFrameWindowsRef = useRef(new Map<string, { window: Window; quizRecordId: string }>());

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [courseRes, lessonRes, lessonsRes, chaptersRes, resourcesRes, commentsRes, lessonQuizzesRes] = await Promise.all([
        supabase.from("courses").select("title, price, is_free").eq("id", courseId).single(),
        supabase
          .from("lessons")
          .select("id, title, description, content, sort_order, duration_minutes, course_id, chapter_id, is_preview, is_published")
          .eq("id", lessonId)
          .single(),
        supabase
          .from("lessons")
          .select("id, title, description, content, sort_order, duration_minutes, course_id, chapter_id, is_preview, is_published")
          .eq("course_id", courseId)
          .eq("is_published", true)
          .order("sort_order")
          .order("created_at")
          .order("id"),
        supabase.from("chapters").select("id, title").eq("course_id", courseId).order("sort_order"),
        supabase.from("lesson_resources").select("*").eq("lesson_id", lessonId).order("sort_order"),
        supabase.from("lesson_comments").select("id", { count: "exact", head: true }).eq("lesson_id", lessonId),
        supabase
          .from("html_quizzes")
          .select("*")
          .eq("course_id", courseId)
          .eq("is_published", true)
          .order("sort_order"),
      ]);

      if (courseRes.data) setCourseTitle(courseRes.data.title);
      if (lessonRes.data) setLesson(lessonRes.data as Lesson);
      if (lessonsRes.data) setAllLessons(lessonsRes.data as Lesson[]);
      if (chaptersRes.data) setChapters(chaptersRes.data);
      if (resourcesRes.data) setResources(resourcesRes.data as Resource[]);
      setCommentsCount(commentsRes.count || 0);
      const loadedCourseQuizzes = (lessonQuizzesRes.data as Tables<"html_quizzes">[] | null) || [];
      setCourseQuizzes(loadedCourseQuizzes);
      const currentLessonQuizzes = loadedCourseQuizzes.filter((q) => q.lesson_id === lessonId);
      setOpenQuizId(currentLessonQuizzes[0]?.id || null);
      setActiveSidebarQuizId(null);
      setQuizFullscreenId(null);

      const isFree = courseRes.data?.is_free || courseRes.data?.price === 0;
      const loadedLesson = lessonRes.data as Lesson | null;
      const isPreviewLesson = !!loadedLesson?.is_preview;
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user.id || null;
      setUserId(uid);
      setStudentLabel(session?.user.email || null);

      if (!isFree && !isPreviewLesson && !session) {
        navigate({ to: "/login" });
        return;
      }

      let isAdminLocal = false;
      let isEnrolledLocal = false;
      if (uid) {
        const [adminRes, enrollRes] = await Promise.all([
          supabase.from("user_roles").select("role").eq("user_id", uid).eq("role", "admin").maybeSingle(),
          supabase.from("enrollments").select("id").eq("user_id", uid).eq("course_id", courseId).maybeSingle(),
        ]);
        isAdminLocal = !!adminRes.data;
        isEnrolledLocal = !!enrollRes.data;

        if (isFree && !isEnrolledLocal && !isAdminLocal) {
          const { error: enrollErr } = await supabase
            .from("enrollments")
            .insert({ user_id: uid, course_id: courseId });
          if (!enrollErr) isEnrolledLocal = true;
        }
      }
      setIsAdmin(isAdminLocal);
      setIsEnrolled(isEnrolledLocal);

      if (isAdminLocal) {
        const { data: adminLessons } = await supabase
          .from("lessons")
          .select("id, title, description, content, sort_order, duration_minutes, course_id, chapter_id, is_preview, is_published")
          .eq("course_id", courseId)
          .order("sort_order")
          .order("created_at")
          .order("id");
        if (adminLessons) setAllLessons(adminLessons as Lesson[]);
      }

      if (!isFree && !isPreviewLesson && !isAdminLocal && !isEnrolledLocal) {
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      setResumeSeconds(0);
      setAutoCompleted(false);
      setActiveTab("overview");
      if (uid) {
        const [progRes, enrollProgRes, currentLessonProgRes, certRes] = await Promise.all([
          supabase.from("lesson_progress").select("lesson_id, completed").eq("user_id", uid).eq("course_id", courseId),
          supabase.from("enrollments").select("progress_percentage").eq("user_id", uid).eq("course_id", courseId).maybeSingle(),
          supabase.from("lesson_progress").select("watched_seconds, completed").eq("user_id", uid).eq("lesson_id", lessonId).maybeSingle(),
          supabase.from("certificates").select("id, verification_code").eq("user_id", uid).eq("course_id", courseId).maybeSingle(),
        ]);
        const completed = new Set<string>();
        (((progRes.data as LessonProgressRow[] | null) || [])).forEach((p) => p.completed && completed.add(p.lesson_id));
        setCompletedIds(completed);
        setProgressPct(enrollProgRes.data?.progress_percentage ?? 0);
        setCourseCertificate(certRes.data || null);
        if (currentLessonProgRes.data && !currentLessonProgRes.data.completed) {
          setResumeSeconds(currentLessonProgRes.data.watched_seconds || 0);
        }

        if (isEnrolledLocal) {
          await supabase
            .from("enrollments")
            .update({ last_lesson_id: lessonId })
            .eq("user_id", uid)
            .eq("course_id", courseId);
        }

        if (loadedCourseQuizzes.length > 0) {
          const { data: attemptsData, error: attemptsError } = await supabase
            .from("quiz_attempts")
            .select("*")
            .eq("user_id", uid)
            .in("html_quiz_record_id", loadedCourseQuizzes.map((q) => q.id))
            .not("html_quiz_id", "is", null)
            .order("created_at", { ascending: true })
            .order("attempt_number", { ascending: true });
          if (attemptsError) {
            toast.error("تعذّر تحميل محاولات الاختبارات", { description: attemptsError.message });
            setQuizAttempts([]);
          } else {
            setQuizAttempts((attemptsData as HtmlQuizAttemptRow[] | null) || []);
          }
        } else {
          setQuizAttempts([]);
        }
      }

      setLoading(false);
    };
    load();
  }, [courseId, lessonId, navigate]);

  const handleSaveWatchedSeconds = useCallback(
    async (seconds: number) => {
      if (!userId || seconds < 5) return;
      await supabase.from("lesson_progress").upsert(
        {
          user_id: userId,
          lesson_id: lessonId,
          course_id: courseId,
          watched_seconds: seconds,
          last_watched_at: new Date().toISOString(),
        },
        { onConflict: "user_id,lesson_id" }
      );
    },
    [userId, lessonId, courseId]
  );

  const lessonQuizzes = useMemo(
    () => courseQuizzes.filter((q) => q.lesson_id === lessonId),
    [courseQuizzes, lessonId]
  );

  const completedQuizIds = useMemo(
    () => new Set(
      quizAttempts
        .filter((attempt) => {
          const quiz = courseQuizzes.find((item) => item.id === attempt.html_quiz_record_id);
          if (!quiz || attempt.percentage < quiz.completion_passing_percentage) return false;
          return quiz.lesson_id !== null || attempt.html_quiz_id === "full";
        })
        .map((attempt) => attempt.html_quiz_record_id)
        .filter((id): id is string => !!id)
    ),
    [courseQuizzes, quizAttempts]
  );

  const canOpenFinalExam = allLessons.length > 0 && allLessons.every((item) => completedIds.has(item.id));
  const sidebarQuizzes = useMemo(
    () => courseQuizzes.filter((quiz) => quiz.lesson_id !== null || canOpenFinalExam),
    [canOpenFinalExam, courseQuizzes]
  );

  const courseFinalQuiz = courseQuizzes.find((q) => q.course_id === courseId && q.lesson_id === null);
  const finalExamPassed = !!courseFinalQuiz && quizAttempts.some(
    (attempt) =>
      attempt.html_quiz_record_id === courseFinalQuiz.id &&
      attempt.html_quiz_id === "full" &&
      attempt.percentage >= courseFinalQuiz.completion_passing_percentage
  );

  const activeSidebarQuiz = useMemo(
    () => courseQuizzes.find((q) => q.id === activeSidebarQuizId) || null,
    [courseQuizzes, activeSidebarQuizId]
  );

  const markCompleteCore = useCallback(async (markAs: boolean) => {
    if (!userId) return false;
    if (markAs) {
      const { error } = await supabase.rpc("mark_lesson_complete", {
        _course_id: courseId,
        _lesson_id: lessonId,
      });
      if (error) {
        console.error("[courses/$courseId/lessons/$lessonId] mark complete error:", error);
        return false;
      }
    } else {
      const { error } = await supabase.from("lesson_progress").upsert(
        {
          user_id: userId,
          lesson_id: lessonId,
          course_id: courseId,
          completed: false,
          last_watched_at: new Date().toISOString(),
        },
        { onConflict: "user_id,lesson_id" }
      );
      if (error) {
        console.error("[courses/$courseId/lessons/$lessonId] unmark complete error:", error);
        return false;
      }
    }

    setCompletedIds((current) => {
      const next = new Set(current);
      if (markAs) next.add(lessonId); else next.delete(lessonId);
      return next;
    });

    const { data, error: enrollmentError } = await supabase
      .from("enrollments")
      .select("progress_percentage")
      .eq("user_id", userId)
      .eq("course_id", courseId)
      .maybeSingle();
    if (enrollmentError) {
      console.error("[courses/$courseId/lessons/$lessonId] progress refresh error:", enrollmentError);
      return false;
    }
    if (data) {
      setProgressPct(data.progress_percentage);
      if (markAs && data.progress_percentage >= 100) {
        try {
          const cert = await issueCertificateIfEligible(userId, courseId);
          if (cert) {
            setCourseCertificate(cert);
            toast.success("🏅 تهانينا! تم إصدار شهادتك", {
              duration: 6000,
              action: {
                label: "عرض الشهادة",
                onClick: () => navigate({ to: "/certificates/$code", params: { code: cert.verification_code } }),
              },
            });
          }
        } catch { /* silent */ }
      }
    }
    return true;
  }, [courseId, lessonId, navigate, userId]);

  const handleMarkComplete = async () => {
    if (!userId) {
      toast.info("سجّل دخولك لحفظ تقدمك");
      return;
    }
    setMarking(true);
    const isCompleted = completedIds.has(lessonId);
    const ok = await markCompleteCore(!isCompleted);
    if (!ok) toast.error("تعذر حفظ التقدم");
    else toast.success(isCompleted ? "تم إلغاء الإكمال" : "✓ أحسنت! درس مكتمل");
    setMarking(false);
  };

  const handleClaimCertificate = async () => {
    if (!userId) return;
    setIssuingCert(true);
    try {
      const cert = await issueCertificateIfEligible(userId, courseId);
      if (cert) {
        setCourseCertificate(cert);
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

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const frame = Array.from(quizFrameWindowsRef.current.values()).find(
        (entry) => entry.window === event.source
      );
      if (!frame) return;

      const result = parseHtmlQuizResult(event.data);
      if (!result) return;
      if (!userId) {
        toast.info("سجّل الدخول لحفظ نتيجة الاختبار");
        return;
      }

      try {
        const saved = await saveHtmlQuizAttempt(frame.quizRecordId, result);
        setQuizAttempts((prev) => [...prev, saved]);
        toast.success(`تم حفظ نتيجتك: ${saved.score}/${saved.total} (${saved.percentage}%)`);

        const [progressRes, enrollmentRes] = await Promise.all([
          supabase
            .from("lesson_progress")
            .select("lesson_id, completed")
            .eq("user_id", userId)
            .eq("course_id", courseId),
          supabase
            .from("enrollments")
            .select("progress_percentage")
            .eq("user_id", userId)
            .eq("course_id", courseId)
            .maybeSingle(),
        ]);
        if (progressRes.error || enrollmentRes.error) {
          const progressError = progressRes.error || enrollmentRes.error;
          toast.error("حُفظت نتيجة الاختبار، لكن تعذّر تحديث عرض التقدم", {
            description: progressError?.message,
          });
        } else {
          setCompletedIds(new Set(
            ((progressRes.data as LessonProgressRow[] | null) || [])
              .filter((row) => row.completed)
              .map((row) => row.lesson_id)
          ));
          setProgressPct(enrollmentRes.data?.progress_percentage ?? 0);

          if (enrollmentRes.data?.progress_percentage === 100) {
            try {
              const cert = await issueCertificateIfEligible(userId, courseId);
              if (cert) {
                setCourseCertificate(cert);
                toast.success("🏅 تهانينا! تم إصدار شهادتك", {
                  duration: 6000,
                  action: {
                    label: "عرض الشهادة",
                    onClick: () => navigate({ to: "/certificates/$code", params: { code: cert.verification_code } }),
                  },
                });
              }
            } catch (certificateError) {
              console.error("[courses/$courseId/lessons/$lessonId] certificate issue error:", certificateError);
              toast.error("اكتمل الكورس، لكن تعذّر إصدار الشهادة");
            }
          }
        }
      } catch (saveError) {
        toast.error("تعذّر حفظ نتيجة الاختبار", {
          description: saveError instanceof Error ? saveError.message : String(saveError),
        });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [courseId, lessonId, navigate, userId]);

  const sidebarStructure = useMemo(() => {
    const uncat = allLessons
      .filter((l) => !l.chapter_id)
      .map((l) => ({
        id: l.id, title: l.title, duration_minutes: l.duration_minutes,
        completed: completedIds.has(l.id), is_preview: l.is_preview,
      }));
    const built: SidebarChapter[] = chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      lessons: allLessons
        .filter((l) => l.chapter_id === ch.id)
        .map((l) => ({
          id: l.id, title: l.title, duration_minutes: l.duration_minutes,
          completed: completedIds.has(l.id), is_preview: l.is_preview,
        })),
    }));
    return { built, uncat };
  }, [allLessons, chapters, completedIds]);

  const quizStatusMap = useMemo<QuizStatusMap>(() => {
    const bestByQuiz: Record<string, number> = {};
    for (const a of quizAttempts) {
      if (!a.quiz_id) continue;
      const pct = Number(a.percentage) || 0;
      if (bestByQuiz[a.quiz_id] === undefined || pct > bestByQuiz[a.quiz_id]) {
        bestByQuiz[a.quiz_id] = pct;
      }
    }
    const map: QuizStatusMap = {};
    for (const [qid, bestPct] of Object.entries(bestByQuiz)) {
      map[qid] = {
        status: bestPct >= 50 ? "passed" : "failed",
        bestPct,
      };
    }
    return map;
  }, [quizAttempts]);

  if (accessDenied) {
    return (
      <div className="py-20 text-center px-4">
        <h1 className="text-2xl font-bold text-foreground mb-3">يجب شراء الكورس أولاً</h1>
        <p className="text-muted-foreground mb-6">هذا الكورس مدفوع — اشترِه لمشاهدة الدروس.</p>
        <Link to="/courses/$courseId" params={{ courseId }}>
          <Button variant="hero">صفحة الكورس</Button>
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-8 mx-auto max-w-7xl px-4 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="aspect-video rounded-2xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-bold mb-4">الدرس غير موجود</h1>
        <Link to="/courses/$courseId" params={{ courseId }}>
          <Button variant="hero">العودة للكورس</Button>
        </Link>
      </div>
    );
  }

  const currentIndex = allLessons.findIndex((l) => l.id === lessonId);
  const prev = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const next = currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;
  const completed = completedIds.has(lessonId);
  const totalLessons = allLessons.length;
  const completedCount = completedIds.size;
  const completedProgressSteps = completedIds.size + (finalExamPassed ? 1 : 0);
  const totalProgressSteps = totalLessons + (courseFinalQuiz ? 1 : 0);
  const currentChapter = lesson.chapter_id ? chapters.find((c) => c.id === lesson.chapter_id) : null;

  return (
    <div className="min-h-[80vh] flex relative overflow-x-clip bg-gradient-to-b from-secondary/20 via-background to-background">
      {/* Main Column */}
      <div className="flex-1 min-w-0">
        {/* Sticky Header: Breadcrumb + Progress */}
        <div className="sticky top-16 sm:top-[4.5rem] z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-border px-3 sm:px-6 py-2.5 sm:py-3 shadow-sm">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border bg-muted/50 hover:bg-muted text-xs font-bold text-foreground shrink-0 transition-colors"
              aria-label="محتوى الكورس"
            >
              <Menu size={16} />
              <span>الدروس</span>
            </button>
            <div className="flex-1 min-w-0">
              <nav className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-0.5 truncate">
                <Link to="/courses" className="hover:text-primary transition-colors">الكورسات</Link>
                <span>›</span>
                <Link to="/courses/$courseId" params={{ courseId }} className="hover:text-primary transition-colors truncate max-w-[150px]">
                  {courseTitle}
                </Link>
                {currentChapter && (
                  <>
                    <span>›</span>
                    <span className="truncate max-w-[100px]">{currentChapter.title}</span>
                  </>
                )}
              </nav>
              <h2 className="text-sm font-bold text-foreground truncate flex items-center gap-2">
                {completed && <CheckCircle2 size={14} className="text-success shrink-0" />}
                {lesson.title}
              </h2>
            </div>
            <div className="flex sm:hidden items-center shrink-0">
              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary tabular-nums">
                {progressPct}%
              </span>
            </div>
            <div className="hidden sm:flex flex-col items-end gap-1 min-w-[140px]">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">{completedProgressSteps}/{totalProgressSteps}</span>
                <span className="font-bold text-primary tabular-nums">{progressPct}%</span>
              </div>
              <div className="w-32 h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full gradient-hero transition-all duration-500" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="p-3 sm:p-6 pb-24 lg:pb-8 max-w-5xl mx-auto">
          {isAdmin && !(lesson as Lesson & { is_published?: boolean }).is_published && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-300">
              <span>👁️ وضع معاينة الأدمن — هذا الدرس مسودة ومخفي حالياً عن الطلاب</span>
              <Link to="/admin/lessons/$courseId" params={{ courseId }} className="underline hover:opacity-80">
                العودة لإدارة الدروس
              </Link>
            </div>
          )}
          {/* Video Player OR Selected Sidebar Quiz */}
          {activeSidebarQuiz ? (
            <div className="mb-6 rounded-2xl border-2 border-primary/30 bg-card overflow-hidden shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <ClipboardCheck className="h-4 w-4 text-primary shrink-0" />
                  <h3 className="font-bold text-sm text-foreground truncate">{activeSidebarQuiz.title}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveSidebarQuizId(null)}
                    className="h-8 text-xs"
                  >
                    ← العودة لفيديو الدرس
                  </Button>
                </div>
              </div>
              <div className="h-[70dvh] min-h-[420px] lg:h-[650px] w-full bg-white">
                {activeSidebarQuiz.source_type === "url" && activeSidebarQuiz.external_url ? (
                  <iframe
                    src={activeSidebarQuiz.external_url}
                    title={activeSidebarQuiz.title}
                    ref={(element) => {
                      const key = `sidebar:${activeSidebarQuiz.id}`;
                      if (element?.contentWindow) {
                        quizFrameWindowsRef.current.set(key, {
                          window: element.contentWindow,
                          quizRecordId: activeSidebarQuiz.id,
                        });
                      } else {
                        quizFrameWindowsRef.current.delete(key);
                      }
                    }}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    className="w-full h-full border-0"
                  />
                ) : activeSidebarQuiz.source_type === "file" && activeSidebarQuiz.html_file_path ? (
                  <iframe
                    src={
                      supabase.storage.from("html-quizzes").getPublicUrl(activeSidebarQuiz.html_file_path).data
                        .publicUrl
                    }
                    title={activeSidebarQuiz.title}
                    ref={(element) => {
                      const key = `sidebar:${activeSidebarQuiz.id}`;
                      if (element?.contentWindow) {
                        quizFrameWindowsRef.current.set(key, {
                          window: element.contentWindow,
                          quizRecordId: activeSidebarQuiz.id,
                        });
                      } else {
                        quizFrameWindowsRef.current.delete(key);
                      }
                    }}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    className="w-full h-full border-0"
                  />
                ) : (
                  <iframe
                    srcDoc={activeSidebarQuiz.html_content || ""}
                    title={activeSidebarQuiz.title}
                    ref={(element) => {
                      const key = `sidebar:${activeSidebarQuiz.id}`;
                      if (element?.contentWindow) {
                        quizFrameWindowsRef.current.set(key, {
                          window: element.contentWindow,
                          quizRecordId: activeSidebarQuiz.id,
                        });
                      } else {
                        quizFrameWindowsRef.current.delete(key);
                      }
                    }}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    className="w-full h-full border-0"
                  />
                )}
              </div>
              <div className="p-4 border-t border-border">
                <QuizAttemptsSummary
                  attempts={quizAttempts.filter((a) => a.html_quiz_record_id === activeSidebarQuiz.id)}
                />
              </div>
            </div>
          ) : (
            <Ma3lumVideoPlayer
              mode="lesson"
              lessonId={lessonId}
              courseId={courseId}
              title={lesson.title}
              resumeSeconds={resumeSeconds}
              completed={completed}
              studentLabel={studentLabel}
              onProgressSeconds={handleSaveWatchedSeconds}
              onEnded={async () => {
                if (userId && lessonQuizzes.length === 0 && !autoCompleted && !completedIds.has(lessonId)) {
                  setAutoCompleted(true);
                  await markCompleteCore(true);
                  toast.success("✓ درس مكتمل — جاري الانتقال للدرس التالي...");
                }
                if (lessonQuizzes.length > 0) return;
                const idx = allLessons.findIndex((l) => l.id === lessonId);
                const nx = idx >= 0 && idx < allLessons.length - 1 ? allLessons[idx + 1] : null;
                if (nx) {
                  setTimeout(() => {
                    navigate({
                      to: "/courses/$courseId/lessons/$lessonId",
                      params: { courseId, lessonId: nx.id },
                    });
                  }, 1500);
                }
              }}
              className="mb-4"
            />
          )}

          {/* Title + Mark Complete (directly under video) */}
          <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl md:text-3xl font-extrabold text-foreground leading-tight">
                {lesson.title}
              </h1>
            </div>
            {userId && lessonQuizzes.length === 0 && (
              <Button
                variant={completed ? "outline" : "hero"}
                size="lg"
                onClick={handleMarkComplete}
                disabled={marking}
                className={completed ? "border-success/50 text-success hover:bg-success/10" : ""}
              >
                <CheckCircle2 size={18} className={completed ? "text-success" : ""} />
                {completed ? "تم الإكمال ✓" : "تعليم كمكتمل"}
              </Button>
            )}
          </div>

          {/* Lesson Quiz Card ("اختبار الدرس") — shown immediately under the lesson video */}
          {!activeSidebarQuiz && lessonQuizzes.length > 0 && (
            <section className="mb-6 space-y-4">
              {lessonQuizzes.map((q) => {
                const isOpen = openQuizId === q.id;
                const isFs = quizFullscreenId === q.id;
                let iframeSrc: string | null = null;
                let iframeSrcDoc: string | null = null;

                if (q.source_type === "url" && q.external_url) {
                  iframeSrc = q.external_url;
                } else if (q.source_type === "file" && q.html_file_path) {
                  const { data } = supabase.storage.from("html-quizzes").getPublicUrl(q.html_file_path);
                  iframeSrc = data.publicUrl;
                } else if (q.source_type === "code" && q.html_content) {
                  iframeSrcDoc = q.html_content;
                }

                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border-2 border-primary/25 bg-card p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <ClipboardCheck className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                              اختبار الدرس
                            </span>
                            <h2 className="text-lg font-bold text-foreground">{q.title}</h2>
                          </div>
                          {q.description && (
                            <p className="mt-1 text-xs text-muted-foreground">{q.description}</p>
                          )}
                          <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                            <span>
                              {q.difficulty === "easy" ? "🟢 سهل" : q.difficulty === "hard" ? "🔴 صعب" : "🟡 متوسط"}
                            </span>
                            <span>•</span>
                            <span>⏱ {q.estimated_minutes || 15} دقيقة</span>
                          </div>
                          <p className="mt-2 text-xs font-medium text-primary">
                            يُحتسب الدرس مكتملًا عند تحقيق {q.completion_passing_percentage}% على الأقل.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant={isOpen ? "outline" : "hero"}
                          size="sm"
                          onClick={() => setOpenQuizId(isOpen ? null : q.id)}
                        >
                          {isOpen ? "إخفاء الاختبار" : "فتح الاختبار هنا"}
                        </Button>
                        <Link to="/quizzes/$quizId" params={{ quizId: q.id }}>
                          <Button type="button" variant="outline" size="sm" className="gap-1">
                            <ExternalLink className="h-3.5 w-3.5" />
                            صفحة منفصلة
                          </Button>
                        </Link>
                      </div>
                    </div>

                    {isOpen && (iframeSrc || iframeSrcDoc) && (
                      <div className={isFs ? "fixed inset-0 z-50 bg-background p-4 flex flex-col gap-3" : "space-y-3"}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-muted-foreground">
                            {isFs ? q.title : "يمكنك حل الاختبار التفاعلي مباشرة هنا:"}
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setQuizFullscreenId(isFs ? null : q.id)}
                              className="h-8 text-xs gap-1"
                            >
                              {isFs ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                              {isFs ? "تصغير" : "ملء الشاشة"}
                            </Button>
                          </div>
                        </div>

                        <div
                          className={`${
                            isFs ? "flex-1" : "h-[650px]"
                          } w-full rounded-xl overflow-hidden border border-border bg-white shadow-inner`}
                        >
                          {iframeSrc ? (
                            <iframe
                              src={iframeSrc}
                              title={q.title}
                              ref={(element) => {
                                const key = `lesson:${q.id}`;
                                if (element?.contentWindow) {
                                  quizFrameWindowsRef.current.set(key, {
                                    window: element.contentWindow,
                                    quizRecordId: q.id,
                                  });
                                } else {
                                  quizFrameWindowsRef.current.delete(key);
                                }
                              }}
                              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                              className="w-full h-full border-0"
                            />
                          ) : (
                            <iframe
                              srcDoc={iframeSrcDoc || ""}
                              title={q.title}
                              ref={(element) => {
                                const key = `lesson:${q.id}`;
                                if (element?.contentWindow) {
                                  quizFrameWindowsRef.current.set(key, {
                                    window: element.contentWindow,
                                    quizRecordId: q.id,
                                  });
                                } else {
                                  quizFrameWindowsRef.current.delete(key);
                                }
                              }}
                              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                              className="w-full h-full border-0"
                            />
                          )}
                        </div>
                      </div>
                    )}

                    <QuizAttemptsSummary
                      attempts={quizAttempts.filter((a) => a.html_quiz_record_id === q.id)}
                    />
                  </div>
                );
              })}
            </section>
          )}

          {/* Quick Info Chips */}
          <div className="flex flex-wrap items-center gap-2 mb-5 pb-4 border-b border-border/60">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-300 px-3 py-1.5 rounded-full">
              <BookOpen size={13} className="text-blue-600 dark:text-blue-400" />
              الدرس {currentIndex + 1} من {totalLessons}
            </span>
            {lesson.duration_minutes && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-full">
                <Clock size={13} className="text-amber-600 dark:text-amber-400" />
                {lesson.duration_minutes} دقيقة
              </span>
            )}
            {currentChapter && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-violet-500/10 text-violet-700 dark:text-violet-300 px-3 py-1.5 rounded-full">
                <Folder size={13} className="text-violet-600 dark:text-violet-400" />
                {currentChapter.title}
              </span>
            )}
            {lesson.is_preview && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 rounded-full">
                <Eye size={13} className="text-emerald-600 dark:text-emerald-400" /> معاينة مجانية
              </span>
            )}
          </div>

          {/* Course Completed / Certificate Banner */}
          {userId && (courseCertificate || progressPct >= 100) && (
            <div className="mb-5 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/70 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Award size={20} />
                </span>
                <div>
                  <p className="font-bold text-emerald-950 dark:text-emerald-100 text-sm">
                    {courseCertificate ? "تهانينا! شهادتك جاهزة" : "أتممت دروس الكورس بنسبة 100%!"}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {courseCertificate
                      ? "يمكنك عرض الشهادة والتحقق منها أو تحميلها بصيغة PDF"
                      : "اضغط للحصول على شهادة إتمام الكورس"}
                  </p>
                </div>
              </div>
              {courseCertificate ? (
                <Link to="/certificates/$code" params={{ code: courseCertificate.verification_code }}>
                  <Button variant="hero" size="sm" className="gap-1.5">
                    <Award size={15} />
                    عرض وتحميل الشهادة
                  </Button>
                </Link>
              ) : (
                <Button
                  variant="hero"
                  size="sm"
                  className="gap-1.5"
                  onClick={handleClaimCertificate}
                  disabled={issuingCert}
                >
                  <Award size={15} />
                  {issuingCert ? "جارٍ الإصدار..." : "احصل على الشهادة"}
                </Button>
              )}
            </div>
          )}

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-8">
            <TabsList className="w-full justify-start bg-white dark:bg-slate-900 border border-border p-1.5 h-auto flex-wrap gap-1.5 rounded-2xl">
              <TabsTrigger value="overview" className="data-[state=active]:bg-blue-500/10 data-[state=active]:text-blue-700 dark:data-[state=active]:text-blue-300 rounded-xl gap-1.5">
                <BookOpen size={14} className="text-blue-600" />
                نظرة عامة
              </TabsTrigger>
              {lesson.content && (
                <TabsTrigger value="content" className="data-[state=active]:bg-indigo-500/10 data-[state=active]:text-indigo-700 dark:data-[state=active]:text-indigo-300 rounded-xl gap-1.5">
                  <FileText size={14} className="text-indigo-600" />
                  المحتوى التفصيلي
                </TabsTrigger>
              )}
              <TabsTrigger value="resources" className="data-[state=active]:bg-emerald-500/10 data-[state=active]:text-emerald-700 dark:data-[state=active]:text-emerald-300 rounded-xl gap-1.5">
                <Download size={14} className="text-emerald-600" />
                الملفات
                {resources.length > 0 && (
                  <span className="bg-emerald-500/15 text-emerald-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {resources.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="discussion" className="data-[state=active]:bg-violet-500/10 data-[state=active]:text-violet-700 dark:data-[state=active]:text-violet-300 rounded-xl gap-1.5">
                <MessageCircle size={14} className="text-violet-600" />
                النقاش
                {commentsCount > 0 && (
                  <span className="bg-violet-500/15 text-violet-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {commentsCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="mt-5">
              <div className="bg-card rounded-xl border border-border/60 p-6 space-y-5">
                {lesson.description ? (
                  <div>
                    <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                      <BookOpen size={16} className="text-primary" />
                      وصف الدرس
                    </h3>
                    <p className="text-foreground/80 leading-relaxed whitespace-pre-line">
                      {lesson.description}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm text-center py-4">
                    لا يوجد وصف لهذا الدرس — انتقل لتبويب "المحتوى التفصيلي" أو ابدأ المشاهدة.
                  </p>
                )}

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-border/60">
                  <div className="text-center p-3 rounded-lg bg-muted/40">
                    <div className="text-2xl font-bold text-primary tabular-nums">{currentIndex + 1}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">رقم الدرس</div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/40">
                    <div className="text-2xl font-bold text-foreground tabular-nums">
                      {lesson.duration_minutes || "—"}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">دقيقة</div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/40">
                    <div className="text-2xl font-bold text-success tabular-nums">{completedCount}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">مكتمل</div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-muted/40">
                    <div className="text-2xl font-bold text-warm-foreground tabular-nums">{progressPct}%</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">تقدمك</div>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* Content Tab */}
            {lesson.content && (
              <TabsContent value="content" className="mt-5">
                <article className="bg-card rounded-xl border border-border/60 p-6 md:p-8">
                  <div className="prose prose-sm md:prose-base max-w-none">
                    <p className="whitespace-pre-line text-foreground/90 leading-loose">
                      {lesson.content}
                    </p>
                  </div>
                </article>
              </TabsContent>
            )}

            {/* Resources Tab */}
            <TabsContent value="resources" className="mt-5">
              <div className="bg-card rounded-xl border border-border/60 p-6">
                {resources.length === 0 ? (
                  <div className="text-center py-10">
                    <FileIcon size={40} className="mx-auto text-muted-foreground/40 mb-3" />
                    <p className="text-muted-foreground text-sm">لا توجد ملفات مرفقة لهذا الدرس</p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {resources.map((r) => {
                      const isDrive = isGoogleDriveUrl(r.file_url);
                      const href = isDrive ? getGoogleDriveDownloadUrl(r.file_url) || r.file_url : r.file_url;
                      return (
                        <a
                          key={r.id}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={!isDrive}
                          className="group flex items-center gap-3 p-4 rounded-xl border border-border/60 bg-background/50 hover:border-primary/40 hover:bg-primary/5 hover:shadow-md transition-all"
                        >
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${getFileTypeColor(r.file_type)}`}>
                            <FileIcon size={20} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                              {r.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground uppercase mt-0.5 flex items-center gap-1.5">
                              <span>{r.file_type || "ملف"}</span>
                              {isDrive && (
                                <span className="normal-case rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 text-[10px] font-semibold">
                                  Google Drive
                                </span>
                              )}
                            </p>
                          </div>
                          {isDrive ? (
                            <ExternalLink size={18} className="text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                          ) : (
                            <Download size={18} className="text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Discussion Tab */}
            <TabsContent value="discussion" className="mt-5">
              <div className="bg-card rounded-xl border border-border/60 p-6">
                <LessonComments
                  lessonId={lessonId}
                  courseId={courseId}
                  userId={userId}
                  isAdmin={isAdmin}
                  isEnrolled={isEnrolled}
                />
              </div>
            </TabsContent>
          </Tabs>

          {/* Prev/Next Navigation Cards */}
          <div className="grid sm:grid-cols-2 gap-3 pt-6 mt-2 border-t border-border/60">
            {prev ? (
              <Link
                to="/courses/$courseId/lessons/$lessonId"
                params={{ courseId, lessonId: prev.id }}
                className="group flex items-center gap-3 p-4 rounded-xl border border-border/60 bg-card hover:border-primary/40 hover:bg-primary/5 transition-all"
              >
                <ChevronRight size={20} className="text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                <div className="min-w-0 flex-1 text-start">
                  <p className="text-[11px] text-muted-foreground font-semibold mb-0.5">الدرس السابق</p>
                  <p className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                    {prev.title}
                  </p>
                  {prev.duration_minutes && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">⏱ {prev.duration_minutes} دقيقة</p>
                  )}
                </div>
              </Link>
            ) : (
              <div />
            )}

            {next ? (
              <Link
                to="/courses/$courseId/lessons/$lessonId"
                params={{ courseId, lessonId: next.id }}
                className="group flex items-center gap-3 p-4 rounded-xl border border-primary/30 bg-gradient-to-l from-primary/10 to-primary/5 hover:from-primary/15 hover:to-primary/10 transition-all sm:col-start-2"
              >
                <div className="min-w-0 flex-1 text-end">
                  <p className="text-[11px] text-primary font-semibold mb-0.5">الدرس التالي</p>
                  <p className="font-semibold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                    {next.title}
                  </p>
                  {next.duration_minutes && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">⏱ {next.duration_minutes} دقيقة</p>
                  )}
                </div>
                <ChevronLeft size={20} className="text-primary shrink-0" />
              </Link>
            ) : (
              <Link
                to="/courses/$courseId"
                params={{ courseId }}
                className="group flex items-center gap-3 p-4 rounded-xl border border-success/30 bg-gradient-to-l from-success/10 to-success/5 hover:from-success/15 hover:to-success/10 transition-all sm:col-start-2"
              >
                <div className="min-w-0 flex-1 text-end">
                  <p className="text-[11px] text-success font-semibold mb-0.5">🎉 أنهيت الكورس</p>
                  <p className="font-semibold text-sm text-foreground group-hover:text-success transition-colors">
                    العودة لصفحة الكورس
                  </p>
                </div>
                <Trophy size={20} className="text-success shrink-0" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Mobile Bottom Lesson Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-8px_24px_rgb(15_23_42_/_0.08)]">
        <div className="flex items-center justify-between gap-2">
          {prev ? (
            <Link
              to="/courses/$courseId/lessons/$lessonId"
              params={{ courseId, lessonId: prev.id }}
              className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl border border-border bg-muted/50 text-xs font-bold text-foreground active:scale-95 transition-all shrink-0"
              aria-label="الدرس السابق"
            >
              <ChevronRight size={16} />
              <span>السابق</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl border border-border bg-muted/50 text-xs font-bold text-foreground active:scale-95 transition-all shrink-0"
            >
              <Menu size={15} />
              <span>الدروس</span>
            </button>
          )}

          {userId && lessonQuizzes.length === 0 ? (
            <Button
              variant={completed ? "outline" : "hero"}
              size="sm"
              onClick={handleMarkComplete}
              disabled={marking}
              className={`flex-1 h-10 rounded-xl text-xs font-bold active:scale-95 transition-all ${
                completed ? "border-success/50 text-success hover:bg-success/10" : ""
              }`}
            >
              <CheckCircle2 size={15} className={completed ? "text-success" : ""} />
              <span className="truncate">{completed ? "تم الإكمال ✓" : "تعليم كمكتمل"}</span>
            </Button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex-1 h-10 rounded-xl bg-primary/10 text-primary text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              <BookOpen size={15} />
              <span>قائمة الدروس ({currentIndex + 1}/{totalLessons})</span>
            </button>
          )}

          {next ? (
            <Link
              to="/courses/$courseId/lessons/$lessonId"
              params={{ courseId, lessonId: next.id }}
              className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm active:scale-95 transition-all shrink-0"
              aria-label="الدرس التالي"
            >
              <span>التالي</span>
              <ChevronLeft size={16} />
            </Link>
          ) : (
            <Link
              to="/courses/$courseId"
              params={{ courseId }}
              className="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-xl bg-success text-success-foreground text-xs font-bold shadow-sm active:scale-95 transition-all shrink-0"
            >
              <span>إنهاء</span>
              <Trophy size={15} />
            </Link>
          )}
        </div>
      </div>

      {/* Sidebar overlay (mobile) */}
      {sidebarOpen && (
        <button
          className="lg:hidden fixed inset-0 bg-black/40 z-30"
          onClick={() => setSidebarOpen(false)}
          aria-label="إغلاق"
        />
      )}

      <aside
        className={`fixed top-16 sm:top-[4.5rem] bottom-0 end-0 w-[85vw] max-w-80 lg:w-80 bg-white dark:bg-slate-900 border-s border-border z-40 transition-transform duration-300 lg:sticky lg:top-[4.5rem] lg:bottom-auto lg:h-[calc(100vh-4.5rem)] lg:shrink-0 lg:self-start lg:z-10 ${
          sidebarOpen
            ? "translate-x-0 visible pointer-events-auto"
            : "max-lg:rtl:-translate-x-full max-lg:ltr:translate-x-full max-lg:invisible max-lg:pointer-events-none lg:translate-x-0 lg:visible lg:pointer-events-auto"
        }`}
      >
        <button
          className="lg:hidden absolute top-2 start-2 p-2 rounded-lg hover:bg-muted z-10"
          onClick={() => setSidebarOpen(false)}
          aria-label="إغلاق"
        >
          <X size={18} />
        </button>
        <LessonSidebar
          courseId={courseId}
          currentLessonId={lessonId}
          chapters={sidebarStructure.built}
          uncategorized={sidebarStructure.uncat}
          progressPct={progressPct}
          completedCount={completedCount}
          totalCount={totalLessons}
          quizzes={sidebarQuizzes as SidebarQuizItem[]}
          completedQuizIds={completedQuizIds}
          quizStatusMap={quizStatusMap}
          activeQuizId={activeSidebarQuizId}
          onSelectQuiz={(q) => {
            setActiveSidebarQuizId(q.id);
            setSidebarOpen(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onSelectLesson={() => {
            setActiveSidebarQuizId(null);
            setSidebarOpen(false);
          }}
        />
      </aside>
    </div>
  );
}
