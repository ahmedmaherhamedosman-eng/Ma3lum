import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Calendar, Clock, ExternalLink, MessageSquare, Plus, Trash2, Video, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

export interface TeacherOptionForSession {
  id: string;
  full_name: string;
  specialization: string;
  teaching_subject: string;
  phone?: string | null;
  instructor_user_id?: string | null;
}

interface ScheduledSessionRow {
  id: string;
  teacher_id: string;
  title: string;
  session_date: string;
  session_time: string;
  scheduled_at: string;
  duration_minutes: number;
  meeting_url: string;
  meeting_platform: string;
  status: string;
}

interface ScheduleStudentSessionModalProps {
  open: boolean;
  onClose: () => void;
  student: {
    user_id: string;
    full_name: string;
    phone: string | null;
  } | null;
  linkedTeacherId: string;
  linkedLinkId?: string;
  approvedTeachers: TeacherOptionForSession[];
  onScheduled?: () => Promise<void> | void;
}

const WEEKDAYS = [
  { day: 6, label: "السبت" },
  { day: 0, label: "الأحد" },
  { day: 1, label: "الإثنين" },
  { day: 2, label: "الثلاثاء" },
  { day: 3, label: "الأربعاء" },
  { day: 4, label: "الخميس" },
  { day: 5, label: "الجمعة" },
];

function cleanPhoneForWhatsApp(phone: string | null | undefined): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "");
}

function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const cleaned = cleanPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return cleaned ? `https://wa.me/${cleaned}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function ScheduleStudentSessionModal({
  open,
  onClose,
  student,
  linkedTeacherId,
  linkedLinkId,
  approvedTeachers,
  onScheduled,
}: ScheduleStudentSessionModalProps) {
  const [sessions, setSessions] = useState<ScheduledSessionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [teacherId, setTeacherId] = useState(linkedTeacherId);
  const [title, setTitle] = useState("حصة مباشرة");
  const [scheduleMode, setScheduleMode] = useState<"single" | "weekly">("single");
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([6, 2]);
  const [weeksCount, setWeeksCount] = useState("4");
  const [sessionTime, setSessionTime] = useState("17:00");
  const [durationMinutes, setDurationMinutes] = useState("60");
  const [platform, setPlatform] = useState<"zoom" | "meet" | "other">("zoom");
  const [meetingUrl, setMeetingUrl] = useState("");

  useEffect(() => {
    setTeacherId(linkedTeacherId);
  }, [linkedTeacherId, student?.user_id]);

  const loadSessions = useCallback(async () => {
    if (!student) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("student_scheduled_sessions")
      .select("id, teacher_id, title, session_date, session_time, scheduled_at, duration_minutes, meeting_url, meeting_platform, status")
      .eq("student_user_id", student.user_id)
      .order("scheduled_at", { ascending: true });

    if (!error) {
      setSessions((data as ScheduledSessionRow[] | null) || []);
    }
    setLoading(false);
  }, [student]);

  useEffect(() => {
    if (open && student) {
      void loadSessions();
    }
  }, [open, student, loadSessions]);

  if (!open || !student) return null;

  const toggleWeekday = (day: number) => {
    setSelectedWeekdays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const computeDates = (): string[] => {
    if (scheduleMode === "single") {
      return sessionDate ? [sessionDate] : [];
    }
    const weeks = Math.min(12, Math.max(1, Number(weeksCount) || 1));
    const dates: string[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const totalDays = weeks * 7;
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(today.getTime() + i * 24 * 60 * 60 * 1000);
      if (selectedWeekdays.includes(d.getDay())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        dates.push(`${yyyy}-${mm}-${dd}`);
      }
    }
    return dates;
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!teacherId) {
      toast.error("اختر المعلم أولاً");
      return;
    }
    if (!meetingUrl.trim()) {
      toast.error("أدخل رابط الحصة (Zoom أو Google Meet)");
      return;
    }

    const dates = computeDates();
    if (dates.length === 0) {
      toast.error("اختر تاريخاً أو يوماً واحداً على الأقل");
      return;
    }

    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const adminUserId = userData.user?.id || null;

    // Ensure teacher_students link exists
    let resolvedLinkId = linkedLinkId;
    if (!resolvedLinkId || teacherId !== linkedTeacherId) {
      const { data: existingLink } = await supabase
        .from("teacher_students")
        .select("id")
        .eq("teacher_id", teacherId)
        .eq("student_user_id", student.user_id)
        .maybeSingle();

      if (existingLink) {
        resolvedLinkId = existingLink.id;
      } else {
        const { data: createdLink, error: linkErr } = await supabase
          .from("teacher_students")
          .insert({
            teacher_id: teacherId,
            student_user_id: student.user_id,
            assigned_by: adminUserId,
            status: "active",
          })
          .select("id")
          .single();

        if (linkErr || !createdLink) {
          toast.error("تعذّر ربط الطالب بالمعلم", { description: linkErr?.message });
          setSaving(false);
          return;
        }
        resolvedLinkId = createdLink.id;
      }
    }

    const rows = dates.map((dateStr) => {
      const localDateTime = new Date(`${dateStr}T${sessionTime}:00`);
      return {
        link_id: resolvedLinkId!,
        teacher_id: teacherId,
        student_user_id: student.user_id,
        title: title.trim() || "حصة مباشرة",
        session_date: dateStr,
        session_time: sessionTime,
        scheduled_at: localDateTime.toISOString(),
        duration_minutes: Number(durationMinutes) || 60,
        meeting_url: meetingUrl.trim(),
        meeting_platform: platform,
        status: "scheduled",
        created_by: adminUserId,
      };
    });

    const { error } = await supabase.from("student_scheduled_sessions").insert(rows);
    if (error) {
      toast.error("تعذّر جدولة الحصة", { description: error.message });
      setSaving(false);
      return;
    }

    // Send immediate in-app notification to student & teacher
    const teacherObj = approvedTeachers.find((t) => t.id === teacherId);
    const notifications: Array<{
      user_id: string;
      title: string;
      message: string;
      link: string;
    }> = [
      {
        user_id: student.user_id,
        title: "📅 تم تحديد موعد حصة مباشرة",
        message: `تمت جدولة "${title.trim() || "حصة مباشرة"}" مع المعلم ${teacherObj?.full_name || ""} (${dates.length > 1 ? `${dates.length} حصص` : dates[0]} الساعة ${sessionTime}).`,
        link: "/dashboard",
      },
    ];

    if (teacherObj?.instructor_user_id) {
      notifications.push({
        user_id: teacherObj.instructor_user_id,
        title: "📅 حصة مباشرة جديدة مع طالب",
        message: `تمت جدولة "${title.trim() || "حصة مباشرة"}" مع الطالب ${student.full_name} (${dates.length > 1 ? `${dates.length} حصص` : dates[0]} الساعة ${sessionTime}).`,
        link: "/instructor/students",
      });
    }

    await supabase.from("user_notifications").insert(notifications);

    toast.success(`تمت جدولة ${dates.length} حصة مباشرة بنجاح`);
    await loadSessions();
    if (onScheduled) await onScheduled();
    setSaving(false);
  };

  const handleDeleteSession = async (id: string) => {
    if (!confirm("هل تريد حذف هذه الحصة المجدولة؟")) return;
    await supabase.from("student_scheduled_sessions").delete().eq("id", id);
    toast.success("تم حذف الحصة");
    await loadSessions();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-3xl rounded-2xl border border-border bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">جدولة حصص مباشرة للطالب</h2>
              <p className="text-xs text-muted-foreground">الطالب: {student.full_name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Add Session Form */}
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-border bg-slate-50 dark:bg-slate-800/70 p-4 space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">المعلم *</Label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                required
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">— اختر المعلم —</option>
                {approvedTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} ({t.teaching_subject || t.specialization})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">عنوان الحصة *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: حصة رياضيات - مراجعة"
                required
              />
            </div>
          </div>

          {/* Schedule Mode */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">تحديد الأيام</Label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setScheduleMode("single")}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  scheduleMode === "single"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                يوم محدد
              </button>
              <button
                type="button"
                onClick={() => setScheduleMode("weekly")}
                className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  scheduleMode === "weekly"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground"
                }`}
              >
                أيام معينة أسبوعياً
              </button>
            </div>
          </div>

          {scheduleMode === "single" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">التاريخ *</Label>
                <Input type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} dir="ltr" required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">الوقت *</Label>
                <Input type="time" value={sessionTime} onChange={(e) => setSessionTime(e.target.value)} dir="ltr" required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">المدة (دقيقة)</Label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="30">30 دقيقة</option>
                  <option value="45">45 دقيقة</option>
                  <option value="60">60 دقيقة</option>
                  <option value="90">90 دقيقة</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((w) => {
                  const active = selectedWeekdays.includes(w.day);
                  return (
                    <button
                      key={w.day}
                      type="button"
                      onClick={() => toggleWeekday(w.day)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold border transition ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">عدد الأسابيع</Label>
                  <Input
                    type="number"
                    min={1}
                    max={12}
                    value={weeksCount}
                    onChange={(e) => setWeeksCount(e.target.value)}
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">الوقت *</Label>
                  <Input type="time" value={sessionTime} onChange={(e) => setSessionTime(e.target.value)} dir="ltr" required />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">المدة (دقيقة)</Label>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="30">30 دقيقة</option>
                    <option value="45">45 دقيقة</option>
                    <option value="60">60 دقيقة</option>
                    <option value="90">90 دقيقة</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Meeting Link */}
          <div className="grid gap-3 sm:grid-cols-[150px_1fr]">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">المنصة</Label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as "zoom" | "meet" | "other")}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="zoom">Zoom</option>
                <option value="meet">Google Meet</option>
                <option value="other">رابط آخر</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">رابط الدخول (Zoom / Google Meet) *</Label>
              <Input
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://zoom.us/j/... أو https://meet.google.com/..."
                dir="ltr"
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="hero" size="sm" disabled={saving}>
              <Plus className="h-4 w-4 ms-1" />
              {saving ? "جاري الجدولة..." : "إضافة الحصة المجدولة"}
            </Button>
          </div>
        </form>

        {/* Existing Sessions */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold">الحصص المجدولة ({sessions.length})</h3>
          {loading ? (
            <Skeleton className="h-28 rounded-xl" />
          ) : sessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              لا توجد حصص مجدولة لهذا الطالب بعد.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pl-1">
              {sessions.map((s) => {
                const teacher = approvedTeachers.find((t) => t.id === s.teacher_id);
                const dateFormatted = new Date(s.scheduled_at).toLocaleDateString("ar-EG", {
                  weekday: "long",
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                });
                const waStudentMsg = `مرحباً ${student.full_name}، تذكير بموعد حصتك المباشرة "${s.title}" مع المعلم ${teacher?.full_name || ""} يوم ${dateFormatted} الساعة ${s.session_time}.\nرابط الدخول: ${s.meeting_url}`;
                const waTeacherMsg = `مرحباً أ. ${teacher?.full_name || ""}، تذكير بموعد الحصة المباشرة "${s.title}" مع الطالب ${student.full_name} يوم ${dateFormatted} الساعة ${s.session_time}.\nرابط الدخول: ${s.meeting_url}`;

                return (
                  <div
                    key={s.id}
                    className="rounded-xl border border-border bg-slate-50/70 dark:bg-slate-800/50 p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm truncate">{s.title}</span>
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary uppercase">
                          {s.meeting_platform}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {dateFormatted}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {s.session_time} ({s.duration_minutes} د)
                        </span>
                        {teacher && <span>• المعلم: {teacher.full_name}</span>}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <a
                        href={buildWhatsAppUrl(student.phone, waStudentMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-500/15 px-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/25"
                        title="إرسال تذكير واتساب للطالب"
                      >
                        <MessageSquare className="h-3 w-3" />
                        واتساب للطالب
                      </a>
                      <a
                        href={buildWhatsAppUrl(teacher?.phone, waTeacherMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-sky-500/15 px-2 text-[11px] font-semibold text-sky-700 hover:bg-sky-500/25"
                        title="إرسال تذكير واتساب للمعلم"
                      >
                        <MessageSquare className="h-3 w-3" />
                        واتساب للمعلم
                      </a>
                      <a
                        href={s.meeting_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center gap-1 rounded-md bg-primary/10 px-2 text-[11px] font-semibold text-primary hover:bg-primary/20"
                      >
                        <ExternalLink className="h-3 w-3" />
                        الرابط
                      </a>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDeleteSession(s.id)}
                        className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
