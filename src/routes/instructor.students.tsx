import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { GraduationCap, Search, Save, RefreshCw, MessageCircle, Calendar, Video, BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { TeacherAvatar } from "@/components/admin/teachers/FormFields";
import { TeacherStudentChat } from "@/components/chat/TeacherStudentChat";
import { htmlQuizSectionLabels, isHtmlQuizSectionId } from "@/lib/htmlQuizAttempts";

export const Route = createFileRoute("/instructor/students")({
  head: () => ({ meta: [{ title: "طلابي المرتبطون — لوحة المدرس" }] }),
  component: InstructorStudentsPage,
});

interface LinkedStudentView {
  id: string;
  student_user_id: string;
  subject: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  student_name: string;
  student_avatar: string | null;
  education_level: string | null;
  country: string | null;
  phone: string | null;
}

interface InstructorScheduledSession {
  id: string;
  student_user_id: string;
  title: string;
  session_date: string;
  session_time: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_url: string;
  meeting_platform: string;
  student_name: string;
}

interface StudentQuizAttemptView {
  id: string;
  user_id: string;
  html_quiz_record_id: string;
  html_quiz_id: string;
  quiz_title: string;
  attempt_number: number;
  score: number;
  total: number;
  percentage: number;
  created_at: string;
}

interface StudentCourseProgressView {
  student_user_id: string;
  course_id: string;
  course_title: string;
  lesson_id: string;
  lesson_title: string;
  lesson_completed: boolean;
  completed_lessons: number;
  total_lessons: number;
  lesson_completion_percentage: number;
}

const statusMap: Record<string, { label: string; cls: string }> = {
  active: { label: "نشط", cls: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" },
  paused: { label: "متوقف مؤقتاً", cls: "bg-amber-500/10 text-amber-700 border-amber-500/20" },
  completed: { label: "مكتمل", cls: "bg-sky-500/10 text-sky-700 border-sky-500/20" },
};

function InstructorStudentsPage() {
  const [rows, setRows] = useState<LinkedStudentView[]>([]);
  const [scheduledSessions, setScheduledSessions] = useState<InstructorScheduledSession[]>([]);
  const [studentAttempts, setStudentAttempts] = useState<StudentQuizAttemptView[]>([]);
  const [studentCourseProgress, setStudentCourseProgress] = useState<StudentCourseProgressView[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "paused" | "completed">("all");
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [activeChatStudent, setActiveChatStudent] = useState<LinkedStudentView | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) {
      setRows([]);
      setLoading(false);
      return;
    }

    const { data: teacherApps } = await supabase
      .from("teacher_applications")
      .select("id")
      .eq("instructor_user_id", uid);

    const teacherIds = (teacherApps || []).map((t) => t.id);
    if (teacherIds.length === 0) {
      setRows([]);
      setStudentAttempts([]);
      setStudentCourseProgress([]);
      setLoading(false);
      return;
    }

    const { data: links, error } = await supabase
      .from("teacher_students")
      .select("id,student_user_id,subject,notes,status,created_at")
      .in("teacher_id", teacherIds)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("تعذّر تحميل قائمة الطلاب", { description: error.message });
      setRows([]);
      setLoading(false);
      return;
    }

    const linkRows = links || [];
    const studentIds = Array.from(new Set(linkRows.map((l) => l.student_user_id)));

    const profileMap = new Map<
      string,
      { full_name: string; avatar_url: string | null; education_level: string | null; country: string | null; phone: string | null }
    >();

    if (studentIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id,full_name,avatar_url,education_level,country,phone")
        .in("user_id", studentIds);

      for (const p of profiles || []) {
        profileMap.set(p.user_id, p);
      }
    }

    const mapped: LinkedStudentView[] = linkRows.map((link) => {
      const profile = profileMap.get(link.student_user_id);
      return {
        ...link,
        student_name: profile?.full_name || "طالب",
        student_avatar: profile?.avatar_url || null,
        education_level: profile?.education_level || null,
        country: profile?.country || null,
        phone: profile?.phone || null,
      };
    });

    const { data: sessionRows } = await supabase
      .from("student_scheduled_sessions")
      .select("id, student_user_id, title, session_date, session_time, scheduled_at, duration_minutes, meeting_url, meeting_platform")
      .in("teacher_id", teacherIds)
      .eq("status", "scheduled")
      .gte("scheduled_at", new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(12);

    setScheduledSessions(
      (sessionRows || []).map((s) => ({
        ...s,
        student_name: profileMap.get(s.student_user_id)?.full_name || "طالب",
      }))
    );

    if (studentIds.length > 0) {
      const { data: progressRows, error: progressError } = await supabase.rpc(
        "get_linked_student_course_progress",
        { _student_user_ids: studentIds }
      );
      if (progressError) {
        toast.error("تعذّر تحميل تقدم الطلاب في الدروس", { description: progressError.message });
        setStudentCourseProgress([]);
      } else {
        setStudentCourseProgress((progressRows || []) as StudentCourseProgressView[]);
      }

      const { data: attemptRows, error: attemptsError } = await supabase
        .from("quiz_attempts")
        .select("id, user_id, html_quiz_record_id, html_quiz_id, attempt_number, score, total, percentage, created_at")
        .in("user_id", studentIds)
        .not("html_quiz_id", "is", null)
        .order("created_at", { ascending: false });

      if (attemptsError) {
        toast.error("تعذّر تحميل نتائج الطلاب", { description: attemptsError.message });
      }

      const quizIds = Array.from(
        new Set((attemptRows || []).map((a) => a.html_quiz_record_id).filter((id): id is string => !!id))
      );
      const quizTitleMap: Record<string, string> = {};
      if (quizIds.length > 0) {
        const { data: qRows, error: quizTitlesError } = await supabase
          .from("html_quizzes")
          .select("id, title")
          .in("id", quizIds);
        if (quizTitlesError) {
          toast.error("تعذّر تحميل أسماء الاختبارات", { description: quizTitlesError.message });
        }
        for (const q of qRows || []) quizTitleMap[q.id] = q.title;
      }

      setStudentAttempts(
        (attemptRows || []).map((a) => ({
          id: a.id,
          user_id: a.user_id,
          html_quiz_record_id: a.html_quiz_record_id || "",
          html_quiz_id: a.html_quiz_id || "",
          attempt_number: a.attempt_number,
          score: a.score,
          total: a.total,
          percentage: a.percentage,
          created_at: a.created_at,
          quiz_title: `${quizTitleMap[a.html_quiz_record_id || ""] || "اختبار تفاعلي"} — ${
            isHtmlQuizSectionId(a.html_quiz_id) ? htmlQuizSectionLabels[a.html_quiz_id] : "نتيجة اختبار"
          }`,
        }))
      );
    } else {
      setStudentAttempts([]);
      setStudentCourseProgress([]);
    }

    setRows(mapped);
    const drafts: Record<string, string> = {};
    for (const r of mapped) drafts[r.id] = r.notes || "";
    setNotesDraft(drafts);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.student_name.toLowerCase().includes(q) ||
        r.subject?.toLowerCase().includes(q) ||
        r.education_level?.toLowerCase().includes(q)
      );
    });
  }, [rows, searchQuery, statusFilter]);

  const stats = useMemo(
    () => ({
      total: rows.length,
      active: rows.filter((r) => r.status === "active").length,
      sessions: scheduledSessions.length,
      attempts: studentAttempts.length,
    }),
    [rows, scheduledSessions.length, studentAttempts.length]
  );

  const quizAverages = useMemo(() => {
    const map = new Map<string, { quizTitle: string; totalPct: number; count: number }>();
    for (const a of studentAttempts) {
      const key = `${a.html_quiz_record_id}:${a.html_quiz_id}`;
      const cur = map.get(key) || { quizTitle: a.quiz_title, totalPct: 0, count: 0 };
      cur.totalPct += a.percentage;
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.entries()).map(([quizId, v]) => ({
      quizId,
      quizTitle: v.quizTitle,
      avgPct: Math.round(v.totalPct / v.count),
      attemptsCount: v.count,
    }));
  }, [studentAttempts]);

  const handleSaveNotes = async (linkId: string) => {
    setSavingId(linkId);
    const { error } = await supabase
      .from("teacher_students")
      .update({ notes: notesDraft[linkId] || null, updated_at: new Date().toISOString() })
      .eq("id", linkId);

    if (error) {
      toast.error("تعذّر حفظ الملاحظات", { description: error.message });
    } else {
      toast.success("تم حفظ ملاحظات الطالب");
      setRows((prev) => prev.map((r) => (r.id === linkId ? { ...r, notes: notesDraft[linkId] || null } : r)));
    }
    setSavingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-primary/10 p-2.5 text-primary">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">طلابي المرتبطون</h1>
            <p className="text-sm text-muted-foreground">الطلاب المسندون إليك من إدارة المنصة لمتابعتهم</p>
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ms-1 ${loading ? "animate-spin" : ""}`} />
          تحديث
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="text-xs text-muted-foreground">إجمالي طلابك</div>
          <div className="text-xl font-bold text-foreground mt-1">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5">
          <div className="text-xs text-emerald-700 dark:text-emerald-400">طلاب نشطون</div>
          <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">{stats.active}</div>
        </div>
        <div className="rounded-xl border border-primary/20 bg-primary/10 p-3.5">
          <div className="text-xs text-primary">حصص مجدولة</div>
          <div className="text-xl font-bold text-primary mt-1">{stats.sessions}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="text-xs text-muted-foreground">محاولات الاختبارات</div>
          <div className="text-xl font-bold text-foreground mt-1">{stats.attempts}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الطالب أو المادة..."
            className="pr-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: `الكل (${rows.length})` },
            { id: "active", label: "نشط" },
            { id: "paused", label: "متوقف مؤقتاً" },
            { id: "completed", label: "مكتمل" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {!loading && scheduledSessions.length > 0 && (
        <section className="rounded-2xl border border-primary/25 bg-card p-5 space-y-3">
          <h2 className="font-bold text-foreground flex items-center gap-2 text-base">
            <Video className="h-5 w-5 text-primary" />
            الحصص المباشرة المجدولة مع طلابك ({scheduledSessions.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {scheduledSessions.map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-foreground truncate">{s.title}</p>
                    <p className="text-xs text-muted-foreground truncate">الطالب: {s.student_name}</p>
                  </div>
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary uppercase shrink-0">
                    {s.meeting_platform}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(s.scheduled_at).toLocaleDateString("ar-EG", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    • {s.session_time}
                  </span>
                  <a href={s.meeting_url} target="_blank" rel="noopener noreferrer">
                    <Button type="button" variant="hero" size="sm" className="h-7 text-xs px-3">
                      دخول الحصة
                    </Button>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {!loading && quizAverages.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h2 className="font-bold text-foreground flex items-center gap-2 text-base">
            <BarChart3 className="h-5 w-5 text-primary" />
            متوسط درجات الاختبارات التفاعلية
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quizAverages.map((q) => (
              <div key={q.quizId} className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1.5">
                <p className="font-bold text-sm text-foreground truncate">{q.quizTitle}</p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{q.attemptsCount} محاولة</span>
                  <span className="font-bold text-primary">المتوسط: {q.avgPct}%</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
          لا يوجد طلاب مرتبطون بحسابك حالياً.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const st = statusMap[item.status] || statusMap.active;
            return (
              <div key={item.id} className="rounded-2xl border border-border bg-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <TeacherAvatar name={item.student_name} imageUrl={item.student_avatar} size="lg" />
                    <div>
                      <h2 className="font-bold text-foreground">{item.student_name}</h2>
                      <p className="text-xs text-muted-foreground">
                        {item.education_level || "طالب"}
                        {item.country ? ` • ${item.country}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>
                    {st.label}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {item.subject && (
                    <span className="rounded-md bg-primary/10 px-2.5 py-1 font-medium text-primary">
                      المادة: {item.subject}
                    </span>
                  )}
                  {item.phone && (
                    <span className="rounded-md bg-muted px-2.5 py-1 text-muted-foreground" dir="ltr">
                      {item.phone}
                    </span>
                  )}
                </div>

                {(() => {
                  const sessionsForStudent = scheduledSessions.filter(
                    (s) => s.student_user_id === item.student_user_id
                  );
                  if (sessionsForStudent.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 space-y-2">
                      <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5" />
                        الحصص المباشرة المجدولة ({sessionsForStudent.length})
                      </p>
                      <div className="space-y-1.5">
                        {sessionsForStudent.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-background/80 px-2.5 py-2 text-xs border border-border/60"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground truncate">{s.title}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {new Date(s.scheduled_at).toLocaleDateString("ar-EG", {
                                  weekday: "short",
                                  day: "numeric",
                                  month: "short",
                                })}{" "}
                                • {s.session_time} ({s.duration_minutes} د)
                              </p>
                            </div>
                            <a href={s.meeting_url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                              <Button type="button" size="sm" variant="hero" className="h-7 text-[11px] px-2.5">
                                دخول
                              </Button>
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const attemptsForStudent = studentAttempts.filter((a) => a.user_id === item.student_user_id);
                  if (attemptsForStudent.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-1.5">
                      <p className="text-xs font-bold text-foreground">
                        📊 محاولات الاختبارات ({attemptsForStudent.length})
                      </p>
                      <div className="space-y-1 max-h-28 overflow-y-auto">
                        {attemptsForStudent.map((a) => (
                          <div key={a.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate text-muted-foreground">
                              {a.quiz_title} (م{a.attempt_number}) ·{" "}
                              {new Date(a.created_at).toLocaleDateString("ar-EG", { day: "numeric", month: "short" })}
                            </span>
                            <span className="font-bold text-primary shrink-0" dir="ltr">
                              {a.score}/{a.total} ({a.percentage}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const rowsForStudent = studentCourseProgress.filter(
                    (progress) => progress.student_user_id === item.student_user_id
                  );
                  if (rowsForStudent.length === 0) return null;

                  const courses = new Map<string, StudentCourseProgressView[]>();
                  for (const progress of rowsForStudent) {
                    const courseRows = courses.get(progress.course_id) || [];
                    courseRows.push(progress);
                    courses.set(progress.course_id, courseRows);
                  }

                  return (
                    <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-3">
                      <p className="text-xs font-bold text-foreground">📚 إكمال الدروس</p>
                      {Array.from(courses.values()).map((courseRows) => {
                        const first = courseRows[0];
                        return (
                          <div key={first.course_id} className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-foreground truncate">{first.course_title}</span>
                              <span className="shrink-0 text-muted-foreground">
                                {first.completed_lessons}/{first.total_lessons} · {first.lesson_completion_percentage}%
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-background">
                              <div
                                className="h-full bg-primary transition-all"
                                style={{ width: `${first.lesson_completion_percentage}%` }}
                              />
                            </div>
                            <div className="space-y-1">
                              {courseRows.map((progress) => (
                                <div key={progress.lesson_id} className="flex items-center gap-2 text-[11px]">
                                  <span className={progress.lesson_completed ? "text-emerald-600" : "text-muted-foreground"}>
                                    {progress.lesson_completed ? "✓" : "○"}
                                  </span>
                                  <span className={progress.lesson_completed ? "text-foreground" : "text-muted-foreground"}>
                                    {progress.lesson_title}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground/80">ملاحظات المتابعة</label>
                  <Textarea
                    value={notesDraft[item.id] ?? ""}
                    onChange={(e) => setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    rows={2}
                    placeholder="سجّل ملاحظاتك حول تقدم الطالب..."
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="hero"
                      onClick={() => setActiveChatStudent(item)}
                    >
                      <MessageCircle className="h-3.5 w-3.5 ms-1" />
                      محادثة الطالب
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={savingId === item.id}
                      onClick={() => void handleSaveNotes(item.id)}
                    >
                      <Save className="h-3.5 w-3.5 ms-1" />
                      {savingId === item.id ? "جاري الحفظ..." : "حفظ الملاحظات"}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeChatStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setActiveChatStudent(null)}
        >
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <TeacherStudentChat
              linkId={activeChatStudent.id}
              title={`محادثة مع ${activeChatStudent.student_name}`}
              subtitle={activeChatStudent.subject || activeChatStudent.education_level || undefined}
              viewerRole="teacher"
              onClose={() => setActiveChatStudent(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
