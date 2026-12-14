import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CreditCard,
  Crown,
  FileCheck2,
  Link2,
  MessageSquareMore,
  RefreshCw,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAdmin } from "@/hooks/useAdmin";
import { formatPrice } from "@/lib/currency";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [{ title: "لوحة التحكم — معلوم" }],
  }),
  component: AdminDashboard,
});

interface Stats {
  students: number;
  admins: number;
  courses: number;
  lessons: number;
  posts: number;
  certificates: number;
  revenue: number;
  revenueThisMonth: number;
  activeThisWeek: number;
  enrollments: number;
  avgCompletion: number;
  pendingTeachers: number;
  pendingLessonRequests: number;
  activeTeacherLinks: number;
}

interface TopCourse {
  id: string;
  title: string;
  count: number;
}

interface TopRated {
  id: string;
  title: string;
  rating_avg: number;
  rating_count: number;
}

interface DailyPoint {
  date: string;
  count: number;
}

interface WeekProgressRow {
  user_id: string;
}

interface EnrollmentRow {
  progress_percentage: number | null;
  course_id: string | null;
}

interface CoursePaymentRow {
  course_id: string | null;
}

interface CourseTitleRow {
  id: string;
  title: string;
}

interface RecentEnrollmentRow {
  enrolled_at: string;
}

interface RecentUserRow {
  user_id: string;
  full_name: string;
  created_at: string;
  education_level: string | null;
}

interface RecentPaymentRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  stripe_session_id?: string | null;
}

function AdminDashboard() {
  const { userId } = useAdmin();
  const [adminName, setAdminName] = useState<string>("");
  const [stats, setStats] = useState<Stats>({
    students: 0,
    admins: 0,
    courses: 0,
    lessons: 0,
    posts: 0,
    certificates: 0,
    revenue: 0,
    revenueThisMonth: 0,
    activeThisWeek: 0,
    enrollments: 0,
    avgCompletion: 0,
    pendingTeachers: 0,
    pendingLessonRequests: 0,
    activeTeacherLinks: 0,
  });
  const [topSelling, setTopSelling] = useState<TopCourse[]>([]);
  const [topRated, setTopRated] = useState<TopRated[]>([]);
  const [chart, setChart] = useState<DailyPoint[]>([]);
  const [recentUsers, setRecentUsers] = useState<RecentUserRow[]>([]);
  const [recentPayments, setRecentPayments] = useState<RecentPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.full_name) setAdminName(data.full_name);
      });
  }, [userId]);

  const load = useCallback(async () => {
    setLoading(true);
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Profiles contains every account, including admins. Exclude admin user IDs
    // so the student KPI does not count the current administrator as a student.
    const { data: adminRoles, error: adminRolesError } = await supabase.from("user_roles").select("user_id").eq("role", "admin");
    const adminIds = (adminRoles || []).map((row) => row.user_id);
    const studentsQuery = supabase.from("profiles").select("*", { count: "exact", head: true });
    if (adminIds.length > 0) {
      studentsQuery.not("user_id", "in", `(${adminIds.join(",")})`);
    }

    const statsResults = await Promise.all([
      studentsQuery,
      supabase.from("courses").select("*", { count: "exact", head: true }),
      supabase.from("lessons").select("id", { count: "exact", head: true }).eq("is_published", true),
      supabase.from("posts").select("*", { count: "exact", head: true }),
      supabase.from("certificates").select("*", { count: "exact", head: true }),
      supabase.from("payments").select("amount, stripe_session_id").eq("status", "completed"),
      supabase.from("payments").select("amount, stripe_session_id").eq("status", "completed").gte("created_at", monthStart),
      supabase.from("lesson_progress").select("user_id").gte("last_watched_at", weekAgo),
      supabase.from("enrollments").select("progress_percentage, course_id"),
      supabase.from("payments").select("course_id, stripe_session_id").eq("status", "completed"),
      supabase
        .from("courses")
        .select("id, title, rating_avg, rating_count")
        .gt("rating_count", 0)
        .order("rating_avg", { ascending: false })
        .limit(5),
      supabase.from("enrollments").select("enrolled_at").gte("enrolled_at", thirtyDaysAgo.toISOString()),
      supabase
        .from("teacher_applications")
        .select("*", { count: "exact", head: true })
        .in("status", ["pending", "under_review"]),
      supabase.from("lesson_requests").select("*", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("teacher_students").select("*", { count: "exact", head: true }).eq("status", "active"),
      supabase
        .from("profiles")
        .select("user_id, full_name, created_at, education_level")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("payments")
        .select("id, amount, currency, status, created_at, stripe_session_id")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);
    const statsError = adminRolesError || statsResults.find((r) => r.error)?.error;
    if (statsError) {
      console.error("admin stats load error", statsError);
      toast.error("تعذر تحميل بعض إحصائيات لوحة التحكم", { description: statsError.message });
    }
    const [
      { count: students }, { count: courses }, { count: lessons }, { count: posts }, { count: certificates }, { data: payments }, { data: monthPayments }, { data: weekProgress }, { data: enrollments }, { data: enrollPayments }, { data: topRatedRows }, { data: recentEnrolls }, { count: pendingTeachers }, { count: pendingLessonRequests }, { count: activeTeacherLinks }, { data: latestUsers }, { data: latestPayments },
    ] = statsResults;

    const isTest = (p: { stripe_session_id?: string | null }) => !!p.stripe_session_id?.startsWith("cs_test_");
    const revenue = payments?.filter((p) => !isTest(p)).reduce((sum, p) => sum + Number(p.amount), 0) || 0;
    const revenueThisMonth = monthPayments?.filter((p) => !isTest(p)).reduce((sum, p) => sum + Number(p.amount), 0) || 0;
    const activeThisWeek = new Set(((weekProgress as WeekProgressRow[] | null) || []).map((p) => p.user_id)).size;

    const enrollList = (enrollments as EnrollmentRow[] | null) || [];
    const avgCompletion =
      enrollList.length > 0
        ? Math.round(enrollList.reduce((a: number, e) => a + (e.progress_percentage || 0), 0) / enrollList.length)
        : 0;

    // Top selling: count payments per course_id
    const sellMap: Record<string, number> = {};
    ((enrollPayments as (CoursePaymentRow & { stripe_session_id?: string | null })[] | null) || []).filter((p) => !isTest(p)).forEach((p) => {
      if (!p.course_id) return;
      sellMap[p.course_id] = (sellMap[p.course_id] || 0) + 1;
    });
    const topSellingIds = Object.entries(sellMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    let topSellingList: TopCourse[] = [];
    if (topSellingIds.length > 0) {
      const { data: courseTitles } = await supabase
        .from("courses")
        .select("id, title")
        .in(
          "id",
          topSellingIds.map(([id]) => id)
        );
      const titleMap = Object.fromEntries(((courseTitles as CourseTitleRow[] | null) || []).map((c) => [c.id, c.title]));
      topSellingList = topSellingIds.map(([id, count]) => ({
        id,
        title: titleMap[id] || "—",
        count,
      }));
    }

    // Build 30-day enrollment chart
    const dayMap: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dayMap[key] = 0;
    }
    ((recentEnrolls as RecentEnrollmentRow[] | null) || []).forEach((e) => {
      const key = e.enrolled_at.slice(0, 10);
      if (key in dayMap) dayMap[key]++;
    });
    const chartData: DailyPoint[] = Object.entries(dayMap).map(([date, count]) => ({ date, count }));

    setStats({
      students: students || 0,
      admins: adminIds.length,
      courses: courses || 0,
      lessons: lessons || 0,
      posts: posts || 0,
      certificates: certificates || 0,
      revenue,
      revenueThisMonth,
      activeThisWeek,
      enrollments: enrollList.length,
      avgCompletion,
      pendingTeachers: pendingTeachers || 0,
      pendingLessonRequests: pendingLessonRequests || 0,
      activeTeacherLinks: activeTeacherLinks || 0,
    });
    setTopSelling(topSellingList);
    setTopRated((topRatedRows || []) as TopRated[]);
    setChart(chartData);
    setRecentUsers((latestUsers || []) as RecentUserRow[]);
    setRecentPayments((latestPayments || []) as RecentPaymentRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const statCards = [
    { label: "المشرفون", value: stats.admins, icon: "🛡️", color: "bg-violet-500/10 text-violet-700", to: "/admin" },
    { label: "إجمالي الطلاب", value: stats.students, icon: "👨‍🎓", color: "bg-primary/10 text-primary", to: "/admin/students" },
    { label: "نشط هذا الأسبوع", value: stats.activeThisWeek, icon: "⚡", color: "bg-emerald-500/10 text-emerald-700", to: "/admin/students" },
    { label: "الكورسات", value: stats.courses, icon: "📚", color: "bg-amber-500/10 text-amber-700", to: "/admin/courses" },
    { label: "الدروس", value: stats.lessons, icon: "🎬", color: "bg-sky-500/10 text-sky-700", to: "/admin/courses" },
    { label: "إجمالي التسجيلات", value: stats.enrollments, icon: "✍️", color: "bg-violet-500/10 text-violet-700", to: "/admin/payments" },
    { label: "متوسط الإكمال", value: `${stats.avgCompletion}%`, icon: "📈", color: "bg-emerald-500/10 text-emerald-700", to: "/admin/students" },
    { label: "الشهادات", value: stats.certificates, icon: "🏆", color: "bg-amber-500/10 text-amber-700", to: "/admin/courses" },
    { label: "المنشورات", value: stats.posts, icon: "📝", color: "bg-primary/10 text-primary", to: "/admin/posts" },
  ];

  const maxChart = Math.max(1, ...chart.map((c) => c.count));

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="rounded-3xl border border-border bg-gradient-to-br from-primary/15 via-background to-amber-500/5 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 to-primary/20 border border-amber-500/25 p-3 text-amber-600 dark:text-amber-400">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 px-2.5 py-0.5 text-[11px] font-bold">
                  <ShieldCheck className="h-3 w-3" />
                  مدير المنصة • Admin
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date().toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                </span>
              </div>
              <h1 className="text-2xl font-extrabold text-foreground">
                {adminName ? `أهلاً بك، ${adminName}` : "لوحة التحكم الرئيسية"}
              </h1>
              <p className="text-sm text-muted-foreground">نظرة شاملة على أداء منصة معلوم والمهام التي تحتاج للمتابعة</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ms-1 ${loading ? "animate-spin" : ""}`} />
              تحديث
            </Button>
            <Link to="/admin/students">
              <Button type="button" variant="outline" size="sm">
                إدارة الطلاب
              </Button>
            </Link>
            <Link to="/admin/courses">
              <Button type="button" variant="outline" size="sm">
                إدارة الكورسات
              </Button>
            </Link>
            <Link to="/admin/teachers">
              <Button type="button" variant="hero" size="sm">
                إدارة المعلمين
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Action / Attention Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          to="/admin/teachers"
          className="group rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 transition hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
              <UserCheck className="h-4 w-4" />
              طلبات معلمين للمراجعة
            </span>
            <ArrowLeft className="h-4 w-4 text-amber-700 dark:text-amber-300 transition-transform group-hover:-translate-x-1" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-900 dark:text-amber-100">
            {loading ? "..." : stats.pendingTeachers}
          </div>
        </Link>

        <Link
          to="/admin/lesson-requests"
          className="group rounded-2xl border border-sky-500/25 bg-sky-500/10 p-4 transition hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-sky-800 dark:text-sky-300">
              <MessageSquareMore className="h-4 w-4" />
              طلبات حصص بانتظار الرد
            </span>
            <ArrowLeft className="h-4 w-4 text-sky-700 dark:text-sky-300 transition-transform group-hover:-translate-x-1" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-sky-900 dark:text-sky-100">
            {loading ? "..." : stats.pendingLessonRequests}
          </div>
        </Link>

        <Link
          to="/admin/teachers"
          className="group rounded-2xl border border-primary/25 bg-primary/10 p-4 transition hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold text-primary">
              <Link2 className="h-4 w-4" />
              روابط معلم-طالب النشطة
            </span>
            <ArrowLeft className="h-4 w-4 text-primary transition-transform group-hover:-translate-x-1" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-foreground">
            {loading ? "..." : stats.activeTeacherLinks}
          </div>
        </Link>
      </div>

      {/* Revenue */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 rounded-2xl border border-emerald-500/20 p-5">
          <div className="text-xs font-medium text-muted-foreground mb-1">💰 إجمالي الإيرادات</div>
          {loading ? (
            <Skeleton className="h-9 w-36 mt-1" />
          ) : (
            <div className="text-3xl font-extrabold text-emerald-600">
              {formatPrice(stats.revenue)}
            </div>
          )}
        </div>
        <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl border border-primary/20 p-5">
          <div className="text-xs font-medium text-muted-foreground mb-1">📅 إيرادات الشهر الحالي</div>
          {loading ? (
            <Skeleton className="h-9 w-36 mt-1" />
          ) : (
            <div className="text-3xl font-extrabold text-primary">
              {formatPrice(stats.revenueThisMonth)}
            </div>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((s) => (
          <Link
            key={s.label}
            to={s.to}
            className="bg-card rounded-2xl border border-border p-4 flex items-center gap-3 hover:border-primary/40 hover:shadow-sm transition"
          >
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 ${s.color}`}>
              {s.icon}
            </div>
            <div className="min-w-0">
              {loading ? (
                <Skeleton className="h-6 w-14 mb-1" />
              ) : (
                <p className="text-xl font-bold text-foreground truncate">
                  {typeof s.value === "number" ? s.value.toLocaleString("ar-EG") : s.value}
                </p>
              )}
              <p className="text-[11px] text-muted-foreground truncate">{s.label}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-card rounded-2xl border border-border p-5">
        <h2 className="text-lg font-bold text-foreground mb-4">📊 التسجيلات خلال آخر 30 يوم</h2>
        {loading ? (
          <Skeleton className="h-40 w-full rounded-xl" />
        ) : (
          <div className="flex items-end gap-1 h-40" dir="ltr">
            {chart.map((d) => (
              <div
                key={d.date}
                className="flex-1 flex flex-col items-center gap-1 group"
                title={`${d.date}: ${d.count} تسجيل`}
              >
                <div className="text-[9px] text-muted-foreground opacity-0 group-hover:opacity-100 transition">
                  {d.count}
                </div>
                <div
                  className="w-full bg-primary/70 hover:bg-primary rounded-t transition-all"
                  style={{ height: `${(d.count / maxChart) * 100}%`, minHeight: d.count > 0 ? "4px" : "1px" }}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Management Hub */}
      <div className="bg-card rounded-2xl border border-border p-5">
        <h2 className="text-base font-bold text-foreground mb-3">⚡ اختصارات الإدارة السريعة</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {[
            { to: "/admin/students", label: "الطلاب", icon: Users, color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400" },
            { to: "/admin/teachers", label: "المعلمون", icon: UserCheck, color: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
            { to: "/admin/courses", label: "الكورسات", icon: BookOpen, color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
            { to: "/admin/quizzes", label: "الاختبارات", icon: FileCheck2, color: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
            { to: "/admin/live", label: "الحصص المباشرة", icon: Video, color: "bg-red-500/10 text-red-600 dark:text-red-400" },
            { to: "/admin/payments", label: "المدفوعات", icon: CreditCard, color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
            { to: "/admin/coupons", label: "الكوبونات", icon: Tag, color: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex flex-col items-center gap-2 rounded-xl border border-border/70 bg-background/60 p-3 text-center hover:border-primary/40 hover:bg-primary/5 transition"
              >
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.color}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-semibold text-foreground">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Users & Recent Payments */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-card rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-foreground">🆕 أحدث المستخدمين المسجلين</h2>
            <Link to="/admin/students" className="text-xs font-semibold text-primary hover:underline">
              عرض الكل
            </Link>
          </div>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 rounded-lg" />
              <Skeleton className="h-10 rounded-lg" />
            </div>
          ) : recentUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا يوجد مستخدمون بعد</p>
          ) : (
            <ul className="space-y-2">
              {recentUsers.map((u) => (
                <li key={u.user_id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-muted/30">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{u.full_name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(u.created_at).toLocaleDateString("ar-EG")}
                    </p>
                  </div>
                  {u.education_level && (
                    <span className="text-[11px] font-semibold bg-primary/10 text-primary px-2.5 py-0.5 rounded-full shrink-0">
                      {u.education_level}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-card rounded-2xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-foreground">💳 أحدث المعاملات المالية</h2>
            <Link to="/admin/payments" className="text-xs font-semibold text-primary hover:underline">
              عرض الكل
            </Link>
          </div>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 rounded-lg" />
              <Skeleton className="h-10 rounded-lg" />
            </div>
          ) : recentPayments.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا توجد معاملات بعد</p>
          ) : (
            <ul className="space-y-2">
              {recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-muted/30">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">
                      {formatPrice(p.amount)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(p.created_at).toLocaleDateString("ar-EG")}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                      p.status === "completed"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : p.status === "failed"
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {p.stripe_session_id?.startsWith("cs_test_") ? "اختبار" : p.status === "completed" ? "مكتمل" : p.status === "failed" ? "فشل" : "قيد المعالجة"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Top courses */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-card rounded-2xl border border-border p-5">
          <h2 className="text-lg font-bold text-foreground mb-4">🔥 الأكثر مبيعاً</h2>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 rounded-lg" />
              <Skeleton className="h-10 rounded-lg" />
            </div>
          ) : topSelling.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا توجد مبيعات بعد</p>
          ) : (
            <ul className="space-y-2">
              {topSelling.map((c, i) => (
                <li key={c.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/30">
                  <span className="w-6 h-6 rounded-full bg-amber-500/15 text-amber-700 flex items-center justify-center text-xs font-bold">
                    {i + 1}
                  </span>
                  <Link
                    to="/courses/$courseId"
                    params={{ courseId: c.id }}
                    className="flex-1 text-sm text-foreground hover:text-primary truncate"
                  >
                    {c.title}
                  </Link>
                  <span className="text-xs font-bold text-emerald-600">{c.count} مبيعة</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-card rounded-2xl border border-border p-5">
          <h2 className="text-lg font-bold text-foreground mb-4">⭐ الأعلى تقييماً</h2>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 rounded-lg" />
              <Skeleton className="h-10 rounded-lg" />
            </div>
          ) : topRated.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا توجد تقييمات بعد</p>
          ) : (
            <ul className="space-y-2">
              {topRated.map((c, i) => (
                <li key={c.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/30">
                  <span className="w-6 h-6 rounded-full bg-amber-500/15 text-amber-700 flex items-center justify-center text-xs font-bold">
                    {i + 1}
                  </span>
                  <Link
                    to="/courses/$courseId"
                    params={{ courseId: c.id }}
                    className="flex-1 text-sm text-foreground hover:text-primary truncate"
                  >
                    {c.title}
                  </Link>
                  <span className="text-xs font-bold text-amber-700">
                    {Number(c.rating_avg).toFixed(1)} ⭐ ({c.rating_count})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
