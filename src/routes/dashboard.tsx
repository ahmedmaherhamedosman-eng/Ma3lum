import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  BookOpen,
  Award,
  PlayCircle,
  TrendingUp,
  Calendar,
  Clock,
  Target,
  Flame,
  GraduationCap,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  Star,
  Trophy,
  Coins,
  Gamepad2,
  FileCheck2,
  User as UserIcon,
  XCircle,
  MessageCircle,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { useTranslation } from "@/lib/i18n";
import { TeacherStudentChat } from "@/components/chat/TeacherStudentChat";
import { useAdmin } from "@/hooks/useAdmin";
import { useInstructor } from "@/hooks/useInstructor";
import { Presentation, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "لوحة تحكم الطالب — معلوم" },
      { name: "description", content: "نظرة شاملة على رحلتك التعليمية: كورساتك، شهاداتك، وتقدمك" },
    ],
  }),
  beforeLoad: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw redirect({ to: "/login" });
  },
  component: DashboardPage,
});

interface CourseInfo {
  id: string;
  title: string;
  image_url: string | null;
  instructor: string;
  lessons_count: number;
}
interface EnrollmentRow {
  id: string;
  course_id: string;
  progress_percentage: number;
  completed: boolean;
  last_lesson_id: string | null;
  enrolled_at: string;
  course: CourseInfo | null;
}
interface Suggestion {
  id: string;
  title: string;
  image_url: string | null;
  instructor: string;
  price: number;
  is_free: boolean;
  rating_avg: number;
}
interface UpcomingSession {
  id: string;
  title: string;
  scheduled_at: string;
  instructor_name: string | null;
  image_url: string | null;
}

interface PrivateBooking {
  id: string;
  subject: string;
  lesson_date: string | null;
  lesson_time: string | null;
  booking_status: string;
  payment_status: string;
  meeting_link: string | null;
}

interface LinkedTeacher {
  id: string;
  subject: string | null;
  status: string;
  teacher: {
    id: string;
    full_name: string;
    specialization: string;
    teaching_subject: string;
    profile_image_url: string | null;
  } | null;
}

interface ScheduledTeacherSession {
  id: string;
  title: string;
  session_date: string;
  session_time: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_url: string;
  meeting_platform: string;
  teacher: {
    full_name: string;
  } | null;
}

interface EnrollmentRaw {
  id: string;
  course_id: string;
  progress_percentage: number;
  completed: boolean;
  last_lesson_id: string | null;
  enrolled_at: string;
}

interface LessonProgressRow {
  watched_seconds: number | null;
  last_watched_at: string | null;
}

interface LiveSessionRow {
  id: string;
  title: string;
  scheduled_at: string;
  instructor_name: string | null;
  image_url: string | null;
}

interface BookingRow {
  live_sessions: LiveSessionRow | null;
}

interface GameProgress {
  xp: number;
  current_level: number;
  coins: number;
  stars: number;
  trophies: number;
}

interface RecentQuizAttempt {
  id: string;
  score: number;
  total_questions: number;
  passed: boolean;
  created_at: string;
  quizzes: { title: string } | null;
}

const bookingStatusMap: Record<string, { label: string; cls: string }> = {
  confirmed: { label: "مؤكدة", cls: "bg-emerald-500/10 text-emerald-600" },
  pending: { label: "قيد التأكيد", cls: "bg-amber-500/10 text-amber-600" },
  completed: { label: "مكتملة", cls: "bg-primary/10 text-primary" },
  cancelled: { label: "ملغاة", cls: "bg-destructive/10 text-destructive" },
};

function DashboardPage() {
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();
  const { isInstructor } = useInstructor();
  const { t, lang } = useTranslation();
  const locale = lang === "ar" ? "ar-EG" : lang === "fr" ? "fr-FR" : "en-US";
  const [loading, setLoading] = useState(true);
  const [, setUser] = useState<User | null>(null);
  const [profileName, setProfileName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [educationLevel, setEducationLevel] = useState<string | null>(null);
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([]);
  const [firstLessonByCourse, setFirstLessonByCourse] = useState<Record<string, string>>({});
  const [certificatesCount, setCertificatesCount] = useState(0);
  const [totalWatchedSeconds, setTotalWatchedSeconds] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [gameProgress, setGameProgress] = useState<GameProgress | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingSession[]>([]);
  const [privateBookings, setPrivateBookings] = useState<PrivateBooking[]>([]);
  const [linkedTeachers, setLinkedTeachers] = useState<LinkedTeacher[]>([]);
  const [scheduledSessions, setScheduledSessions] = useState<ScheduledTeacherSession[]>([]);
  const [recentQuizzes, setRecentQuizzes] = useState<RecentQuizAttempt[]>([]);
  const [activeChatTeacher, setActiveChatTeacher] = useState<LinkedTeacher | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate({ to: "/login" });
        return;
      }
      setUser(session.user);
      const uid = session.user.id;

      const [
        { data: profile },
        { data: rows },
        { count: certCount },
        { data: progress },
        { data: bookings },
        { data: privateBookingsRes },
        { data: gameStats },
        { data: linkedTeachersRes },
        { data: scheduledSessionsRes },
        { data: recentQuizRes },
      ] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url, education_level").eq("user_id", uid).maybeSingle(),
        supabase
          .from("enrollments")
          .select("id, course_id, progress_percentage, completed, last_lesson_id, enrolled_at")
          .eq("user_id", uid)
          .order("enrolled_at", { ascending: false }),
        supabase.from("certificates").select("*", { count: "exact", head: true }).eq("user_id", uid),
        supabase.from("lesson_progress").select("watched_seconds, last_watched_at").eq("user_id", uid),
        supabase
          .from("live_session_bookings")
          .select("session_id, status, live_sessions(id, title, scheduled_at, instructor_name, image_url)")
          .eq("user_id", uid)
          .eq("status", "confirmed"),
        supabase
          .from("private_lesson_bookings")
          .select("id, subject, lesson_date, lesson_time, booking_status, payment_status, meeting_link")
          .eq("user_id", uid)
          .order("created_at", { ascending: false })
          .limit(6),
        supabase
          .from("user_game_progress")
          .select("xp, current_level, coins, stars, trophies")
          .eq("user_id", uid)
          .maybeSingle(),
        supabase
          .from("teacher_students")
          .select("id, subject, status, teacher:teacher_applications(id, full_name, specialization, teaching_subject, profile_image_url)")
          .eq("student_user_id", uid)
          .eq("status", "active"),
        supabase
          .from("student_scheduled_sessions")
          .select("id, title, session_date, session_time, scheduled_at, duration_minutes, meeting_url, meeting_platform, teacher:teacher_applications(full_name)")
          .eq("student_user_id", uid)
          .eq("status", "scheduled")
          .gte("scheduled_at", new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
          .order("scheduled_at", { ascending: true })
          .limit(10),
        supabase
          .from("quiz_attempts")
          .select("id, score, total_questions, passed, created_at, quizzes(title)")
          .eq("user_id", uid)
          .order("created_at", { ascending: false })
          .limit(3),
      ]);

      setProfileName(profile?.full_name || session.user.email?.split("@")[0] || "طالب");
      setAvatarUrl(profile?.avatar_url || null);
      setEducationLevel(profile?.education_level || null);
      setCertificatesCount(certCount || 0);
      if (gameStats) setGameProgress(gameStats as GameProgress);
      if (linkedTeachersRes) setLinkedTeachers(linkedTeachersRes as unknown as LinkedTeacher[]);
      if (scheduledSessionsRes) setScheduledSessions(scheduledSessionsRes as unknown as ScheduledTeacherSession[]);
      if (recentQuizRes) setRecentQuizzes(recentQuizRes as unknown as RecentQuizAttempt[]);

      const enrollmentRows = (rows || []) as EnrollmentRaw[];
      const courseIds = enrollmentRows.map((r) => r.course_id);
      const courseMap: Record<string, CourseInfo> = {};
      const firstLessonMap: Record<string, string> = {};

      if (courseIds.length > 0) {
        const [coursesRes, lessonsRes] = await Promise.all([
          supabase.from("courses").select("id, title, image_url, instructor, lessons_count").in("id", courseIds),
          supabase
            .from("lessons")
            .select("id, course_id, sort_order")
            .in("course_id", courseIds)
            .eq("is_published", true)
            .order("sort_order"),
        ]);
        ((coursesRes.data as CourseInfo[] | null) || []).forEach((c) => {
          courseMap[c.id] = c;
        });
        ((lessonsRes.data as Array<{ id: string; course_id: string }> | null) || []).forEach((l) => {
          if (!firstLessonMap[l.course_id]) firstLessonMap[l.course_id] = l.id;
        });
      }

      setEnrollments(enrollmentRows.map((r) => ({ ...r, course: courseMap[r.course_id] || null })));
      setFirstLessonByCourse(firstLessonMap);

      const totalSec = ((progress as LessonProgressRow[] | null) || []).reduce(
        (s: number, p) => s + (p.watched_seconds || 0),
        0,
      );
      setTotalWatchedSeconds(totalSec);

      const days = new Set<string>();
      ((progress as LessonProgressRow[] | null) || []).forEach((p) => {
        if (p.last_watched_at) days.add(new Date(p.last_watched_at).toDateString());
      });
      let streak = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = 0; i < 60; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        if (days.has(d.toDateString())) streak++;
        else if (i > 0) break;
      }
      setStreakDays(streak);

      const upcomingSessions: UpcomingSession[] = ((bookings as BookingRow[] | null) || [])
        .map((b) => b.live_sessions)
        .filter((s): s is LiveSessionRow => !!s && new Date(s.scheduled_at) > new Date())
        .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
        .slice(0, 3);
      setUpcoming(upcomingSessions);
      setPrivateBookings((privateBookingsRes as PrivateBooking[] | null) || []);

      const enrolledSet = new Set(courseIds);
      const { data: allCourses } = await supabase
        .from("courses")
        .select("id, title, image_url, instructor, price, is_free, rating_avg")
        .eq("is_published", true)
        .order("students_count", { ascending: false })
        .limit(8);
      setSuggestions(((allCourses as Suggestion[] | null) || []).filter((c) => !enrolledSet.has(c.id)).slice(0, 4));

      setLoading(false);
    })();
  }, [navigate]);

  const handleCancelPrivateBooking = async (bookingId: string) => {
    if (!confirm("هل أنت متأكد من رغبتك في إلغاء هذه الحصة؟")) return;
    setCancellingId(bookingId);
    const { error } = await supabase
      .from("private_lesson_bookings")
      .update({ booking_status: "cancelled" })
      .eq("id", bookingId);
    setCancellingId(null);

    if (error) {
      toast.error("تعذر إلغاء الحصة", { description: error.message });
      return;
    }

    toast.success("تم إلغاء الحصة بنجاح");
    setPrivateBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, booking_status: "cancelled" } : b)),
    );
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] py-8">
        <div className="mx-auto max-w-6xl px-4 space-y-6">
          <Skeleton className="h-36 rounded-2xl" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  const inProgress = enrollments.filter((e) => !e.completed && e.progress_percentage > 0);
  const notStarted = enrollments.filter((e) => e.progress_percentage === 0);
  const completed = enrollments.filter((e) => e.completed);
  const continueLearning = inProgress.slice(0, 3);
  const resumeTarget = inProgress[0] || notStarted[0];
  const resumeLessonId = resumeTarget
    ? resumeTarget.last_lesson_id || firstLessonByCourse[resumeTarget.course_id]
    : undefined;
  const hours = Math.floor(totalWatchedSeconds / 3600);
  const mins = Math.floor((totalWatchedSeconds % 3600) / 60);
  const overallProgress =
    enrollments.length > 0
      ? Math.round(enrollments.reduce((s, e) => s + (e.progress_percentage || 0), 0) / enrollments.length)
      : 0;

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return t("dashboard.greetingMorning");
    return t("dashboard.greetingEvening");
  })();

  return (
    <div className="min-h-[80vh] bg-muted/20 pb-12">
      {/* Hero greeting */}
      <div className="relative overflow-hidden gradient-hero">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 50%, white 1.5px, transparent 1.5px), radial-gradient(circle at 80% 30%, white 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }}
        />
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 relative">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <Link to="/profile" className="shrink-0 group" title="ملفي الشخصي">
                <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl border-2 border-white/30 bg-white/15 overflow-hidden shadow-lg flex items-center justify-center transition-transform group-hover:scale-105">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={profileName} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-2xl sm:text-3xl font-extrabold text-white">
                      {profileName[0] || "م"}
                    </span>
                  )}
                </div>
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <p className="text-primary-foreground/80 text-sm">{greeting}،</p>
                  {isAdmin ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                      <ShieldCheck className="h-3 w-3 text-white" />
                      مدير المنصة • Admin
                    </span>
                  ) : isInstructor ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                      <GraduationCap className="h-3 w-3 text-white" />
                      معلم معتمد
                    </span>
                  ) : (
                    <>
                      {educationLevel && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
                          <GraduationCap className="h-3 w-3 text-white" />
                          {educationLevel}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-sm px-2.5 py-0.5 text-[11px] font-bold text-white border border-white/20">
                        <Trophy className="h-3 w-3 text-amber-300" />
                        {completed.length >= 3 || (gameProgress?.xp ?? 0) >= 300
                          ? "طالب متميز"
                          : enrollments.length > 0 || (gameProgress?.xp ?? 0) > 0
                          ? "طالب نشط"
                          : "متعلم طموح"}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="text-2xl sm:text-4xl font-extrabold text-primary-foreground">
                  {profileName}
                </h1>
                <p className="text-primary-foreground/90 mt-1 text-sm sm:text-base">
                  {isAdmin
                    ? "مرحباً بك في حسابك — يمكنك إدارة المنصة بالكامل من لوحة الإدارة."
                    : isInstructor
                    ? "مرحباً بك في حسابك — يمكنك إدارة طلابك وحصصك من لوحة المعلم."
                    : enrollments.length > 0
                    ? `متوسط تقدمك في الكورسات ${overallProgress}% — واصل التقدم!`
                    : "جاهز لبدء رحلة التعلم اليوم؟"}
                </p>
                {!isAdmin && !isInstructor && enrollments.length > 0 && (
                  <div className="mt-3 max-w-sm">
                    <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-500"
                        style={{ width: `${overallProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="secondary" size="sm" className="gap-1.5 rounded-xl font-bold shadow-md">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    لوحة الإدارة
                  </Button>
                </Link>
              )}
              {isInstructor && !isAdmin && (
                <Link to="/instructor/students">
                  <Button variant="secondary" size="sm" className="gap-1.5 rounded-xl font-bold shadow-md">
                    <Presentation className="h-4 w-4 text-primary" />
                    لوحة المعلم
                  </Button>
                </Link>
              )}
              {streakDays > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-2xl px-4 py-2.5 flex items-center gap-2.5 shadow-md">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 flex items-center justify-center shrink-0">
                    <Flame className="text-amber-500 h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-xl font-extrabold text-slate-900 dark:text-white leading-none">
                      {streakDays}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">{t("dashboard.streakDays")}</div>
                  </div>
                </div>
              )}

              {resumeTarget && resumeLessonId && (
                <Link
                  to="/courses/$courseId/lessons/$lessonId"
                  params={{ courseId: resumeTarget.course_id, lessonId: resumeLessonId }}
                >
                  <Button variant="warm" size="lg" className="gap-2 rounded-xl shadow-lg">
                    <PlayCircle className="h-5 w-5" />
                    <span>{t("dashboard.resumeLearning")}</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 -mt-6 relative z-10">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-8">
          <Link to="/my-courses" className="block">
            <StatCard
              icon={<BookOpen size={22} />}
              value={enrollments.length}
              label={t("dashboard.myCourses")}
              iconBg="bg-blue-500 text-white"
            />
          </Link>
          <Link to="/my-courses" className="block">
            <StatCard
              icon={<CheckCircle2 size={22} />}
              value={completed.length}
              label={t("dashboard.completedCourses")}
              iconBg="bg-emerald-500 text-white"
            />
          </Link>
          <Link to="/certificates" className="block">
            <StatCard
              icon={<Award size={22} />}
              value={certificatesCount}
              label={t("dashboard.certificates")}
              iconBg="bg-amber-500 text-white"
            />
          </Link>
          <StatCard
            icon={<Clock size={22} />}
            value={hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}
            label={t("dashboard.learningTime")}
            iconBg="bg-violet-500 text-white"
          />
        </div>

        {/* Scheduled Teacher Sessions (Horizontal) */}
        {scheduledSessions.length > 0 && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 mb-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Calendar className="h-5 w-5" />
                </span>
                {t("dashboard.scheduledSessions")}
              </h2>
              <span className="rounded-full bg-indigo-100 dark:bg-indigo-950 px-3 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300 shrink-0">
                {scheduledSessions.length} حصة
              </span>
            </div>
            <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x">
              {scheduledSessions.map((s) => (
                <div
                  key={s.id}
                  className="min-w-[265px] sm:min-w-[290px] max-w-[310px] shrink-0 snap-start rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{s.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        مع أ. {s.teacher?.full_name || "المعلم"}
                      </p>
                    </div>
                    <span className="rounded-md bg-indigo-100 dark:bg-indigo-950 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 uppercase shrink-0">
                      {s.meeting_platform}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <span className="truncate">
                      {new Date(s.scheduled_at).toLocaleDateString("ar-EG", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      • {s.session_time}
                    </span>
                    <a href={s.meeting_url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                      <Button variant="hero" size="sm" className="h-7 text-xs px-3">
                        دخول الحصة
                      </Button>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Linked Teachers (Prominent Full-Width Section) */}
        {linkedTeachers.length > 0 && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-teal-200 dark:border-teal-800 shadow-sm p-5 sm:p-6 mb-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <GraduationCap className="h-5 w-5" />
                </span>
                {t("dashboard.linkedTeachers")}
              </h2>
              <span className="rounded-full bg-teal-100 dark:bg-teal-950 px-3 py-1 text-xs font-bold text-teal-700 dark:text-teal-300 shrink-0">
                {linkedTeachers.length} معلم
              </span>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {linkedTeachers.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3.5 hover:border-teal-300 dark:hover:border-teal-700 transition-colors"
                >
                  {item.teacher?.profile_image_url ? (
                    <img
                      src={item.teacher.profile_image_url}
                      alt={item.teacher.full_name}
                      className="h-12 w-12 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-base shrink-0">
                      {item.teacher?.full_name?.[0] || "م"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {item.teacher?.full_name || "معلم"}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.subject || item.teacher?.teaching_subject || item.teacher?.specialization || "متابعة تعليمية"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="hero"
                    size="sm"
                    onClick={() => setActiveChatTeacher(item)}
                    className="shrink-0 gap-1.5 text-xs h-8 px-3"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    محادثة
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Continue learning */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <PlayCircle size={20} />
                  </span>
                  {t("dashboard.continueLearning")}
                </h2>
                {inProgress.length > 0 && (
                  <Link
                    to="/my-courses"
                    className="text-sm text-primary font-semibold hover:underline flex items-center gap-1"
                  >
                    عرض الكل <ArrowLeft size={14} />
                  </Link>
                )}
              </div>
              {continueLearning.length === 0 ? (
                <EmptyBox
                  icon={<Sparkles size={28} className="text-primary" />}
                  title="ابدأ رحلتك التعليمية"
                  subtitle="لم تبدأ أي كورس بعد. اكتشف كورساتنا المميزة!"
                  ctaLabel="تصفح الكورسات"
                  ctaTo="/courses"
                />
              ) : (
                <div className="space-y-3">
                  {continueLearning.map((e) => (
                    <ContinueCard
                      key={e.id}
                      enrollment={e}
                      lessonId={e.last_lesson_id || firstLessonByCourse[e.course_id]}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Not started */}
            {notStarted.length > 0 && (
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5 mb-4">
                  <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Target size={20} />
                  </span>
                  {t("dashboard.startNewCourses")}
                </h2>
                <div className="space-y-3">
                  {notStarted.slice(0, 2).map((e) => (
                    <ContinueCard
                      key={e.id}
                      enrollment={e}
                      lessonId={firstLessonByCourse[e.course_id]}
                      isNew
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Private bookings */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <GraduationCap size={20} />
                  </span>
                  {t("dashboard.privateBookings")}
                </h2>
                <Link
                  to="/private-lessons"
                  className="text-sm text-primary font-semibold hover:underline flex items-center gap-1"
                >
                  حجز حصة جديدة <ArrowLeft size={14} />
                </Link>
              </div>

              {privateBookings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                  لا توجد حجوزات خاصة بعد. ابدأ الآن باختيار الباقة المناسبة.
                </div>
              ) : (
                <div className="space-y-3">
                  {privateBookings.map((booking) => {
                    const statusInfo = bookingStatusMap[booking.booking_status] || {
                      label: booking.booking_status,
                      cls: "bg-muted text-muted-foreground",
                    };
                    const canCancel =
                      booking.booking_status !== "cancelled" && booking.booking_status !== "completed";

                    return (
                      <div key={booking.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-foreground">{booking.subject}</p>
                          <span className={`text-xs font-semibold rounded-full px-2.5 py-1 ${statusInfo.cls}`}>
                            {statusInfo.label}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {booking.lesson_date || "لم يحدد الموعد بعد"} {booking.lesson_time || ""}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-3">
                          {booking.meeting_link ? (
                            <a href={booking.meeting_link} target="_blank" rel="noreferrer">
                              <Button size="sm" variant="hero" className="gap-1.5">
                                <PlayCircle className="h-4 w-4" />
                                الانضمام للحصة
                              </Button>
                            </a>
                          ) : (
                            <Button size="sm" variant="outline" disabled>
                              رابط الحصة سيظهر قريباً
                            </Button>
                          )}
                          {canCancel && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1"
                              disabled={cancellingId === booking.id}
                              onClick={() => handleCancelPrivateBooking(booking.id)}
                            >
                              <XCircle className="h-4 w-4" />
                              {cancellingId === booking.id ? "جاري الإلغاء..." : "إلغاء الحصة"}
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Suggestions */}
            {suggestions.length > 0 && (
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <TrendingUp size={20} />
                    </span>
                    {t("dashboard.recommended")}
                  </h2>
                  <Link
                    to="/courses"
                    className="text-sm text-primary font-semibold hover:underline flex items-center gap-1"
                  >
                    عرض الكل <ArrowLeft size={14} />
                  </Link>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {suggestions.map((c) => (
                    <Link
                      key={c.id}
                      to="/courses/$courseId"
                      params={{ courseId: c.id }}
                      className="flex gap-3 p-3 rounded-xl border border-border hover:border-primary hover:bg-muted/30 transition-all group"
                    >
                      <div className="w-20 h-20 rounded-lg bg-muted overflow-hidden shrink-0">
                        {c.image_url ? (
                          <img
                            src={c.image_url}
                            alt={c.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full gradient-hero" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-foreground text-sm line-clamp-2 group-hover:text-primary transition-colors">
                          {c.title}
                        </h4>
                        <p className="text-xs text-muted-foreground mt-1 truncate">{c.instructor}</p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-warm">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {Number(c.rating_avg).toFixed(1)}
                          </span>
                          <span className="text-sm font-extrabold text-primary">
                            {c.is_free || c.price === 0 ? "مجاني" : `$${c.price}`}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Game & XP Progress */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Trophy className="h-4 w-4" />
                  </span>
                  {t("dashboard.challengeLevel")}
                </h3>
                <span className="rounded-full bg-indigo-100 dark:bg-indigo-950 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  المستوى {gameProgress?.current_level ?? 1}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center my-3">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5">
                  <Sparkles className="h-4 w-4 text-indigo-500 mx-auto mb-1" />
                  <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                    {gameProgress?.xp ?? 0}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">نقطة XP</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5">
                  <Star className="h-4 w-4 text-amber-500 mx-auto mb-1" />
                  <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                    {gameProgress?.stars ?? 0}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">نجوم</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5">
                  <Coins className="h-4 w-4 text-emerald-500 mx-auto mb-1" />
                  <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                    {gameProgress?.coins ?? 0}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">عملات</p>
                </div>
              </div>
              <Link to="/play">
                <Button variant="outline" size="sm" className="w-full gap-1.5 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Gamepad2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  {t("dashboard.playAndEarn")}
                </Button>
              </Link>
            </section>

            {/* Upcoming live */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2.5 mb-4">
                <span className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Calendar size={16} />
                </span>
                {t("dashboard.upcomingLive")}
              </h3>
              {upcoming.length === 0 ? (
                <div className="text-center py-6 text-sm text-muted-foreground">
                  <Calendar className="mx-auto mb-2 text-muted-foreground/50" size={32} />
                  <p>لا توجد حصص قادمة</p>
                  <Link
                    to="/live-classes"
                    className="text-primary font-semibold hover:underline text-xs block mt-2"
                  >
                    تصفح الحصص المباشرة
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcoming.map((s) => (
                    <div key={s.id} className="flex gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
                      <div className="w-12 h-12 rounded-lg gradient-hero shrink-0 flex items-center justify-center text-primary-foreground">
                        <PlayCircle size={20} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-sm text-foreground line-clamp-1">{s.title}</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(s.scheduled_at).toLocaleString("ar-EG", {
                            weekday: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {activeChatTeacher && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
                onClick={() => setActiveChatTeacher(null)}
              >
                <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
                  <TeacherStudentChat
                    linkId={activeChatTeacher.id}
                    title={`محادثة مع ${activeChatTeacher.teacher?.full_name || "المعلم"}`}
                    subtitle={
                      activeChatTeacher.subject ||
                      activeChatTeacher.teacher?.teaching_subject ||
                      activeChatTeacher.teacher?.specialization ||
                      undefined
                    }
                    viewerRole="student"
                    onClose={() => setActiveChatTeacher(null)}
                  />
                </div>
              </div>
            )}

            {/* Quick actions */}
            <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Sparkles size={16} />
                </span>
                {t("dashboard.quickActions")}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <QuickAction to="/courses" icon={<Sparkles size={18} />} iconBg="bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400" label="تصفح الكورسات" />
                <QuickAction to="/my-courses" icon={<BookOpen size={18} />} iconBg="bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400" label={t("nav.myCourses")} />
                <QuickAction to="/profile" icon={<UserIcon size={18} />} iconBg="bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400" label={t("nav.profile")} />
                <QuickAction to="/certificates" icon={<Award size={18} />} iconBg="bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400" label={t("nav.certificates")} />
                <QuickAction to="/my-results" icon={<FileCheck2 size={18} />} iconBg="bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400" label={t("nav.myResults")} />
                <QuickAction to="/quizzes" icon={<FileCheck2 size={18} />} iconBg="bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400" label={t("nav.quizzes")} />
                <QuickAction to="/play" icon={<Gamepad2 size={18} />} iconBg="bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400" label={t("dashboard.games")} />
                <QuickAction to="/private-lessons" icon={<Target size={18} />} iconBg="bg-teal-100 text-teal-600 dark:bg-teal-950 dark:text-teal-400" label={t("dashboard.privateSession")} />
              </div>
            </section>

            {/* Recent Quiz Results */}
            {recentQuizzes.length > 0 && (
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <FileCheck2 size={16} />
                    </span>
                    أحدث نتائج الاختبارات
                  </h3>
                  <Link to="/my-results" className="text-xs font-semibold text-primary hover:underline">
                    الكل
                  </Link>
                </div>
                <div className="space-y-2">
                  {recentQuizzes.map((q) => {
                    const pct = q.total_questions > 0 ? Math.round((q.score / q.total_questions) * 100) : 0;
                    return (
                      <div key={q.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{q.quizzes?.title || "اختبار"}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {q.score} / {q.total_questions}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            q.passed
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Achievement */}
            {certificatesCount > 0 && (
              <section className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-800 shadow-sm p-5 text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                  <Award size={30} />
                </div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-1">{t("dashboard.achievements")}</h3>
                <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mb-1">{certificatesCount}</p>
                <p className="text-xs text-muted-foreground mb-3">شهادة معتمدة</p>
                <Link to="/certificates">
                  <Button variant="outline" size="sm" className="w-full">
                    عرض شهاداتي
                  </Button>
                </Link>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  value,
  label,
  iconBg,
}: {
  icon: React.ReactNode;
  value: number | string;
  label: string;
  iconBg: string;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex items-center gap-3.5">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${iconBg}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums leading-tight">
          {value}
        </div>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">{label}</div>
      </div>
    </div>
  );
}

function ContinueCard({
  enrollment,
  lessonId,
  isNew = false,
}: {
  enrollment: EnrollmentRow;
  lessonId: string | undefined;
  isNew?: boolean;
}) {
  const c = enrollment.course;
  if (!c) return null;
  return (
    <div className="flex flex-col sm:flex-row gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-sm transition-all bg-slate-50 dark:bg-slate-800">
      <Link
        to="/courses/$courseId"
        params={{ courseId: c.id }}
        className="w-full sm:w-32 h-24 sm:h-20 rounded-lg bg-muted overflow-hidden shrink-0 group/img"
      >
        {c.image_url ? (
          <img
            src={c.image_url}
            alt={c.title}
            className="w-full h-full object-cover group-hover/img:scale-105 transition-transform"
          />
        ) : (
          <div className="w-full h-full gradient-hero" />
        )}
      </Link>
      <div className="flex-1 min-w-0 flex flex-col">
        <Link to="/courses/$courseId" params={{ courseId: c.id }}>
          <h4 className="font-semibold text-foreground text-sm line-clamp-2 hover:text-primary transition-colors">
            {c.title}
          </h4>
        </Link>
        <p className="text-xs text-muted-foreground mt-0.5 mb-2">{c.instructor}</p>
        <div className="flex items-center gap-2 mt-auto">
          <Progress value={enrollment.progress_percentage} className="h-1.5 flex-1" />
          <span className="text-xs font-bold text-muted-foreground tabular-nums shrink-0">
            {enrollment.progress_percentage}%
          </span>
        </div>
      </div>
      {lessonId && (
        <Link
          to="/courses/$courseId/lessons/$lessonId"
          params={{ courseId: c.id, lessonId }}
          className="self-stretch sm:self-center"
        >
          <Button variant={isNew ? "warm" : "hero"} size="sm" className="w-full sm:w-auto whitespace-nowrap">
            {isNew ? "ابدأ الآن" : "متابعة"}
          </Button>
        </Link>
      )}
    </div>
  );
}

function QuickAction({
  to,
  icon,
  iconBg,
  label,
}: {
  to: string;
  icon: React.ReactNode;
  iconBg: string;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-all"
    >
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg}`}>{icon}</span>
      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 text-center">{label}</span>
    </Link>
  );
}

function EmptyBox({
  icon,
  title,
  subtitle,
  ctaLabel,
  ctaTo,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTo: string;
}) {
  return (
    <div className="text-center py-8 px-4">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="font-bold text-foreground mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground mb-4">{subtitle}</p>
      <Link to={ctaTo}>
        <Button variant="hero" size="sm">
          {ctaLabel}
        </Button>
      </Link>
    </div>
  );
}
