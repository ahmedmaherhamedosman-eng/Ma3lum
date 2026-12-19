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
  PanelLeftOpen,
  Lightbulb,
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { parseQuizGating } from "@/lib/quizGating";
import { enhanceQuizFeedback } from "@/lib/quizFeedback";
import { QuizAttemptsSummary } from "@/components/quizzes/QuizAttemptsSummary";
import {
  parseHtmlQuizResult,
  saveHtmlQuizAttempt,
  type HtmlQuizAttemptRow,
} from "@/lib/htmlQuizAttempts";
import { LessonComments } from "@/components/LessonComments";
import { isQuizResource, type LessonQuizResource } from "@/lib/lessonQuizResources";
import { issueCertificateIfEligible } from "@/lib/issueCertificate";
import { Ma3lumVideoPlayer } from "@/components/Ma3lumVideoPlayer";
import { getGoogleDriveDownloadUrl, isGoogleDriveUrl } from "@/lib/mediaLinks";
import { textDirection } from "@/lib/textDirection";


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
  const [quizResources, setQuizResources] = useState<LessonQuizResource[]>([]);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [progressPct, setProgressPct] = useState(0);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseImageUrl, setCourseImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [studentLabel, setStudentLabel] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [resumeSeconds, setResumeSeconds] = useState(0);
  const [autoCompleted, setAutoCompleted] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [courseIsFree, setCourseIsFree] = useState(false);
  const [quizGating, setQuizGating] = useState({ enabled: false, passPercentage: 50 });
  const [lastQuizResult, setLastQuizResult] = useState<{ quizId: string; score: number; total: number; percentage: number } | null>(null);
  const [quizRetryKey, setQuizRetryKey] = useState(0);
  const enrollPromiseRef = useRef<Promise<boolean> | null>(null);
  const progressErrorToastRef = useRef(false);
  const [activeTab, setActiveTab] = useState("content");
  const [commentsCount, setCommentsCount] = useState(0);
  // html_content is fetched lazily only when a code quiz is opened.
  const [courseQuizzes, setCourseQuizzes] = useState<
    (Pick<
      Tables<"html_quizzes">,
      | "id"
      | "course_id"
      | "lesson_id"
      | "title"
      | "description"
      | "difficulty"
      | "estimated_minutes"
      | "source_type"
      | "external_url"
      | "html_file_path"
      | "completion_passing_percentage"
      | "sort_order"
    > & { html_content?: string | null })[]
  >([]);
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
      // Session -> role/enrollment chain runs in parallel with the content
      // queries instead of after them.
      const authPromise = supabase.auth.getSession().then(async ({ data: { session } }) => {
        const uid = session?.user.id || null;
        if (!uid) return { session, adminRes: null, enrollRes: null };
        const [adminRes, enrollRes] = await Promise.all([
          supabase.from("user_roles").select("role").eq("user_id", uid).in("role", ["admin", "instructor"]),
          supabase.from("enrollments").select("id").eq("user_id", uid).eq("course_id", courseId).maybeSingle(),
        ]);
        return { session, adminRes, enrollRes };
      });
      const [courseRes, lessonRes, lessonsRes, chaptersRes, auth] = await Promise.all([
        supabase.from("courses").select("title, price, is_free, image_url, certificate_config").eq("id", courseId).single(),
        supabase
          .from("lessons")
          .select("id, title, sort_order, duration_minutes, course_id, chapter_id, is_preview, is_published")
          .eq("id", lessonId)
          .single(),
        supabase
          .from("lessons")
          .select("id, title, sort_order, duration_minutes, chapter_id, is_preview, is_published")
          .eq("course_id", courseId)
          .eq("is_published", true)
          .order("sort_order")
          .order("created_at")
          .order("id"),
        supabase.from("chapters").select("id, title").eq("course_id", courseId).order("sort_order"),
        authPromise,
      ]);

      if (courseRes.data) {
        setCourseTitle(courseRes.data.title);
        setCourseImageUrl(courseRes.data.image_url || null);
        setQuizGating(parseQuizGating(courseRes.data.certificate_config));
      }
      if (lessonRes.data) setLesson(lessonRes.data as Lesson);
      if (lessonsRes.data) setAllLessons(lessonsRes.data as Lesson[]);
      if (chaptersRes.data) setChapters(chaptersRes.data);
      let loadedCourseQuizzes: typeof courseQuizzes = [];
      setActiveSidebarQuizId(null);
      setQuizFullscreenId(null);

      const loadedLesson = lessonRes.data as Lesson | null;
      const { session, adminRes, enrollRes } = auth;
      const uid = session?.user.id || null;
      setUserId(uid);
      const meta = session?.user.user_metadata || {};
      const studentName = meta.full_name || meta.name || "";
      setStudentLabel(
        session?.user.email
          ? studentName
            ? `${studentName} • ${session.user.email}`
            : session.user.email
          : null
      );

      // Full paywall for paid lessons: enrolled students and admin/instructor.
      // A preview lesson in a free course is open to visitors.
      let isAdminLocal = !!(adminRes?.data && adminRes.data.length > 0);
      let isEnrolledLocal = !!enrollRes?.data;
      const isFreePreviewLesson =
        !!loadedLesson?.is_preview && (!!courseRes.data?.is_free || courseRes.data?.price === 0);
      setIsAdmin(isAdminLocal);
      setIsEnrolled(isEnrolledLocal);
      setCourseIsFree(!!courseRes.data?.is_free || courseRes.data?.price === 0);
      enrollPromiseRef.current = null;
      progressErrorToastRef.current = false;

      if (isAdminLocal) {
        const { data: adminLessons } = await supabase
          .from("lessons")
          .select("id, title, sort_order, duration_minutes, chapter_id, is_preview, is_published")
          .eq("course_id", courseId)
          .order("sort_order")
          .order("created_at")
          .order("id");
        if (adminLessons) setAllLessons(adminLessons as Lesson[]);
      }

      if (!isAdminLocal && !isEnrolledLocal && !isFreePreviewLesson) {
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      // Access granted: only now fetch lesson body, attachments and quizzes.
      const [contentRes, resourcesRes, commentsRes, lessonQuizzesRes] = await Promise.all([
        (supabase.rpc as any)("get_lesson_content", { _lesson_id: lessonId }),
        supabase.from("lesson_resources").select("id, title, file_url, file_type").eq("lesson_id", lessonId).order("sort_order"),
        supabase.from("lesson_comments").select("id", { count: "exact", head: true }).eq("lesson_id", lessonId),
        supabase
          .from("html_quizzes")
          .select("id, course_id, lesson_id, title, description, difficulty, estimated_minutes, source_type, external_url, html_file_path, completion_passing_percentage, sort_order")
          .eq("course_id", courseId)
          .eq("is_published", true)
          .order("sort_order"),
      ]);
      let contentRow = Array.isArray(contentRes.data) ? contentRes.data[0] : contentRes.data;
      if (!contentRow) {
        // Pre-migration fallback; removed once get_lesson_content is live.
        const { data: direct } = await supabase.from("lessons").select("description, content").eq("id", lessonId).maybeSingle();
        contentRow = direct || undefined;
      }
      if (loadedLesson && contentRow) {
        setLesson({ ...loadedLesson, description: contentRow.description ?? null, content: contentRow.content ?? null });
        loadedLesson.content = contentRow.content ?? null;
      }
      if (resourcesRes.data) setResources(resourcesRes.data as Resource[]);
      // Quiz attachments for every lesson (shown under its lesson in the
      // sidebar). RLS on lesson_resources withholds locked lessons' files.
      const { data: quizResData } = await supabase
        .from("lesson_resources")
        .select("id, title, file_url, file_type, lesson_id, lessons!inner(course_id)")
        .eq("lessons.course_id", courseId)
        .order("sort_order");
      setQuizResources(((quizResData || []) as unknown as LessonQuizResource[]).filter(isQuizResource));

      setCommentsCount(commentsRes.count || 0);
      loadedCourseQuizzes = lessonQuizzesRes.data || [];
      setCourseQuizzes(loadedCourseQuizzes);
      setOpenQuizId(loadedCourseQuizzes.filter((q) => q.lesson_id === lessonId)[0]?.id || null);

      setResumeSeconds(0);
      setAutoCompleted(false);
      setActiveTab(loadedLesson?.content ? "content" : "overview");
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
          await supabase.rpc("set_last_lesson", { _course_id: courseId, _lesson_id: lessonId });
        }

        if (loadedCourseQuizzes.length > 0) {
          const { data: attemptsData, error: attemptsError } = await supabase
            .from("quiz_attempts")
            .select("id, quiz_id, html_quiz_record_id, html_quiz_id, attempt_number, score, total, percentage, created_at")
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

  // Fetch a code quiz's html_content only when it is actually opened
  // (lesson quiz card or sidebar quiz), not for every quiz in the course.
  useEffect(() => {
    const wantedIds = [openQuizId, activeSidebarQuizId].filter(
      (id): id is string => !!id,
    );
    for (const id of wantedIds) {
      const quiz = courseQuizzes.find((q) => q.id === id);
      if (!quiz || quiz.source_type !== "code" || quiz.html_content) continue;
      void supabase
        .from("html_quizzes")
        .select("id, html_content")
        .eq("id", id)
        .single()
        .then(({ data }) => {
          if (!data) return;
          setCourseQuizzes((prev) =>
            prev.map((q) =>
              q.id === id ? { ...q, html_content: data.html_content } : q,
            ),
          );
        });
    }
  }, [openQuizId, activeSidebarQuizId, courseQuizzes]);

  // Progress RPCs require an enrollment row. Free/open courses and
  // admin/instructor viewing used to skip enrollment, so every progress
  // save was rejected (FORBIDDEN / "Course enrollment required") and
  // lesson_progress stayed empty. Enroll first, once, then save.
  const ensureEnrollment = useCallback(async (): Promise<boolean> => {
    if (!userId) return false;
    if (isEnrolled) return true;
    if (!courseIsFree && !isAdmin) return false;
    if (!enrollPromiseRef.current) {
      enrollPromiseRef.current = (async () => {
        const { error } = isAdmin
          ? await supabase.rpc("admin_enroll_student", { _user_id: userId, _course_id: courseId })
          : await supabase.rpc("enroll_free_course", { _course_id: courseId });
        if (error) {
          console.error("[lesson] auto-enroll for progress failed:", error);
          enrollPromiseRef.current = null;
          return false;
        }
        setIsEnrolled(true);
        return true;
      })();
    }
    return enrollPromiseRef.current;
  }, [userId, isEnrolled, courseIsFree, isAdmin, courseId]);

  const handleSaveWatchedSeconds = useCallback(
    async (seconds: number) => {
      if (!userId || seconds < 5) return;
      if (!(await ensureEnrollment())) {
        if (!progressErrorToastRef.current) {
          progressErrorToastRef.current = true;
          toast.error("تعذر حفظ تقدمك", { description: "سجّل في الكورس أولًا لحفظ التقدم" });
        }
        return;
      }
      const { error } = await supabase.rpc("update_lesson_progress", {
        _lesson_id: lessonId, _watched_seconds: Math.floor(seconds), _completed: null,
      });
      if (error && !progressErrorToastRef.current) {
        progressErrorToastRef.current = true;
        console.error("[lesson] save watched seconds failed:", error);
        toast.error("تعذر حفظ تقدمك", { description: error.message });
      }
    },
    [userId, lessonId, ensureEnrollment]
  );

  const lessonQuizzes = useMemo(
    () => courseQuizzes.filter((q) => q.lesson_id === lessonId),
    [courseQuizzes, lessonId]
  );

  const quizPassed = useCallback((quizId: string, fallbackPct: number) => {
    const need = quizGating.enabled ? quizGating.passPercentage : fallbackPct;
    return quizAttempts.some((a) => a.html_quiz_record_id === quizId && Number(a.percentage) >= need);
  }, [quizAttempts, quizGating]);
  const attemptsToday = useCallback((quizId: string) => {
    const today = new Date().toDateString();
    return quizAttempts.filter((a) => a.html_quiz_record_id === quizId && new Date(a.created_at).toDateString() === today).length;
  }, [quizAttempts]);
  const currentGateBlocked = quizGating.enabled && !isAdmin && lessonQuizzes.length > 0 && !lessonQuizzes.every((q) => quizPassed(q.id, q.completion_passing_percentage));
  const blockNext = useCallback(() => {
    toast.error(`اجتز اختبار الدرس الحالي أولًا (النجاح من ${quizGating.passPercentage}%)`);
    if (lessonQuizzes[0]) setOpenQuizId(lessonQuizzes[0].id);
    window.scrollTo({ top: 0, behavior: "smooth" });
    return false;
  }, [lessonQuizzes, quizGating.passPercentage]);
  // Direct-URL enforcement: earliest earlier lesson with unpassed quiz wins.
  useEffect(() => {
    if (loading || !quizGating.enabled || isAdmin || !userId) return;
    const idx = allLessons.findIndex((l) => l.id === lessonId);
    if (idx <= 0) return;
    for (const l of allLessons.slice(0, idx)) {
      const qs = courseQuizzes.filter((q) => q.lesson_id === l.id);
      if (qs.length && !qs.every((q) => quizPassed(q.id, q.completion_passing_percentage))) {
        toast.error("اجتز اختبار الدرس السابق أولًا للانتقال لهذا الدرس");
        navigate({ to: "/courses/$courseId/lessons/$lessonId", params: { courseId, lessonId: l.id }, replace: true });
        return;
      }
    }
  }, [loading, quizGating.enabled, isAdmin, userId, allLessons, lessonId, courseQuizzes, quizPassed, courseId, navigate]);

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
    if (!(await ensureEnrollment())) return false;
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
      const { error } = await supabase.rpc("update_lesson_progress", {
        _lesson_id: lessonId, _watched_seconds: null, _completed: false,
      });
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
  }, [courseId, lessonId, navigate, userId, ensureEnrollment]);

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
        setLastQuizResult({ quizId: frame.quizRecordId, score: saved.score, total: saved.total, percentage: Number(saved.percentage) });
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
        <p className="text-muted-foreground mb-6">الدروس مقفولة بالكامل للمشتركين — شاهد الفيديو التعريفي في صفحة الكورس، واشترك لمشاهدة الدروس.</p>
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
    <div className="min-h-[80vh] flex relative overflow-x-clip bg-[#F5F7FB] dark:bg-slate-950">
      {/* Main Column */}
      <div className="flex-1 min-w-0">
        {/* Sticky Header: Breadcrumbs + Sidebar Toggle + Progress */}
        <div className="sticky top-16 sm:top-[4.5rem] z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-6 py-2.5 sm:py-3 shadow-sm">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FB] dark:bg-slate-800 hover:bg-slate-200/70 text-xs font-bold text-[#17275B] dark:text-slate-100 shrink-0 transition-colors"
              aria-label="محتوى الكورس"
            >
              <Menu size={16} />
              <span>محتوى الكورس</span>
            </button>
            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#2455B8]/25 bg-[#2455B8]/10 hover:bg-[#2455B8]/15 text-xs font-bold text-[#17275B] dark:text-blue-300 shrink-0 transition-colors"
                aria-label="إظهار محتوى الكورس"
              >
                <PanelLeftOpen size={15} />
                <span>محتوى الكورس</span>
              </button>
            )}
            <div className="flex-1 min-w-0">
              <nav className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
                <Link to="/my-courses" className="hover:text-[#2455B8] font-medium transition-colors shrink-0">
                  كورساتي
                </Link>
                <span>›</span>
                <Link
                  to="/courses/$courseId"
                  params={{ courseId }}
                  className="hover:text-[#2455B8] font-medium transition-colors truncate max-w-[160px]"
                >
                  {courseTitle}
                </Link>
                {currentChapter && (
                  <>
                    <span>›</span>
                    <span className="truncate max-w-[120px] hidden sm:inline">{currentChapter.title}</span>
                  </>
                )}
                <span className="hidden md:inline">›</span>
                <span className="hidden md:inline font-bold text-[#17275B] dark:text-slate-100 truncate max-w-[200px]">
                  {lesson.title}
                </span>
              </nav>
            </div>
            <div className="flex sm:hidden items-center shrink-0">
              <span className="rounded-full bg-[#2455B8]/10 px-2.5 py-1 text-[11px] font-bold text-[#2455B8] tabular-nums">
                {progressPct}%
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {completedProgressSteps}/{totalProgressSteps}
              </span>
              <div className="w-28 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#2455B8] to-[#F28B19] transition-all duration-500 rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="text-xs font-extrabold text-[#17275B] dark:text-blue-400 tabular-nums">
                {progressPct}%
              </span>
            </div>
          </div>
        </div>

        <div className="p-3 sm:p-6 pb-24 lg:pb-10 max-w-5xl mx-auto space-y-5">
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
                    srcDoc={enhanceQuizFeedback(activeSidebarQuiz.html_content || "")}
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
              lessonNumber={Math.max(1, allLessons.findIndex((l) => l.id === lessonId) + 1)}
              resumeSeconds={resumeSeconds}
              completed={completed}
              studentLabel={studentLabel}
              onProgressSeconds={handleSaveWatchedSeconds}
              onEnded={async () => {
                if (userId && lessonQuizzes.length === 0 && !autoCompleted && !completedIds.has(lessonId)) {
                  setAutoCompleted(true);
                  const ok = await markCompleteCore(true);
                  if (!ok) {
                    setAutoCompleted(false);
                    toast.error("تعذر حفظ إكمال الدرس", { description: "اضغط «تعليم كمكتمل» للمحاولة مرة أخرى" });
                    return;
                  }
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
              className="rounded-2xl overflow-hidden shadow-lg shadow-[#17275B]/10 border border-slate-200/80 dark:border-slate-800"
            />
          )}

          {/* Lesson Header Card (Title, Meta, Mark Complete, Description) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F28B19]/15 text-[#F28B19] px-3 py-1 text-xs font-extrabold">
                  <PlayCircle size={13} />
                  الدرس الحالي
                </span>
                {lesson.duration_minutes && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-[#2455B8]/10 text-[#2455B8] dark:text-blue-300 px-3 py-1 rounded-full">
                    <Clock size={13} />
                    {lesson.duration_minutes} دقيقة
                  </span>
                )}
                {false && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-3 py-1 rounded-full">
                    <Eye size={13} /> معاينة مجانية
                  </span>
                )}
              </div>

              {userId && lessonQuizzes.length === 0 && (
                <Button
                  variant={completed ? "outline" : "hero"}
                  size="sm"
                  onClick={handleMarkComplete}
                  disabled={marking}
                  className={
                    completed
                      ? "border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10 rounded-xl"
                      : "bg-[#2455B8] hover:bg-[#17275B] text-white rounded-xl"
                  }
                >
                  <CheckCircle2 size={16} className={completed ? "text-emerald-600" : ""} />
                  {completed ? "تم الإكمال ✓" : "تعليم كمكتمل"}
                </Button>
              )}
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-[#17275B] dark:text-white leading-tight">
                {lesson.title}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 flex flex-wrap items-center gap-2">
                {currentChapter && (
                  <>
                    <span className="font-semibold text-[#2455B8] dark:text-blue-400 flex items-center gap-1">
                      <Folder size={13} />
                      {currentChapter.title}
                    </span>
                    <span>•</span>
                  </>
                )}
                <span>
                  الدرس {currentIndex + 1} من {totalLessons}
                </span>
              </p>
            </div>

            {lesson.description && (
              <div className="flex items-start gap-3 rounded-xl bg-[#F5F7FB] dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 p-3.5 sm:p-4">
                <span className="w-8 h-8 rounded-lg bg-[#F28B19]/15 text-[#F28B19] flex items-center justify-center shrink-0 mt-0.5">
                  <Lightbulb size={17} />
                </span>
                <p
                  dir={textDirection(lesson.description)}
                  className={`text-sm text-foreground/85 leading-relaxed whitespace-pre-line flex-1 min-w-0 [overflow-wrap:anywhere] ${textDirection(lesson.description) === "rtl" ? "text-right" : "text-left"}`}
                >
                  {lesson.description}
                </p>
              </div>
            )}
          </div>

          {/* Lesson Quiz Card ("اختبار الدرس") — shown immediately under the lesson video */}
          {!activeSidebarQuiz && lessonQuizzes.length > 0 && (
            <section className="mb-6 space-y-4">
              {lessonQuizzes.map((q) => {
                const isOpen = openQuizId === q.id;
                const dailyUsed = attemptsToday(q.id);
                const dailyExhausted = quizGating.enabled && !isAdmin && dailyUsed >= 3 && !quizPassed(q.id, q.completion_passing_percentage);
                const isFs = quizFullscreenId === q.id;
                let iframeSrc: string | null = null;
                let iframeSrcDoc: string | null = null;

                if (q.source_type === "url" && q.external_url) {
                  iframeSrc = q.external_url;
                } else if (q.source_type === "file" && q.html_file_path) {
                  const { data } = supabase.storage.from("html-quizzes").getPublicUrl(q.html_file_path);
                  iframeSrc = data.publicUrl;
                } else if (q.source_type === "code" && q.html_content) {
                  iframeSrcDoc = enhanceQuizFeedback(q.html_content);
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
                            {quizGating.enabled && <> الانتقال للدرس التالي يتطلب اجتياز هذا الاختبار ({quizGating.passPercentage}%)، ولك 3 محاولات يوميًا — استخدمت {dailyUsed}/3 اليوم.</>}
                          </p>
                          {dailyExhausted && <p className="mt-1 text-xs font-bold text-red-600">استنفدت محاولاتك الثلاث اليوم، حاول غدًا. راجع شرح الإجابات في محاولاتك السابقة.</p>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant={isOpen ? "outline" : "hero"}
                          size="sm"
                          disabled={dailyExhausted}
                          onClick={() => setOpenQuizId(isOpen ? null : q.id)}
                        >
                          {dailyExhausted ? "انتهت محاولات اليوم (3/3)" : isOpen ? "إخفاء الاختبار" : "فتح الاختبار هنا"}
                        </Button>
                        <Link to="/quizzes/$quizId" params={{ quizId: q.id }}>
                          <Button type="button" variant="outline" size="sm" className="gap-1">
                            <ExternalLink className="h-3.5 w-3.5" />
                            صفحة منفصلة
                          </Button>
                        </Link>
                      </div>
                    </div>

                    {isOpen && !dailyExhausted && (iframeSrc || iframeSrcDoc) && (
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
                              key={quizRetryKey}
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
                              key={quizRetryKey}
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

                    {lastQuizResult?.quizId === q.id && (
                      <div className={`rounded-xl border p-4 text-sm font-bold ${lastQuizResult.percentage >= (quizGating.enabled ? quizGating.passPercentage : q.completion_passing_percentage) ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-red-300 bg-red-50 text-red-800"}`}>
                        نتيجتك: {lastQuizResult.score}/{lastQuizResult.total} ({lastQuizResult.percentage}%) — {lastQuizResult.percentage >= (quizGating.enabled ? quizGating.passPercentage : q.completion_passing_percentage) ? "أحسنت، اجتزت الاختبار ويمكنك الانتقال للدرس التالي ✅" : `لم تجتز بعد (النجاح من ${quizGating.enabled ? quizGating.passPercentage : q.completion_passing_percentage}%). راجع شرح الإجابات الصحيحة داخل الاختبار ثم أعد المحاولة.`}
                        {lastQuizResult.percentage < (quizGating.enabled ? quizGating.passPercentage : q.completion_passing_percentage) && !dailyExhausted && (
                          <Button type="button" size="sm" className="ms-3" onClick={() => { setQuizRetryKey((k) => k + 1); setOpenQuizId(q.id); }}>إعادة المحاولة</Button>
                        )}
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
          <Tabs value={activeTab} onValueChange={setActiveTab} dir="rtl" className="mb-4">
            <TabsList dir="rtl" className="grid w-full grid-cols-2 justify-start gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm h-auto dark:border-slate-800 dark:bg-slate-900 sm:flex sm:flex-wrap">
              <TabsTrigger
                value="content"
                className="data-[state=active]:bg-[#17275B] data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-[#F28B19] w-full min-w-0 justify-center rounded-xl gap-1.5 px-2 py-2 font-bold transition-all sm:w-auto sm:px-4"
              >
                <PlayCircle size={14} />
                محتوى الدرس
              </TabsTrigger>
              <TabsTrigger
                value="overview"
                className="data-[state=active]:bg-[#17275B] data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-[#F28B19] w-full min-w-0 justify-center rounded-xl gap-1.5 px-2 py-2 font-bold transition-all sm:w-auto sm:px-4"
              >
                <FileText size={14} />
                الملخص
              </TabsTrigger>
              <TabsTrigger
                value="resources"
                className="data-[state=active]:bg-[#17275B] data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-[#F28B19] w-full min-w-0 justify-center rounded-xl gap-1.5 px-2 py-2 font-bold transition-all sm:w-auto sm:px-4"
              >
                <Download size={14} />
                الملفات والمرفقات
                {resources.length > 0 && (
                  <span className="bg-[#F28B19]/20 text-[#F28B19] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {resources.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="discussion"
                className="data-[state=active]:bg-[#17275B] data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-[#F28B19] w-full min-w-0 justify-center rounded-xl gap-1.5 px-2 py-2 font-bold transition-all sm:w-auto sm:px-4"
              >
                <MessageCircle size={14} />
                الأسئلة والمناقشات
                {commentsCount > 0 && (
                  <span className="bg-[#F28B19]/20 text-[#F28B19] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {commentsCount}
                  </span>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Lesson Content Tab */}
            <TabsContent value="content" className="mt-4">
              <article className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 md:p-8 shadow-sm">
                {lesson.content ? (
                  <div
                    dir={textDirection(lesson.content)}
                    className={`prose prose-sm md:prose-base max-w-none ${textDirection(lesson.content) === "rtl" ? "text-right" : "text-left"}`}
                  >
                    <p className="whitespace-pre-line text-foreground/90 leading-loose [overflow-wrap:anywhere]">
                      {lesson.content}
                    </p>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    <BookOpen size={36} className="mx-auto text-slate-300 dark:text-slate-600 mb-2.5" />
                    <p>لا يوجد محتوى نصي إضافي مسجل لهذا الدرس.</p>
                  </div>
                )}
              </article>
            </TabsContent>

            {/* Summary Tab */}
            <TabsContent value="overview" className="mt-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-5 shadow-sm">
                {lesson.description ? (
                  <div>
                    <h3 className="text-sm font-extrabold text-[#17275B] dark:text-white mb-2 flex items-center gap-2">
                      <BookOpen size={16} className="text-[#2455B8]" />
                      ملخص الدرس
                    </h3>
                    <p
                      dir={textDirection(lesson.description)}
                      className={`text-foreground/80 leading-relaxed whitespace-pre-line [overflow-wrap:anywhere] ${textDirection(lesson.description) === "rtl" ? "text-right" : "text-left"}`}
                    >
                      {lesson.description}
                    </p>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm text-center py-4">
                    لا يوجد ملخص مسجل لهذا الدرس.
                  </p>
                )}

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-center p-3 rounded-xl bg-[#F5F7FB] dark:bg-slate-800/60">
                    <div className="text-2xl font-extrabold text-[#2455B8] tabular-nums">{currentIndex + 1}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">رقم الدرس</div>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-[#F5F7FB] dark:bg-slate-800/60">
                    <div className="text-2xl font-extrabold text-[#17275B] dark:text-white tabular-nums">
                      {lesson.duration_minutes || "—"}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">دقيقة</div>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-[#F5F7FB] dark:bg-slate-800/60">
                    <div className="text-2xl font-extrabold text-emerald-600 tabular-nums">{completedCount}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">مكتمل</div>
                  </div>
                  <div className="text-center p-3 rounded-xl bg-[#F5F7FB] dark:bg-slate-800/60">
                    <div className="text-2xl font-extrabold text-[#F28B19] tabular-nums">{progressPct}%</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">تقدمك</div>
                  </div>
                </div>
              </div>
            </TabsContent>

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

          {/* Bottom Navigation & Course Progress Bar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            {prev ? (
              <Link
                to="/courses/$courseId/lessons/$lessonId"
                params={{ courseId, lessonId: prev.id }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#2455B8]/40 hover:bg-[#F5F7FB] text-sm font-bold text-[#17275B] dark:text-slate-100 transition-all shrink-0"
              >
                <ChevronRight size={18} />
                <span>الدرس السابق</span>
              </Link>
            ) : (
              <div className="hidden sm:block sm:w-32" />
            )}

            <div className="w-full sm:max-w-xs flex-1 text-center space-y-1.5">
              <div className="flex items-center justify-center gap-2 text-xs">
                <span className="font-extrabold text-[#17275B] dark:text-white tabular-nums">{progressPct}%</span>
                <span className="text-muted-foreground font-medium">تقدمك في الكورس</span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#F28B19] to-amber-400 transition-all duration-500 rounded-full"
                  style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                />
              </div>
            </div>

            {next ? (
              <Link
                to="/courses/$courseId/lessons/$lessonId"
                params={{ courseId, lessonId: next.id }}
                onClick={(e) => { if (currentGateBlocked) { e.preventDefault(); blockNext(); } }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#17275B] hover:bg-[#2455B8] text-white text-sm font-bold shadow-sm transition-all shrink-0"
              >
                <span>الدرس التالي</span>
                <ChevronLeft size={18} />
              </Link>
            ) : (
              <Link
                to="/courses/$courseId"
                params={{ courseId }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-all shrink-0"
              >
                <span>إنهاء الكورس</span>
                <Trophy size={17} />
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
              onClick={(e) => { if (currentGateBlocked) { e.preventDefault(); blockNext(); } }}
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
        className={`fixed top-16 sm:top-[4.5rem] bottom-0 end-0 w-[85vw] max-w-80 lg:w-80 xl:w-[340px] bg-[#F5F7FB] dark:bg-slate-900 border-s border-slate-200/80 dark:border-slate-800 z-40 transition-transform duration-300 lg:sticky lg:top-[4.5rem] lg:bottom-auto lg:h-[calc(100vh-4.5rem)] lg:shrink-0 lg:self-start lg:z-10 ${
          sidebarOpen
            ? "translate-x-0 visible pointer-events-auto"
            : "max-lg:rtl:-translate-x-full max-lg:ltr:translate-x-full max-lg:invisible max-lg:pointer-events-none lg:translate-x-0 lg:visible lg:pointer-events-auto"
        } ${sidebarCollapsed ? "lg:hidden" : ""}`}
      >
        <button
          className="lg:hidden absolute top-2 start-2 p-2 rounded-lg hover:bg-muted z-20"
          onClick={() => setSidebarOpen(false)}
          aria-label="إغلاق"
        >
          <X size={18} />
        </button>
        <LessonSidebar
          courseId={courseId}
          courseTitle={courseTitle}
          courseImageUrl={courseImageUrl}
          currentLessonId={lessonId}
          chapters={sidebarStructure.built}
          uncategorized={sidebarStructure.uncat}
          progressPct={progressPct}
          completedCount={completedCount}
          totalCount={totalLessons}
          canAccess={isEnrolled || isAdmin}
          quizzes={sidebarQuizzes as SidebarQuizItem[]}
          quizResources={quizResources}
          completedQuizIds={completedQuizIds}
          quizStatusMap={quizStatusMap}
          activeQuizId={activeSidebarQuizId}
          onCollapseDesktop={() => setSidebarCollapsed(true)}
          onSelectQuiz={(q) => {
            setActiveSidebarQuizId(q.id);
            setSidebarOpen(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onSelectLesson={(targetId) => {
            const curIdx = allLessons.findIndex((l) => l.id === lessonId);
            const tgtIdx = allLessons.findIndex((l) => l.id === targetId);
            if (currentGateBlocked && tgtIdx > curIdx) { blockNext(); return false; }
            setActiveSidebarQuizId(null);
            setSidebarOpen(false);
            return true;
          }}
        />
      </aside>
    </div>
  );
}
