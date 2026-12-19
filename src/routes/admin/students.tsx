import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, Link2, Pencil, RefreshCw, Search, Trash2, UserPlus, Users, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllPaged } from "@/lib/paged-fetch";
import { extractFunctionErrorMessage } from "@/lib/supabaseFunctionError";
import { invokeAdminFunction } from "@/lib/adminFunctionInvoke";
import { formatPrice } from "@/lib/currency";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AddStudentModal } from "@/components/admin/AddStudentModal";
import { EditUserModal } from "@/components/admin/EditUserModal";
import {
  ScheduleStudentSessionModal,
  type TeacherOptionForSession,
} from "@/components/admin/ScheduleStudentSessionModal";

export const Route = createFileRoute("/admin/students")({
  head: () => ({ meta: [{ title: "إدارة الطلاب — معلوم" }] }),
  component: AdminStudents,
});

interface EnrollmentDetail {
  course_id: string;
  course_title: string;
  progress_percentage: number;
  completed: boolean;
  enrolled_at: string;
  last_lesson_id: string | null;
  last_lesson_title?: string;
}

interface Student {
  id: string;
  user_id: string;
  full_name: string;
  education_level: string | null;
  user_type: string;
  age: number | null;
  phone: string | null;
  country: string | null;
  avatar_url: string | null;
  created_at: string;
  teacher_application_id?: string | null;
  specialization?: string | null;
  enrollmentCount: number;
  enrolledCourses: EnrollmentDetail[];
  totalPaid: number;
  avgProgress: number;
  lastActivity: string | null;
}

interface EnrollmentRow {
  user_id: string;
  course_id: string;
  progress_percentage: number | null;
  completed: boolean | null;
  enrolled_at: string;
  last_lesson_id: string | null;
  courses: { title: string } | null;
}

interface LessonRow {
  id: string;
  title: string;
}

interface ProgressRow {
  user_id: string;
  last_watched_at: string;
}

interface PaymentRow {
  user_id: string;
  amount: number | null;
}

interface TeacherStudentLink {
  id: string;
  teacher_id: string;
  student_user_id: string;
  subject: string | null;
  status: string;
}

const userTypeLabel: Record<string, string> = {
  student: "طالب",
  teacher: "معلم",
  instructor: "معلم",
  parent: "ولي أمر",
};

const userTypeColor: Record<string, string> = {
  student: "bg-primary/10 text-primary border-primary/20",
  teacher: "bg-sky-500/10 text-sky-700 border-sky-500/20",
  instructor: "bg-sky-500/10 text-sky-700 border-sky-500/20",
  parent: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
};

const isTeacherType = (userType: string) => userType === "teacher" || userType === "instructor";

function AdminStudents() {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterActivity, setFilterActivity] = useState<string>("all");
  const [filterCourse, setFilterCourse] = useState<string>("all");
  const [filterTeacher, setFilterTeacher] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Student | null>(null);
  const [editingUser, setEditingUser] = useState<Student | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [scheduleStudent, setScheduleStudent] = useState<Student | null>(null);
  const [allCourses, setAllCourses] = useState<{ id: string; title: string }[]>([]);
  const [approvedTeachers, setApprovedTeachers] = useState<TeacherOptionForSession[]>([]);
  const [teacherLinks, setTeacherLinks] = useState<TeacherStudentLink[]>([]);
  const [linkingStudentId, setLinkingStudentId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
    const { data: adminRoles } = await supabase.from("user_roles").select("user_id").eq("role", "admin");
    const adminIds = new Set((adminRoles || []).map((row) => row.user_id));
    const [profilesRes, enrollRes, paymentsRes, lessonsRes, progressRes, coursesRes, teachersRes, linksRes] =
      await Promise.all([
        fetchAllPaged((from, to) => supabase.from("profiles").select("id, user_id, full_name, education_level, user_type, age, phone, country, avatar_url, created_at").order("created_at", { ascending: false }).range(from, to)).then((data) => ({ data })),
        fetchAllPaged((from, to) => supabase.from("enrollments").select("user_id, course_id, progress_percentage, completed, enrolled_at, last_lesson_id, courses(title)").range(from, to)).then((data) => ({ data })),
        fetchAllPaged((from, to) => supabase.from("payments").select("user_id, amount").eq("status", "completed").range(from, to)).then((data) => ({ data })),
        fetchAllPaged((from, to) => supabase.from("lessons").select("id, title").range(from, to)).then((data) => ({ data })),
        fetchAllPaged((from, to) => supabase.from("lesson_progress").select("user_id, last_watched_at").range(from, to)).then((data) => ({ data })),
        supabase.from("courses").select("id, title").order("title"),
        supabase
          .from("teacher_applications")
          .select(
            "id, full_name, specialization, teaching_subject, phone, country, education_level, profile_image_url, created_at, instructor_user_id"
          )
          .eq("status", "accepted")
          .order("full_name"),
        supabase
          .from("teacher_students")
          .select("id, teacher_id, student_user_id, subject, status")
          .eq("status", "active"),
      ]);

    // The students page must not list administrator accounts as students.
    const profiles = (profilesRes.data || []).filter((profile) => !adminIds.has(profile.user_id));
    const acceptedTeacherApplications = teachersRes.data || [];
    const enrollments = (enrollRes.data || []) as EnrollmentRow[];
    const payments = paymentsRes.data || [];
    const lessons = (lessonsRes.data || []) as LessonRow[];
    const progress = (progressRes.data || []) as ProgressRow[];

    const lessonTitleMap = Object.fromEntries(lessons.map((l) => [l.id, l.title]));

    const enrollMap: Record<string, EnrollmentDetail[]> = {};
    enrollments.forEach((e) => {
      if (!enrollMap[e.user_id]) enrollMap[e.user_id] = [];
      enrollMap[e.user_id].push({
        course_id: e.course_id,
        course_title: e.courses?.title || "كورس محذوف",
        progress_percentage: e.progress_percentage || 0,
        completed: !!e.completed,
        enrolled_at: e.enrolled_at,
        last_lesson_id: e.last_lesson_id,
        last_lesson_title: e.last_lesson_id ? lessonTitleMap[e.last_lesson_id] : undefined,
      });
    });

    const paidMap: Record<string, number> = {};
    (payments as PaymentRow[]).forEach((p) => {
      paidMap[p.user_id] = (paidMap[p.user_id] || 0) + Number(p.amount || 0);
    });

    const lastActivityMap: Record<string, string> = {};
    progress.forEach((p) => {
      const t = p.last_watched_at;
      if (!lastActivityMap[p.user_id] || t > lastActivityMap[p.user_id]) {
        lastActivityMap[p.user_id] = t;
      }
    });

    const acceptedTeacherByUserId = new Map(
      acceptedTeacherApplications
        .filter((teacher) => teacher.instructor_user_id)
        .map((teacher) => [teacher.instructor_user_id!, teacher])
    );
    const profilesByUserId = new Map<
      string,
      (typeof profiles)[number] & { teacher_application_id?: string | null; specialization?: string | null }
    >(
      profiles.map((profile) => {
        const matchedTeacher = acceptedTeacherByUserId.get(profile.user_id);
        return [
          profile.user_id,
          matchedTeacher
            ? {
                ...profile,
                user_type: "instructor",
                teacher_application_id: matchedTeacher.id,
                specialization: matchedTeacher.specialization || matchedTeacher.teaching_subject || null,
              }
            : profile,
        ];
      })
    );

    const teachersWithoutUserId: ((typeof profiles)[number] & {
      teacher_application_id?: string | null;
      specialization?: string | null;
    })[] = [];
    for (const teacher of acceptedTeacherApplications) {
      const userId = teacher.instructor_user_id;
      const teacherEntry = {
        id: userId || `teacher-${teacher.id}`,
        user_id: userId || "",
        full_name: teacher.full_name,
        education_level: teacher.education_level,
        user_type: "instructor",
        age: null,
        phone: teacher.phone,
        country: teacher.country,
        avatar_url: teacher.profile_image_url,
        created_at: teacher.created_at,
        teacher_application_id: teacher.id,
        specialization: teacher.specialization || teacher.teaching_subject || null,
      };

      if (!userId) {
        teachersWithoutUserId.push(teacherEntry);
        continue;
      }
      if (profilesByUserId.has(userId)) continue;

      profilesByUserId.set(userId, teacherEntry);
    }

    setStudents(
      [...profilesByUserId.values(), ...teachersWithoutUserId].map((p) => {
        const enrolls = enrollMap[p.user_id] || [];
        const avgProgress =
          enrolls.length > 0
            ? Math.round(enrolls.reduce((a, e) => a + e.progress_percentage, 0) / enrolls.length)
            : 0;
        return {
          ...p,
          enrollmentCount: enrolls.length,
          enrolledCourses: enrolls,
          totalPaid: paidMap[p.user_id] || 0,
          avgProgress,
          lastActivity: lastActivityMap[p.user_id] || null,
        };
      })
    );
    setAllCourses((coursesRes.data || []) as { id: string; title: string }[]);
    setApprovedTeachers((teachersRes.data || []) as TeacherOptionForSession[]);
    setTeacherLinks((linksRes.data || []) as TeacherStudentLink[]);
    const lookupError = [coursesRes, teachersRes, linksRes].find((r) => r.error)?.error;
    if (lookupError) toast.error("تعذر تحميل بعض بيانات الطلاب", { description: lookupError.message });
    } catch (err) {
      toast.error("تعذر تحميل الطلاب", { description: err instanceof Error ? err.message : "حدث خطأ غير متوقع" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const teacherNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of approvedTeachers) map[t.id] = t.full_name;
    return map;
  }, [approvedTeachers]);

  const linksByStudent = useMemo(() => {
    const map: Record<string, TeacherStudentLink[]> = {};
    for (const link of teacherLinks) {
      if (!map[link.student_user_id]) map[link.student_user_id] = [];
      map[link.student_user_id].push(link);
    }
    return map;
  }, [teacherLinks]);

  const handleQuickLinkTeacher = async (student: Student, nextTeacherId: string) => {
    setLinkingStudentId(student.user_id);
    const currentLinks = linksByStudent[student.user_id] || [];
    const primaryLink = currentLinks[0];

    if (!nextTeacherId) {
      if (primaryLink) {
        const { error } = await supabase.from("teacher_students").delete().eq("id", primaryLink.id);
        if (error) {
          toast.error("تعذّر فك الربط", { description: error.message });
        } else {
          setTeacherLinks((prev) => prev.filter((l) => l.id !== primaryLink.id));
          toast.success(`تم فك ربط "${student.full_name}" بالمعلم`);
        }
      }
      setLinkingStudentId(null);
      return;
    }

    if (primaryLink && primaryLink.teacher_id === nextTeacherId) {
      setLinkingStudentId(null);
      return;
    }

    const teacherName = teacherNameMap[nextTeacherId] || "المعلم";
    const teacherObj = approvedTeachers.find((t) => t.id === nextTeacherId);

    const notifyTeacherLinked = async () => {
      if (!teacherObj?.instructor_user_id) return;
      await supabase.from("user_notifications").insert({
        user_id: teacherObj.instructor_user_id,
        title: "👨‍🎓 تم ربط طالب جديد بك",
        message: `تم ربط الطالب "${student.full_name}" بحسابك لمتابعته وجدولة الحصص المباشرة.`,
        link: "/instructor/students",
      });
    };

    if (primaryLink) {
      const { data, error } = await supabase
        .from("teacher_students")
        .update({ teacher_id: nextTeacherId, updated_at: new Date().toISOString() })
        .eq("id", primaryLink.id)
        .select("id, teacher_id, student_user_id, subject, status")
        .single();

      if (error) {
        toast.error("تعذّر تغيير المعلم", { description: error.message });
      } else if (data) {
        await supabase
          .from("student_scheduled_sessions")
          .update({ teacher_id: nextTeacherId })
          .eq("link_id", primaryLink.id);
        setTeacherLinks((prev) => prev.map((l) => (l.id === primaryLink.id ? (data as TeacherStudentLink) : l)));
        await notifyTeacherLinked();
        toast.success(`تم ربط "${student.full_name}" بالمعلم ${teacherName}`);
      }
    } else {
      const { data: userData } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("teacher_students")
        .insert({
          teacher_id: nextTeacherId,
          student_user_id: student.user_id,
          assigned_by: userData.user?.id || null,
          status: "active",
        })
        .select("id, teacher_id, student_user_id, subject, status")
        .single();

      if (error) {
        toast.error("تعذّر ربط الطالب بالمعلم", { description: error.message });
      } else if (data) {
        setTeacherLinks((prev) => [...prev, data as TeacherStudentLink]);
        await notifyTeacherLinked();
        toast.success(`تم ربط "${student.full_name}" بالمعلم ${teacherName}`);
      }
    }

    setLinkingStudentId(null);
  };

  const handleDelete = async (s: Student) => {
    if (!s.user_id) {
      toast.error("لا يوجد حساب دخول لحذفه", { description: "يمكنك إدارة هذا المعلم من صفحة المعلمين." });
      return;
    }
    if (!confirm(`هل أنت متأكد من حذف "${s.full_name}"؟ سيتم حذف الحساب وكل بياناته نهائياً. لا يمكن التراجع.`)) return;
    const { data, error } = await invokeAdminFunction<{ success?: boolean; error?: string }>(
      "admin-delete-user",
      { targetUserId: s.user_id },
    );
    if (error || !data?.success) {
      toast.error("تعذّر حذف المستخدم", {
        description: await extractFunctionErrorMessage(error, data, "حدث خطأ غير متوقع. حاول مرة أخرى، وإذا تكرر الخطأ راجع سجلات الدالة في Supabase."),
      });
      return;
    }
    toast.success(`تم حذف "${s.full_name}"`);
    setSelected(null);
    void load();
  };

  const filtered = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const sLinks = linksByStudent[s.user_id] || [];
      const linkedTeacherName = sLinks[0] ? teacherNameMap[sLinks[0].teacher_id] || "" : "";

      const matchSearch =
        !q ||
        s.full_name.toLowerCase().includes(q) ||
        s.education_level?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q) ||
        linkedTeacherName.toLowerCase().includes(q);
      const matchType =
        filterType === "all" ||
        (filterType === "teacher" ? isTeacherType(s.user_type) : s.user_type === filterType);
      const matchActivity =
        filterActivity === "all" ||
        (filterActivity === "active" && s.lastActivity && new Date(s.lastActivity).getTime() > weekAgo) ||
        (filterActivity === "inactive" && (!s.lastActivity || new Date(s.lastActivity).getTime() <= weekAgo));
      const matchCourse = filterCourse === "all" || s.enrolledCourses.some((e) => e.course_id === filterCourse);
      const matchTeacher =
        filterTeacher === "all" ||
        (filterTeacher === "unlinked" && sLinks.length === 0) ||
        sLinks.some((l) => l.teacher_id === filterTeacher);

      return matchSearch && matchType && matchActivity && matchCourse && matchTeacher;
    });
  }, [students, search, filterType, filterActivity, filterCourse, filterTeacher, linksByStudent, teacherNameMap]);

  const stats = useMemo(
    () => ({
      total: students.length,
      students: students.filter((s) => s.user_type === "student").length,
      teachers: students.filter((s) => isTeacherType(s.user_type)).length,
      parents: students.filter((s) => s.user_type === "parent").length,
    }),
    [students]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-background to-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-primary/15 p-2.5 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">إدارة الطلاب والمستخدمين</h1>
              <p className="text-sm text-muted-foreground">
                إضافة طلاب جدد بحسابات دخول، ربطهم بالمعلمين، ومتابعة تقدمهم في الكورسات
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ms-1 ${loading ? "animate-spin" : ""}`} />
              تحديث
            </Button>
            <Button type="button" variant="hero" size="sm" onClick={() => setAddModalOpen(true)}>
              <UserPlus className="h-4 w-4 ms-1" />
              إضافة طالب جديد
            </Button>
          </div>
        </div>
      </div>

      {/* Clickable Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(
          [
            { key: "all", label: "إجمالي المستخدمين", value: stats.total, tone: "bg-card border-border text-foreground" },
            { key: "student", label: "الطلاب", value: stats.students, tone: "bg-primary/10 border-primary/20 text-primary" },
            { key: "teacher", label: "المعلمون", value: stats.teachers, tone: "bg-sky-500/10 border-sky-500/20 text-sky-700" },
            { key: "parent", label: "أولياء الأمور", value: stats.parents, tone: "bg-emerald-500/10 border-emerald-500/20 text-emerald-700" },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilterType(item.key)}
            className={`rounded-2xl border p-4 text-right transition ${item.tone} ${
              filterType === item.key ? "ring-2 ring-primary/40 shadow-sm" : "opacity-90 hover:opacity-100"
            }`}
          >
            <div className="text-xs font-medium opacity-80 mb-1">{item.label}</div>
            <div className="text-2xl font-extrabold">{item.value}</div>
          </button>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-2xl border border-border bg-card p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              placeholder="بحث بالاسم، المرحلة، الجوال، أو اسم المعلم..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 h-9"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={filterTeacher}
              onChange={(e) => setFilterTeacher(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
            >
              <option value="all">كل المعلمين</option>
              <option value="unlinked">غير مرتبط بمعلم</option>
              {approvedTeachers.map((t) => (
                <option key={t.id} value={t.id}>
                  المعلم: {t.full_name}
                </option>
              ))}
            </select>

            <select
              value={filterActivity}
              onChange={(e) => setFilterActivity(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
            >
              <option value="all">كل النشاط</option>
              <option value="active">نشط (آخر أسبوع)</option>
              <option value="inactive">غير نشط</option>
            </select>

            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
            >
              <option value="all">كل الكورسات</option>
              {allCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/50">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `الكل (${stats.total})` },
                { id: "student", label: `طلاب (${stats.students})` },
                { id: "teacher", label: `معلمون (${stats.teachers})` },
                { id: "parent", label: `أولياء أمور (${stats.parents})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filterType === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-muted-foreground font-medium">
            النتائج المعروضة: {filtered.length}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الطالب / المستخدم</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">ربط بمعلم</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">النوع</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground hidden md:table-cell">المرحلة أو التخصص</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الكورسات والتقدم</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground hidden lg:table-cell">آخر نشاط</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground hidden sm:table-cell">المدفوع</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-6">
                    <div className="space-y-3">
                      <Skeleton className="h-12 rounded-xl" />
                      <Skeleton className="h-12 rounded-xl" />
                      <Skeleton className="h-12 rounded-xl" />
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-muted-foreground">
                    لا توجد نتائج مطابقة للبحث أو التصفيات الحالية.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const sLinks = linksByStudent[s.user_id] || [];
                  const primaryTeacherId = sLinks[0]?.teacher_id || "";

                  return (
                    <tr key={s.id} className="border-b border-border/70 hover:bg-muted/30 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          {s.avatar_url ? (
                            <img
                              src={s.avatar_url}
                              alt={s.full_name}
                              className="w-9 h-9 rounded-full object-cover border border-border shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full gradient-hero flex items-center justify-center text-primary-foreground text-sm font-bold shrink-0">
                              {s.full_name?.[0] || "؟"}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">{s.full_name || "بدون اسم"}</div>
                            {s.phone && (
                              <div className="text-[11px] text-muted-foreground" dir="ltr">
                                {s.phone}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5 min-w-[200px]">
                        {s.user_type === "student" ? (
                          <select
                            value={primaryTeacherId}
                            disabled={linkingStudentId === s.user_id}
                            onChange={(e) => void handleQuickLinkTeacher(s, e.target.value)}
                            className={`h-8 w-full rounded-lg border px-2 text-xs font-medium transition ${
                              primaryTeacherId
                                ? "border-primary/40 bg-primary/5 text-primary"
                                : "border-input bg-background text-muted-foreground"
                            }`}
                          >
                            <option value="">— اختر معلم للربط —</option>
                            {approvedTeachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.full_name} ({t.teaching_subject || t.specialization})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="p-3.5">
                        <span
                          className={`inline-flex text-xs px-2.5 py-0.5 rounded-full border font-medium ${
                            userTypeColor[s.user_type] || "bg-muted text-muted-foreground border-border"
                          }`}
                        >
                          {userTypeLabel[s.user_type] || s.user_type}
                        </span>
                      </td>

                      <td className="p-3.5 hidden md:table-cell text-muted-foreground text-xs">
                        {isTeacherType(s.user_type)
                          ? s.specialization || s.education_level || "—"
                          : s.education_level || "—"}
                      </td>

                      <td className="p-3.5 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-bold text-foreground">
                            {s.enrollmentCount}
                          </span>
                          {s.enrollmentCount > 0 ? (
                            <>
                              <Progress value={s.avgProgress} className="h-1.5 flex-1" />
                              <span className="text-xs font-bold text-foreground w-9 text-end">{s.avgProgress}%</span>
                            </>
                          ) : (
                            <span className="text-xs text-muted-foreground">لا يوجد</span>
                          )}
                        </div>
                      </td>

                      <td className="p-3.5 hidden lg:table-cell text-muted-foreground text-xs">
                        {s.lastActivity ? new Date(s.lastActivity).toLocaleDateString("ar-EG") : "—"}
                      </td>

                      <td className="p-3.5 hidden sm:table-cell font-semibold text-emerald-600">
                        {s.totalPaid > 0 ? formatPrice(s.totalPaid) : "—"}
                      </td>

                      <td className="p-3.5">
                        <div className="flex items-center gap-1">
                          {s.user_type === "student" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setScheduleStudent(s)}
                              title="جدولة حصة مباشرة"
                              className="h-8 text-xs gap-1 border-primary/30 text-primary hover:bg-primary/5"
                            >
                              <Video className="h-3.5 w-3.5" />
                              حصة مباشرة
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => setSelected(s)} title="عرض التفاصيل">
                            <Eye className="h-4 w-4 text-primary" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingUser(s)}
                            title="تعديل بيانات المستخدم"
                          >
                            <Pencil className="h-4 w-4 text-primary" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleDelete(s)}
                            className="text-destructive hover:text-destructive"
                            title="حذف الحساب"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Student Modal */}
      <AddStudentModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreated={load}
        approvedTeachers={approvedTeachers}
      />
      <EditUserModal user={editingUser} onClose={() => setEditingUser(null)} onSaved={load} />

      {/* Schedule Student Live Session Modal */}
      <ScheduleStudentSessionModal
        open={Boolean(scheduleStudent)}
        onClose={() => setScheduleStudent(null)}
        student={scheduleStudent}
        linkedTeacherId={(scheduleStudent && (linksByStudent[scheduleStudent.user_id] || [])[0]?.teacher_id) || ""}
        linkedLinkId={(scheduleStudent && (linksByStudent[scheduleStudent.user_id] || [])[0]?.id) || undefined}
        approvedTeachers={approvedTeachers}
        onScheduled={load}
      />

      {/* Student Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 rounded-2xl border border-border max-w-2xl w-full p-6 shadow-2xl my-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full gradient-hero flex items-center justify-center text-primary-foreground text-lg font-bold">
                  {selected.full_name?.[0] || "؟"}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">{selected.full_name}</h2>
                  <span
                    className={`inline-flex text-xs px-2.5 py-0.5 rounded-full border font-medium ${
                      userTypeColor[selected.user_type] || "bg-muted border-border"
                    }`}
                  >
                    {userTypeLabel[selected.user_type] || selected.user_type}
                  </span>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
                ✕
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-muted/60 rounded-xl p-3 text-center border border-border">
                <div className="text-[11px] text-muted-foreground mb-0.5">السن</div>
                <div className="font-bold text-foreground text-sm">{selected.age || "—"}</div>
              </div>
              <div className="bg-muted/60 rounded-xl p-3 text-center border border-border">
                <div className="text-[11px] text-muted-foreground mb-0.5">المرحلة</div>
                <div className="font-bold text-foreground text-xs truncate">{selected.education_level || "—"}</div>
              </div>
              <div className="bg-emerald-500/10 rounded-xl p-3 text-center border border-emerald-500/20">
                <div className="text-[11px] text-emerald-700 mb-0.5">المدفوع</div>
                <div className="font-bold text-emerald-700 text-sm" dir="ltr">
                  {formatPrice(selected.totalPaid)}
                </div>
              </div>
              <div className="bg-primary/10 rounded-xl p-3 text-center border border-primary/20">
                <div className="text-[11px] text-primary mb-0.5">آخر نشاط</div>
                <div className="font-bold text-primary text-xs">
                  {selected.lastActivity ? new Date(selected.lastActivity).toLocaleDateString("ar-EG") : "لم يبدأ"}
                </div>
              </div>
            </div>

            {selected.phone && (
              <div className="bg-muted/40 rounded-xl p-3 border border-border">
                <div className="text-xs text-muted-foreground mb-1">رقم الجوال</div>
                <div className="font-medium text-foreground text-sm" dir="ltr">
                  {selected.phone}
                </div>
              </div>
            )}

            {selected.user_type === "student" && (
              <div className="bg-muted/40 rounded-xl p-3.5 border border-border space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                  <Link2 className="h-4 w-4 text-primary" />
                  المعلم المرتبط
                </div>
                <select
                  value={(linksByStudent[selected.user_id] || [])[0]?.teacher_id || ""}
                  disabled={linkingStudentId === selected.user_id}
                  onChange={(e) => void handleQuickLinkTeacher(selected, e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">— بدون معلم مرتبط —</option>
                  {approvedTeachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.teaching_subject || t.specialization})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <div className="text-sm font-bold text-foreground mb-2">📚 الكورسات ({selected.enrollmentCount})</div>
              {selected.enrolledCourses.length === 0 ? (
                <div className="text-sm text-muted-foreground bg-muted/40 rounded-xl p-4 text-center border border-border">
                  لا توجد كورسات مسجَّلة
                </div>
              ) : (
                <ul className="space-y-2 max-h-64 overflow-y-auto">
                  {selected.enrolledCourses.map((e) => (
                    <li key={e.course_id} className="bg-muted/40 rounded-xl p-3 border border-border">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-foreground text-sm truncate">{e.course_title}</div>
                          {e.last_lesson_title && (
                            <div className="text-[11px] text-muted-foreground truncate">
                              آخر درس: {e.last_lesson_title}
                            </div>
                          )}
                        </div>
                        {e.completed && (
                          <span className="text-[10px] bg-emerald-500/15 text-emerald-700 px-2 py-0.5 rounded-full font-bold whitespace-nowrap">
                            مكتمل
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={e.progress_percentage} className="h-1.5 flex-1" />
                        <span className="text-xs font-bold text-foreground w-10 text-end">
                          {e.progress_percentage}%
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex gap-2 pt-3 border-t border-border">
              <Button
                variant="hero"
                className="flex-1"
                onClick={() => {
                  setEditingUser(selected);
                  setSelected(null);
                }}
              >
                <Pencil className="h-4 w-4 ms-1" />
                تعديل البيانات
              </Button>
              <Button variant="destructive" className="flex-1" onClick={() => void handleDelete(selected)}>
                <Trash2 className="h-4 w-4 ms-1" />
                حذف الحساب
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => setSelected(null)}>
                إغلاق
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
