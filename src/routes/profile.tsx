import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import type { User } from "@supabase/supabase-js";
import { downloadCertificatePDF } from "@/lib/certificate";
import { useAdmin } from "@/hooks/useAdmin";
import { useInstructor } from "@/hooks/useInstructor";
import {
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  DollarSign,
  FileCheck2,
  Gamepad2,
  GraduationCap,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageSquareMore,
  Pencil,
  PlayCircle,
  Presentation,
  Save,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  User as UserIcon,
  UserCheck,
  Users,
  Video,
} from "lucide-react";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "ملفي الشخصي — معلوم" },
      { name: "description", content: "إدارة ملفك الشخصي ومتابعة تقدمك في الكورسات" },
    ],
  }),
  component: ProfilePage,
});

interface Profile {
  full_name: string;
  education_level: string | null;
  avatar_url: string | null;
  phone: string | null;
  age: number | null;
}

interface Enrollment {
  id: string;
  progress: number;
  progress_percentage?: number;
  completed: boolean;
  enrolled_at: string;
  courses: {
    id: string;
    title: string;
    category: string;
    instructor: string;
    image_url: string | null;
  };
}

interface Payment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  item_title?: string;
  item_type: "course" | "book" | "live_session" | "other";
}

interface PaymentRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  course_id: string | null;
  book_id: string | null;
  live_session_id: string | null;
  courses: { title: string } | null;
  books: { title: string } | null;
  live_sessions: { title: string } | null;
}

interface Certificate {
  id: string;
  verification_code: string;
  issued_at: string;
  quiz_score: number | null;
  courses: { id: string; title: string; instructor: string; level: string } | null;
}

interface LessonRequest {
  id: string;
  status: string;
  created_at: string;
  preferred_time: string | null;
  sessions_per_week: number | null;
  tutoring_specialties: { name: string; icon: string | null } | null;
}

type TabKey = "overview" | "courses" | "tutoring" | "certificates" | "payments" | "settings";

const tabs: { key: TabKey; label: string; icon: typeof Home; iconColor: string; activeBg: string }[] = [
  { key: "overview", label: "نظرة عامة", icon: Home, iconColor: "text-indigo-600 dark:text-indigo-400", activeBg: "bg-indigo-500/10 border-indigo-600 text-indigo-700 dark:text-indigo-300" },
  { key: "courses", label: "كورساتي", icon: BookOpen, iconColor: "text-blue-600 dark:text-blue-400", activeBg: "bg-blue-500/10 border-blue-600 text-blue-700 dark:text-blue-300" },
  { key: "tutoring", label: "حصصي", icon: GraduationCap, iconColor: "text-violet-600 dark:text-violet-400", activeBg: "bg-violet-500/10 border-violet-600 text-violet-700 dark:text-violet-300" },
  { key: "certificates", label: "شهاداتي", icon: Award, iconColor: "text-amber-600 dark:text-amber-400", activeBg: "bg-amber-500/10 border-amber-600 text-amber-700 dark:text-amber-300" },
  { key: "payments", label: "المدفوعات", icon: CreditCard, iconColor: "text-emerald-600 dark:text-emerald-400", activeBg: "bg-emerald-500/10 border-emerald-600 text-emerald-700 dark:text-emerald-300" },
  { key: "settings", label: "الإعدادات", icon: Settings, iconColor: "text-rose-600 dark:text-rose-400", activeBg: "bg-rose-500/10 border-rose-600 text-rose-700 dark:text-rose-300" },
];

const requestStatusLabel: Record<string, { label: string; color: string }> = {
  new: { label: "جديد", color: "bg-primary/10 text-primary" },
  reviewing: { label: "قيد المراجعة", color: "bg-warm/10 text-warm" },
  accepted: { label: "مقبول", color: "bg-success/10 text-success" },
  rejected: { label: "مرفوض", color: "bg-destructive/10 text-destructive" },
  completed: { label: "مكتمل", color: "bg-muted text-muted-foreground" },
};

function ProfilePage() {
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();
  const { isInstructor } = useInstructor();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [requests, setRequests] = useState<LessonRequest[]>([]);
  const [adminStats, setAdminStats] = useState({
    users: 0,
    courses: 0,
    pendingActions: 0,
    revenue: 0,
  });
  const [teacherStats, setTeacherStats] = useState({
    students: 0,
    scheduledSessions: 0,
    liveSessions: 0,
    privateBookings: 0,
    subject: "" as string,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  // Settings form
  const [saving, setSaving] = useState(false);
  const [editName, setEditName] = useState("");
  const [editLevel, setEditLevel] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAge, setEditAge] = useState<string>("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate({ to: "/login" }); return; }
      setUser(session.user);
      await Promise.all([
        loadProfile(session.user.id),
        loadEnrollments(session.user.id),
        loadPayments(session.user.id),
        loadCertificates(session.user.id),
        loadRequests(session.user.id),
      ]);
      setLoading(false);
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      if (!s) navigate({ to: "/login" });
    });
    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const [
        { count: usersCount },
        { count: coursesCount },
        { count: pendingTeachers },
        { count: pendingLessons },
        { data: completedPayments },
      ] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("courses").select("*", { count: "exact", head: true }),
        supabase
          .from("teacher_applications")
          .select("*", { count: "exact", head: true })
          .in("status", ["pending", "under_review"]),
        supabase.from("lesson_requests").select("*", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("payments").select("amount").eq("status", "completed"),
      ]);
      const totalRev = (completedPayments || []).reduce((sum, p) => sum + Number(p.amount), 0);
      setAdminStats({
        users: usersCount || 0,
        courses: coursesCount || 0,
        pendingActions: (pendingTeachers || 0) + (pendingLessons || 0),
        revenue: totalRev,
      });
    })();
  }, [isAdmin]);

  useEffect(() => {
    if (!isInstructor || isAdmin || !user?.id) return;
    (async () => {
      const { data: apps } = await supabase
        .from("teacher_applications")
        .select("id, teaching_subject, specialization")
        .eq("instructor_user_id", user.id)
        .eq("status", "accepted");

      const teacherIds = (apps || []).map((a) => a.id);
      const subject = apps?.[0]?.teaching_subject || apps?.[0]?.specialization || "";

      const [studentsRes, scheduledRes, liveRes, bookingsRes] = await Promise.all([
        teacherIds.length > 0
          ? supabase
              .from("teacher_students")
              .select("*", { count: "exact", head: true })
              .in("teacher_id", teacherIds)
              .eq("status", "active")
          : Promise.resolve({ count: 0 }),
        teacherIds.length > 0
          ? supabase
              .from("student_scheduled_sessions")
              .select("*", { count: "exact", head: true })
              .in("teacher_id", teacherIds)
          : Promise.resolve({ count: 0 }),
        supabase
          .from("live_sessions")
          .select("*", { count: "exact", head: true })
          .eq("instructor_id", user.id),
        teacherIds.length > 0
          ? supabase
              .from("private_lesson_bookings")
              .select("*", { count: "exact", head: true })
              .in("teacher_application_id", teacherIds)
          : Promise.resolve({ count: 0 }),
      ]);

      setTeacherStats({
        students: studentsRes.count || 0,
        scheduledSessions: scheduledRes.count || 0,
        liveSessions: liveRes.count || 0,
        privateBookings: bookingsRes.count || 0,
        subject,
      });
    })();
  }, [isInstructor, isAdmin, user?.id]);

  const loadProfile = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("full_name, education_level, avatar_url, phone, age")
      .eq("user_id", userId)
      .single();
    if (data) {
      setProfile(data);
      setEditName(data.full_name);
      setEditLevel(data.education_level || "ثانوي");
      setEditPhone(data.phone || "");
      setEditAge(data.age ? String(data.age) : "");
    }
  };

  const loadEnrollments = async (userId: string) => {
    const { data } = await supabase
      .from("enrollments")
      .select("id, progress, progress_percentage, completed, enrolled_at, courses(id, title, category, instructor, image_url)")
      .eq("user_id", userId);
    if (data) setEnrollments(data as unknown as Enrollment[]);
  };

  const loadPayments = async (userId: string) => {
    const { data } = await supabase
      .from("payments")
      .select("id, amount, currency, status, created_at, course_id, book_id, live_session_id, courses(title), books(title), live_sessions(title)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (data) {
      setPayments((data as PaymentRow[]).map((p) => {
        const itemType: Payment["item_type"] = p.course_id ? "course" : p.book_id ? "book" : p.live_session_id ? "live_session" : "other";
        const title = p.courses?.title || p.books?.title || p.live_sessions?.title;
        return {
          id: p.id, amount: p.amount, currency: p.currency, status: p.status,
          created_at: p.created_at, item_title: title, item_type: itemType,
        };
      }));
    }
  };

  const loadCertificates = async (userId: string) => {
    const { data } = await supabase
      .from("certificates")
      .select("id, verification_code, issued_at, quiz_score, courses(id, title, instructor, level)")
      .eq("user_id", userId)
      .order("issued_at", { ascending: false });
    if (data) setCertificates(data as unknown as Certificate[]);
  };

  const loadRequests = async (userId: string) => {
    const { data } = await supabase
      .from("lesson_requests")
      .select("id, status, created_at, preferred_time, sessions_per_week, tutoring_specialties(name, icon)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (data) setRequests(data as unknown as LessonRequest[]);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: editName.trim(),
        education_level: editLevel,
        phone: editPhone.trim() || null,
        age: editAge ? parseInt(editAge) : null,
      })
      .eq("user_id", user.id);
    setSaving(false);
    if (error) toast.error("خطأ: " + error.message);
    else {
      toast.success("تم حفظ التعديلات ✓");
      setProfile((p) => p ? { ...p, full_name: editName, education_level: editLevel, phone: editPhone || null, age: editAge ? parseInt(editAge) : null } : p);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 2 * 1024 * 1024) return toast.error("الحجم الأقصى 2 ميجا");

    setUploadingAvatar(true);
    const ext = file.name.split(".").pop();
    const path = `avatars/${user.id}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("media").upload(path, file, { upsert: true });
    if (upErr) { toast.error(upErr.message); setUploadingAvatar(false); return; }
    const { data: { publicUrl } } = supabase.storage.from("media").getPublicUrl(path);
    await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", user.id);
    setProfile((p) => p ? { ...p, avatar_url: publicUrl } : p);
    setUploadingAvatar(false);
    toast.success("تم تحديث الصورة ✓");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      toast.error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("كلمتا المرور غير متطابقتين");
      return;
    }
    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setUpdatingPassword(false);
    if (error) {
      toast.error("تعذر تحديث كلمة المرور", { description: error.message });
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    toast.success("تم تحديث كلمة المرور بنجاح");
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] py-8">
        <div className="mx-auto max-w-5xl px-4 space-y-6">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  const getEnrollmentProgress = (e: Enrollment) => e.progress_percentage ?? e.progress ?? 0;
  const completedCount = enrollments.filter((e) => e.completed).length;
  const inProgressCount = enrollments.filter((e) => !e.completed && getEnrollmentProgress(e) > 0).length;
  const avgProgress = enrollments.length > 0
    ? Math.round(enrollments.reduce((s, e) => s + getEnrollmentProgress(e), 0) / enrollments.length)
    : 0;

  return (
    <div className="min-h-[80vh] bg-muted/20">
      {/* Banner + Avatar header card */}
      <div className="relative">
        <div className="h-36 sm:h-48 gradient-hero relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 30%, white 1px, transparent 1px)",
              backgroundSize: "50px 50px",
            }}
          />
        </div>

        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="-mt-14 sm:-mt-16 relative z-10 rounded-3xl border border-border bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 p-5 sm:p-6 shadow-md mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              {/* Avatar */}
              <div className="relative group mx-auto sm:mx-0 shrink-0">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 border-background bg-card overflow-hidden shadow-lg">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full gradient-hero flex items-center justify-center text-primary-foreground text-4xl font-bold">
                      {profile?.full_name?.[0] || "م"}
                    </div>
                  )}
                </div>
                <label
                  title="تغيير الصورة الشخصية"
                  className="absolute bottom-1 end-1 w-9 h-9 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center cursor-pointer shadow-lg hover:scale-110 transition-transform ring-2 ring-background"
                >
                  {uploadingAvatar ? <span className="text-xs font-bold">...</span> : <Camera className="h-4 w-4" />}
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" disabled={uploadingAvatar} />
                </label>
              </div>

              {/* Info */}
              <div className="flex-1 text-center sm:text-right min-w-0">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground truncate">
                  {profile?.full_name || "مستخدم جديد"}
                </h1>
                <p className="text-sm text-muted-foreground mt-1 truncate" dir="ltr">
                  {user?.email}
                </p>
                <div className="flex flex-wrap gap-2 justify-center sm:justify-start mt-3">
                  {isAdmin ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-3.5 py-1 rounded-full shadow-sm">
                        <Crown className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        مدير المنصة • Admin
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-3 py-1 rounded-full">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        صلاحيات كاملة
                      </span>
                    </>
                  ) : isInstructor ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-gradient-to-r from-sky-500/20 to-indigo-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/30 px-3.5 py-1 rounded-full shadow-sm">
                        <Presentation className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                        معلم معتمد • Instructor
                      </span>
                      {teacherStats.subject && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-full">
                          <GraduationCap className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          {teacherStats.subject}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-violet-500/15 text-violet-700 dark:text-violet-300 px-3 py-1 rounded-full">
                      <GraduationCap className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                      {profile?.education_level || "ثانوي"}
                    </span>
                  )}
                  {certificates.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 px-3 py-1 rounded-full">
                      <Award className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      {certificates.length} شهادة
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2 justify-center sm:justify-end shrink-0">
                {isAdmin && (
                  <Button
                    asChild
                    variant="hero"
                    size="sm"
                    className="gap-1.5 rounded-xl shadow-md"
                  >
                    <Link to="/admin">
                      <ShieldCheck className="h-4 w-4" />
                      لوحة الإدارة
                    </Link>
                  </Button>
                )}
                {isInstructor && !isAdmin && (
                  <Button
                    asChild
                    variant="hero"
                    size="sm"
                    className="gap-1.5 rounded-xl shadow-md"
                  >
                    <Link to="/instructor/students">
                      <Presentation className="h-4 w-4" />
                      لوحة المدرس
                    </Link>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab("settings")}
                  className="gap-1.5 rounded-xl border-primary/30 bg-primary/5 text-primary hover:bg-primary/10 font-semibold"
                >
                  <Pencil className="h-3.5 w-3.5 text-primary" />
                  تعديل البيانات
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  className="bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 hover:text-rose-700 gap-1.5 rounded-xl font-semibold"
                >
                  <LogOut className="h-3.5 w-3.5 text-rose-600" />
                  خروج
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-12">
        {/* Stats cards */}
        {isAdmin ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <StatCard
              icon={<Users className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
              iconBg="bg-indigo-500/15"
              value={adminStats.users.toLocaleString("ar-EG")}
              label="إجمالي المستخدمين"
              color="text-indigo-600 dark:text-indigo-400"
            />
            <StatCard
              icon={<BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
              iconBg="bg-blue-500/15"
              value={adminStats.courses.toLocaleString("ar-EG")}
              label="الكورسات المنشورة"
              color="text-blue-600 dark:text-blue-400"
            />
            <StatCard
              icon={<Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
              iconBg="bg-amber-500/15"
              value={adminStats.pendingActions.toLocaleString("ar-EG")}
              label="طلبات قيد المراجعة"
              color="text-amber-600 dark:text-amber-400"
            />
            <StatCard
              icon={<DollarSign className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
              iconBg="bg-emerald-500/15"
              value={`$${adminStats.revenue.toFixed(0)}`}
              label="إجمالي الإيرادات"
              color="text-emerald-600 dark:text-emerald-400"
            />
          </div>
        ) : isInstructor ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <StatCard
              icon={<Users className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
              iconBg="bg-indigo-500/15"
              value={teacherStats.students.toLocaleString("ar-EG")}
              label="طلابي المرتبطون"
              color="text-indigo-600 dark:text-indigo-400"
            />
            <StatCard
              icon={<Clock className="h-5 w-5 text-sky-600 dark:text-sky-400" />}
              iconBg="bg-sky-500/15"
              value={teacherStats.scheduledSessions.toLocaleString("ar-EG")}
              label="الحصص المجدولة"
              color="text-sky-600 dark:text-sky-400"
            />
            <StatCard
              icon={<Video className="h-5 w-5 text-rose-600 dark:text-rose-400" />}
              iconBg="bg-rose-500/15"
              value={teacherStats.liveSessions.toLocaleString("ar-EG")}
              label="الحصص المباشرة"
              color="text-rose-600 dark:text-rose-400"
            />
            <StatCard
              icon={<GraduationCap className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
              iconBg="bg-emerald-500/15"
              value={teacherStats.privateBookings.toLocaleString("ar-EG")}
              label="الحجوزات الخاصة"
              color="text-emerald-600 dark:text-emerald-400"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <StatCard
              icon={<BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
              iconBg="bg-blue-500/15"
              value={enrollments.length}
              label="كورساتي"
              color="text-blue-600 dark:text-blue-400"
            />
            <StatCard
              icon={<CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
              iconBg="bg-emerald-500/15"
              value={completedCount}
              label="مكتمل"
              color="text-emerald-600 dark:text-emerald-400"
            />
            <StatCard
              icon={<Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
              iconBg="bg-amber-500/15"
              value={inProgressCount}
              label="قيد التعلم"
              color="text-amber-600 dark:text-amber-400"
            />
            <StatCard
              icon={<TrendingUp className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
              iconBg="bg-violet-500/15"
              value={`${avgProgress}%`}
              label="متوسط التقدم"
              color="text-violet-600 dark:text-violet-400"
            />
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 rounded-3xl border border-border overflow-hidden shadow-sm">
          <div className="flex overflow-x-auto border-b border-border bg-muted/20 p-1.5 gap-1">
            {tabs.map((t) => {
              const TabIcon = t.icon;
              const badgeCount =
                t.key === "courses"
                  ? enrollments.length
                  : t.key === "tutoring"
                  ? requests.length
                  : t.key === "certificates"
                  ? certificates.length
                  : t.key === "payments"
                  ? payments.length
                  : null;

              const isActive = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? `${t.activeBg} shadow-sm`
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  <TabIcon className={`h-4 w-4 ${t.iconColor}`} />
                  <span>{t.label}</span>
                  {badgeCount !== null && badgeCount > 0 && (
                    <span className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-bold text-foreground border border-border/60">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6">
            {/* Overview */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                {isAdmin && (
                  <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-background to-amber-500/5 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
                          <ShieldCheck className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-bold text-foreground">مركز إدارة المنصة السريع</h3>
                          <p className="text-xs text-muted-foreground">وصول مباشر لأهم أدوات الإدارة والتحكم</p>
                        </div>
                      </div>
                      <Button asChild variant="hero" size="sm" className="rounded-xl gap-1.5">
                        <Link to="/admin">
                          <LayoutDashboard className="h-4 w-4" />
                          فتح لوحة التحكم الكاملة
                        </Link>
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <QuickLink
                        to="/admin/students"
                        icon={<Users className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
                        iconBg="bg-indigo-500/15"
                        label="إدارة الطلاب"
                      />
                      <QuickLink
                        to="/admin/teachers"
                        icon={<UserCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
                        iconBg="bg-amber-500/15"
                        label="إدارة المعلمين"
                      />
                      <QuickLink
                        to="/admin/courses"
                        icon={<BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
                        iconBg="bg-blue-500/15"
                        label="إدارة الكورسات"
                      />
                      <QuickLink
                        to="/admin/payments"
                        icon={<CreditCard className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
                        iconBg="bg-emerald-500/15"
                        label="المدفوعات"
                      />
                      <QuickLink
                        to="/admin/lesson-requests"
                        icon={<MessageSquareMore className="h-5 w-5 text-sky-600 dark:text-sky-400" />}
                        iconBg="bg-sky-500/15"
                        label="طلبات الحصص"
                      />
                      <QuickLink
                        to="/admin/quizzes"
                        icon={<FileCheck2 className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
                        iconBg="bg-violet-500/15"
                        label="الاختبارات"
                      />
                      <QuickLink
                        to="/admin/games"
                        icon={<Gamepad2 className="h-5 w-5 text-rose-600 dark:text-rose-400" />}
                        iconBg="bg-rose-500/15"
                        label="الألعاب التعليمية"
                      />
                      <QuickLink
                        to="/admin/messages"
                        icon={<ShieldCheck className="h-5 w-5 text-teal-600 dark:text-teal-400" />}
                        iconBg="bg-teal-500/15"
                        label="مراقبة المحادثات"
                      />
                    </div>
                  </div>
                )}

                {/* Teacher Quick Command Hub */}
                {isInstructor && !isAdmin && (
                  <div className="rounded-2xl border border-sky-500/20 bg-gradient-to-br from-sky-500/5 via-background to-indigo-500/5 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                          <Presentation className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-bold text-foreground">مركز المعلم السريع</h3>
                          <p className="text-xs text-muted-foreground">وصول مباشر لطلابك وحصصك المباشرة والخصوصية</p>
                        </div>
                      </div>
                      <Button asChild variant="hero" size="sm" className="rounded-xl gap-1.5">
                        <Link to="/instructor/students">
                          <Presentation className="h-4 w-4" />
                          فتح لوحة المعلم
                        </Link>
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <QuickLink
                        to="/instructor/students"
                        icon={<Users className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
                        iconBg="bg-indigo-500/15"
                        label="طلابي المرتبطون"
                      />
                      <QuickLink
                        to="/instructor/live"
                        icon={<Video className="h-5 w-5 text-rose-600 dark:text-rose-400" />}
                        iconBg="bg-rose-500/15"
                        label="حصصي المباشرة"
                      />
                      <QuickLink
                        to="/instructor/private-lessons"
                        icon={<Clock className="h-5 w-5 text-sky-600 dark:text-sky-400" />}
                        iconBg="bg-sky-500/15"
                        label="إدارة الحصص"
                      />
                      <QuickLink
                        to="/courses"
                        icon={<BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
                        iconBg="bg-blue-500/15"
                        label="تصفح الكورسات"
                      />
                    </div>
                  </div>
                )}

                {/* Continue learning */}
                {!isAdmin && !isInstructor && (
                  <div>
                    <h3 className="font-bold text-foreground mb-3 flex items-center gap-2">
                      <PlayCircle className="h-5 w-5 text-primary" /> أكمل التعلم
                    </h3>
                    {enrollments.filter(e => !e.completed && getEnrollmentProgress(e) > 0).slice(0, 3).length === 0 ? (
                      <p className="text-sm text-muted-foreground bg-muted/30 rounded-lg p-4 text-center">
                        ابدأ كورس جديد من <Link to="/courses" className="text-primary font-bold">صفحة الكورسات</Link>
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {enrollments.filter(e => !e.completed && getEnrollmentProgress(e) > 0).slice(0, 3).map((e) => (
                          <EnrollmentRow key={e.id} enrollment={e} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Recent certificates */}
                {certificates.length > 0 && (
                  <div>
                    <h3 className="font-bold text-foreground mb-3 flex items-center gap-2">
                      <Award className="h-5 w-5 text-warm" /> أحدث شهاداتك
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {certificates.slice(0, 2).map((c) => (
                        <CertificateCard key={c.id} certificate={c} studentName={profile?.full_name || "طالب"} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick links */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border">
                  <QuickLink
                    to="/dashboard"
                    icon={<LayoutDashboard className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
                    iconBg="bg-indigo-500/15"
                    label="لوحتي"
                  />
                  <QuickLink
                    to="/courses"
                    icon={<Search className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
                    iconBg="bg-blue-500/15"
                    label="تصفح الكورسات"
                  />
                  <QuickLink
                    to="/my-results"
                    icon={<FileCheck2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
                    iconBg="bg-emerald-500/15"
                    label="نتائجي"
                  />
                  <QuickLink
                    to="/private-lessons"
                    icon={<GraduationCap className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
                    iconBg="bg-violet-500/15"
                    label="اطلب حصة"
                  />
                </div>
              </div>
            )}

            {/* Courses */}
            {activeTab === "courses" && (
              <div>
                {enrollments.length === 0 ? (
                  <EmptyState icon="📚" message="لسه ما سجلت في أي كورس" actionLabel="تصفح الكورسات" actionTo="/courses" />
                ) : (
                  <div className="space-y-3">
                    {enrollments.map((e) => <EnrollmentRow key={e.id} enrollment={e} />)}
                  </div>
                )}
              </div>
            )}

            {/* Tutoring requests */}
            {activeTab === "tutoring" && (
              <div>
                {requests.length === 0 ? (
                  <EmptyState icon="🎓" message="لم تطلب أي حصة بعد" actionLabel="اطلب حصة الآن" actionTo="/tutoring" />
                ) : (
                  <div className="space-y-3">
                    {requests.map((r) => (
                      <div key={r.id} className="flex items-center gap-4 p-4 rounded-xl border border-border bg-muted/20">
                        <div className="text-3xl">{r.tutoring_specialties?.icon || "📚"}</div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-foreground">{r.tutoring_specialties?.name}</h4>
                          <p className="text-xs text-muted-foreground">
                            {new Date(r.created_at).toLocaleDateString("ar-EG")}
                            {r.preferred_time && ` · ${r.preferred_time}`}
                            {r.sessions_per_week && ` · ${r.sessions_per_week} حصة/أسبوع`}
                          </p>
                        </div>
                        <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${requestStatusLabel[r.status]?.color || "bg-muted"}`}>
                          {requestStatusLabel[r.status]?.label || r.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Certificates */}
            {activeTab === "certificates" && (
              <div>
                {certificates.length === 0 ? (
                  <EmptyState icon="🏅" message="لم تحصل على شهادات بعد. أكمل كورساً للحصول على شهادتك الأولى!" actionLabel="تصفح الكورسات" actionTo="/courses" />
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {certificates.map((c) => <CertificateCard key={c.id} certificate={c} studentName={profile?.full_name || "طالب"} />)}
                  </div>
                )}
              </div>
            )}

            {/* Payments */}
            {activeTab === "payments" && (
              <div>
                {payments.length === 0 ? (
                  <EmptyState icon="💳" message="لا توجد مدفوعات بعد" />
                ) : (
                  <>
                    <div className="bg-gradient-to-br from-success/10 to-transparent rounded-xl p-4 mb-4 flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">إجمالي المدفوع</span>
                      <span className="text-2xl font-extrabold text-success" dir="ltr">
                        ${payments.filter(p => p.status === "completed").reduce((s, p) => s + Number(p.amount || 0), 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border text-right">
                            <th className="pb-3 font-medium text-muted-foreground text-xs">التاريخ</th>
                            <th className="pb-3 font-medium text-muted-foreground text-xs">الكورس</th>
                            <th className="pb-3 font-medium text-muted-foreground text-xs">المبلغ</th>
                            <th className="pb-3 font-medium text-muted-foreground text-xs">الحالة</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payments.map((p) => (
                            <tr key={p.id} className="border-b border-border/50 last:border-0">
                              <td className="py-3 text-muted-foreground text-xs whitespace-nowrap">
                                {new Date(p.created_at).toLocaleDateString("ar-EG")}
                              </td>
                              <td className="py-3 text-foreground">
                                {p.item_type === "book" ? "📖 " : p.item_type === "live_session" ? "🎥 " : "📚 "}
                                {p.item_title || "—"}
                              </td>
                              <td className="py-3 font-semibold text-foreground" dir="ltr">{Number(p.amount).toFixed(2)} {p.currency}</td>
                              <td className="py-3">
                                <span className={`text-xs px-2 py-1 rounded-full font-semibold ${
                                  p.status === "completed" ? "bg-success/10 text-success"
                                  : p.status === "failed" ? "bg-destructive/10 text-destructive"
                                  : "bg-muted text-muted-foreground"
                                }`}>
                                  {p.status === "completed" ? "مكتمل" : p.status === "failed" ? "فشل" : "قيد المعالجة"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Settings */}
            {activeTab === "settings" && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-border bg-muted/20 p-5 space-y-4">
                  <h3 className="font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600">
                      <UserIcon className="h-4 w-4" />
                    </span>
                    معلومات الحساب والملف الشخصي
                  </h3>
                  <div className="space-y-2">
                    <Label>الاسم الكامل</Label>
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={100} />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {isAdmin || isInstructor ? (
                      <div className="space-y-2">
                        <Label>الدور والصلاحية</Label>
                        <div className="flex h-10 items-center gap-2 rounded-md border border-border bg-muted/40 px-3 text-sm font-bold text-primary">
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span>{isAdmin ? "مدير المنصة (Admin)" : "معلم معتمد"}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Label>المرحلة الدراسية</Label>
                        <Select value={editLevel} onValueChange={setEditLevel}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ابتدائي">ابتدائي</SelectItem>
                            <SelectItem value="إعدادي">إعدادي</SelectItem>
                            <SelectItem value="متوسط">متوسط</SelectItem>
                            <SelectItem value="ثانوي">ثانوي</SelectItem>
                            <SelectItem value="جامعة">جامعة</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label>العمر</Label>
                      <Input type="number" min={5} max={99} value={editAge} onChange={(e) => setEditAge(e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>رقم الجوال (واتساب)</Label>
                    <Input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} dir="ltr" placeholder="05xxxxxxxx" />
                  </div>
                  <div className="space-y-2">
                    <Label>البريد الإلكتروني</Label>
                    <Input value={user?.email || ""} disabled dir="ltr" />
                    <p className="text-xs text-muted-foreground">البريد الإلكتروني لا يمكن تعديله</p>
                  </div>
                  <Button variant="hero" onClick={handleSave} disabled={saving} className="w-full sm:w-auto gap-2">
                    <Save className="h-4 w-4" />
                    {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
                  </Button>
                </div>

                <div className="rounded-2xl border border-border bg-muted/20 p-5 space-y-4 h-fit">
                  <h3 className="font-bold text-foreground flex items-center gap-2 border-b border-border pb-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                    الأمان وكلمة المرور
                  </h3>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>كلمة المرور الجديدة</Label>
                      <Input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="6 أحرف على الأقل"
                        dir="ltr"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>تأكيد كلمة المرور</Label>
                      <Input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="أعد كتابة كلمة المرور"
                        dir="ltr"
                      />
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleChangePassword}
                    disabled={updatingPassword || !newPassword}
                    className="w-full sm:w-auto gap-2 border-rose-500/30 text-rose-600 hover:bg-rose-500/10"
                  >
                    <KeyRound className="h-4 w-4" />
                    {updatingPassword ? "جاري التحديث..." : "تحديث كلمة المرور"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  iconBg = "bg-primary/10",
  value,
  label,
  color,
}: {
  icon: React.ReactNode;
  iconBg?: string;
  value: number | string;
  label: string;
  color: string;
}) {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 rounded-2xl border border-border p-4 text-center card-hover shadow-sm">
      <div className={`mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl ${iconBg}`}>
        {icon}
      </div>
      <div className={`text-2xl sm:text-3xl font-extrabold ${color}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-1 font-medium">{label}</div>
    </div>
  );
}

function EnrollmentRow({ enrollment }: { enrollment: Enrollment }) {
  const pct = enrollment.progress_percentage ?? enrollment.progress ?? 0;
  return (
    <Link
      to="/courses/$courseId"
      params={{ courseId: enrollment.courses?.id || "" }}
      className="flex items-center gap-4 p-3 rounded-xl border border-border hover:bg-muted/50 transition-colors"
    >
      <div className="w-14 h-14 rounded-lg bg-muted overflow-hidden shrink-0">
        {enrollment.courses?.image_url ? (
          <img src={enrollment.courses.image_url} alt={enrollment.courses.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full gradient-hero" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-foreground text-sm truncate">{enrollment.courses?.title}</h3>
        <p className="text-xs text-muted-foreground mb-1.5">{enrollment.courses?.instructor}</p>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
            <div className="h-full gradient-hero rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs font-bold text-muted-foreground shrink-0">{pct}%</span>
        </div>
      </div>
      {enrollment.completed && (
        <span className="text-xs font-bold bg-success/10 text-success px-2 py-1 rounded-full shrink-0">✓ مكتمل</span>
      )}
    </Link>
  );
}

function CertificateCard({ certificate, studentName }: { certificate: Certificate; studentName: string }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [nameToUse, setNameToUse] = useState(studentName);
  const [downloading, setDownloading] = useState(false);

  // Keep dialog name in sync if profile name changes
  useEffect(() => {
    setNameToUse(studentName);
  }, [studentName]);

  const openConfirm = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setNameToUse(studentName);
    setConfirmOpen(true);
  };

  const confirmAndDownload = async () => {
    const finalName = nameToUse.trim();
    if (!finalName) {
      toast.error("الرجاء إدخال الاسم الذي سيظهر على الشهادة");
      return;
    }
    setDownloading(true);
    try {
      await downloadCertificatePDF({
        studentName: finalName,
        courseTitle: certificate.courses?.title || "كورس",
        instructor: certificate.courses?.instructor || "—",
        issuedAt: certificate.issued_at,
        verificationCode: certificate.verification_code,
        quizScore: certificate.quiz_score,
        level: certificate.courses?.level || null,
      });
      toast.success("تم تحميل الشهادة 📄");
      setConfirmOpen(false);
    } catch {
      toast.error("تعذّر إنشاء ملف PDF");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-warm/10 via-card to-primary/5 rounded-xl border border-warm/20 p-4 card-hover flex flex-col">
      <Link
        to="/certificates/$code"
        params={{ code: certificate.verification_code }}
        className="flex items-start gap-3 flex-1"
      >
        <div className="text-3xl shrink-0">🏅</div>
        <div className="flex-1 min-w-0">
          <h4 className="font-bold text-foreground text-sm line-clamp-2">{certificate.courses?.title}</h4>
          <p className="text-xs text-muted-foreground mt-1">
            {new Date(certificate.issued_at).toLocaleDateString("ar-EG")}
          </p>
          {certificate.quiz_score !== null && (
            <p className="text-xs font-bold text-success mt-1">الدرجة: {certificate.quiz_score}%</p>
          )}
        </div>
      </Link>
      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-warm/15">
        <Button
          variant="hero"
          size="sm"
          className="text-xs h-8"
          onClick={openConfirm}
        >
          📄 تحميل PDF
        </Button>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="text-xs h-8"
        >
          <Link to="/certificates/$code" params={{ code: certificate.verification_code }}>
            👁️ عرض
          </Link>
        </Button>
      </div>

      {/* Verify name dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تأكيد الاسم على الشهادة</DialogTitle>
            <DialogDescription>
              تأكد أن الاسم التالي صحيح كما تريده أن يظهر على شهادة "{certificate.courses?.title}". لا يمكن تعديله بعد التحميل.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Label htmlFor="cert-name">الاسم الذي سيظهر على الشهادة</Label>
            <Input
              id="cert-name"
              value={nameToUse}
              onChange={(e) => setNameToUse(e.target.value)}
              maxLength={80}
              placeholder="الاسم الكامل"
              className="text-base font-semibold"
            />
            <div className="rounded-lg bg-muted/40 border border-border p-3 text-center">
              <p className="text-[11px] text-muted-foreground mb-1">معاينة الاسم</p>
              <p className="text-lg font-extrabold text-primary truncate">
                {nameToUse.trim() || "—"}
              </p>
            </div>
            {nameToUse.trim() !== studentName.trim() && (
              <p className="text-[11px] text-warm">
                ℹ️ لتغيير الاسم بشكل دائم، عدّله من تبويب «الإعدادات».
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={downloading}>
              إلغاء
            </Button>
            <Button variant="hero" onClick={confirmAndDownload} disabled={downloading || !nameToUse.trim()}>
              {downloading ? "جاري التحميل..." : "✓ تأكيد وتحميل PDF"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QuickLink({
  to,
  icon,
  iconBg = "bg-primary/10",
  label,
}: {
  to: string;
  icon: React.ReactNode;
  iconBg?: string;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-2.5 p-4 rounded-2xl border border-border bg-background/50 hover:border-primary/40 hover:bg-primary/5 transition-all text-center"
    >
      <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${iconBg}`}>{icon}</span>
      <span className="text-xs font-bold text-foreground">{label}</span>
    </Link>
  );
}

function EmptyState({ icon, message, actionLabel, actionTo }: { icon: React.ReactNode; message: string; actionLabel?: string; actionTo?: string }) {
  return (
    <div className="text-center py-12">
      <div className="text-5xl mb-3 flex justify-center">{icon}</div>
      <p className="text-muted-foreground text-sm mb-4">{message}</p>
      {actionLabel && actionTo && (
        <Link to={actionTo}>
          <Button variant="hero" size="sm">{actionLabel}</Button>
        </Link>
      )}
    </div>
  );
}
