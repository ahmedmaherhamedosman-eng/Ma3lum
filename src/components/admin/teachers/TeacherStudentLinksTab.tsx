import { useMemo, useState, type FormEvent } from "react";
import { Link2, Plus, Search, Trash2, ArrowLeftRight, PauseCircle, PlayCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TeacherAvatar, Field, SectionGroup } from "./FormFields";
import type { LinkStatus, StudentProfileOption, TeacherAdminRow, TeacherStudentLinkRow } from "./types";

interface TeacherStudentLinksTabProps {
  approvedTeachers: TeacherAdminRow[];
  students: StudentProfileOption[];
  links: TeacherStudentLinkRow[];
  saving: boolean;
  onCreateLink: (payload: {
    teacher_id: string;
    student_user_id: string;
    subject: string;
    notes: string;
  }) => Promise<boolean>;
  onUpdateLinkStatus: (linkId: string, status: LinkStatus) => Promise<void>;
  onDeleteLink: (linkId: string) => Promise<void>;
}

const linkStatusConfig: Record<LinkStatus, { label: string; cls: string }> = {
  active: { label: "نشط", cls: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700" },
  paused: { label: "متوقف مؤقتاً", cls: "border-amber-500/20 bg-amber-500/10 text-amber-700" },
  completed: { label: "مكتمل", cls: "border-sky-500/20 bg-sky-500/10 text-sky-700" },
};

export function TeacherStudentLinksTab({
  approvedTeachers,
  students,
  links,
  saving,
  onCreateLink,
  onUpdateLinkStatus,
  onDeleteLink,
}: TeacherStudentLinksTabProps) {
  const [teacherId, setTeacherId] = useState("");
  const [studentUserId, setStudentUserId] = useState("");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LinkStatus>("all");
  const [teacherFilter, setTeacherFilter] = useState<string>("all");

  const teacherMap = useMemo(() => {
    const map = new Map<string, TeacherAdminRow>();
    for (const t of approvedTeachers) map.set(t.id, t);
    return map;
  }, [approvedTeachers]);

  const studentMap = useMemo(() => {
    const map = new Map<string, StudentProfileOption>();
    for (const s of students) map.set(s.user_id, s);
    return map;
  }, [students]);

  const stats = useMemo(() => {
    const activeCount = links.filter((l) => l.status === "active").length;
    const uniqueTeachers = new Set(links.map((l) => l.teacher_id)).size;
    const uniqueStudents = new Set(links.map((l) => l.student_user_id)).size;
    return {
      total: links.length,
      active: activeCount,
      teachers: uniqueTeachers,
      students: uniqueStudents,
    };
  }, [links]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return links.filter((link) => {
      if (statusFilter !== "all" && link.status !== statusFilter) return false;
      if (teacherFilter !== "all" && link.teacher_id !== teacherFilter) return false;
      if (!q) return true;

      const teacher = teacherMap.get(link.teacher_id);
      const student = studentMap.get(link.student_user_id);

      return (
        teacher?.full_name?.toLowerCase().includes(q) ||
        teacher?.specialization?.toLowerCase().includes(q) ||
        student?.full_name?.toLowerCase().includes(q) ||
        student?.phone?.toLowerCase().includes(q) ||
        link.subject?.toLowerCase().includes(q) ||
        link.notes?.toLowerCase().includes(q)
      );
    });
  }, [links, statusFilter, teacherFilter, searchQuery, teacherMap, studentMap]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!teacherId || !studentUserId) return;
    const ok = await onCreateLink({
      teacher_id: teacherId,
      student_user_id: studentUserId,
      subject: subject.trim(),
      notes: notes.trim(),
    });
    if (ok) {
      setStudentUserId("");
      setSubject("");
      setNotes("");
    }
  };

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">إجمالي الروابط</p>
            <span className="h-2.5 w-2.5 rounded-full bg-[#2455B8]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-[#17275B]">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">روابط نشطة</p>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{stats.active}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">معلمون مرتبطون</p>
            <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-sky-700">{stats.teachers}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">طلاب مرتبطون</p>
            <span className="h-2.5 w-2.5 rounded-full bg-[#F28B19]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-[#c96a08]">{stats.students}</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr] items-start">
        {/* Left: Create Link Form */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <SectionGroup title="إنشاء ربط جديد بين معلم وطالب" icon={<Link2 className="h-4 w-4 text-primary" />}>
              <Field label="اختر المعلم *">
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  required
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">— اختر المعلم —</option>
                  {approvedTeachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.full_name} ({teacher.specialization || teacher.teaching_subject || "معلم"})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="اختر الطالب *">
                <select
                  value={studentUserId}
                  onChange={(e) => setStudentUserId(e.target.value)}
                  required
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">— اختر الطالب —</option>
                  {students.map((student) => (
                    <option key={student.user_id} value={student.user_id}>
                      {student.full_name || "طالب بدون اسم"}
                      {student.education_level ? ` — ${student.education_level}` : ""}
                      {student.phone ? ` (${student.phone})` : ""}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="المادة / المسار التعليمي (اختياري)">
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="مثال: رياضيات — الصف الثالث الثانوي"
                />
              </Field>

              <Field label="ملاحظات الربط (اختياري)">
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="أضف تفاصيل المتابعة أو الخطة الدراسية..."
                />
              </Field>
            </SectionGroup>

            <Button
              type="submit"
              variant="hero"
              className="w-full"
              disabled={saving || !teacherId || !studentUserId}
            >
              <Plus className="h-4 w-4 ms-1" />
              ربط المعلم بالطالب
            </Button>
          </form>
        </section>

        {/* Right: Existing Links List */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-bold text-[#17275B] text-sm">قائمة الروابط الحالية</h2>
              <p className="text-xs text-slate-500">متابعة وإدارة ارتباطات المعلمين بالطلاب</p>
            </div>
            <span className="rounded-full bg-[#2455B8]/10 px-3 py-1 text-xs font-bold text-[#2455B8]">
              {filteredLinks.length} رابط
            </span>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المعلم، الطالب، المادة..."
                className="pr-9 h-9"
              />
            </div>

            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
            >
              <option value="all">كل المعلمين</option>
              {approvedTeachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "الكل" },
                { id: "active", label: "نشط" },
                { id: "paused", label: "متوقف مؤقتاً" },
                { id: "completed", label: "مكتمل" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  statusFilter === item.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {filteredLinks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              لا توجد روابط مطابقة حالياً. اختر معلماً وطالباً من النموذج لإنشاء أول ربط.
            </div>
          ) : (
            <div className="space-y-3 max-h-[68vh] overflow-y-auto pl-1">
              {filteredLinks.map((link) => {
                const teacher = teacherMap.get(link.teacher_id);
                const student = studentMap.get(link.student_user_id);
                const statusInfo = linkStatusConfig[link.status] || linkStatusConfig.active;

                return (
                  <div
                    key={link.id}
                    className="rounded-xl border border-border bg-background/60 p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3 min-w-0">
                        {/* Teacher */}
                        <div className="flex items-center gap-2 min-w-0">
                          <TeacherAvatar
                            name={teacher?.full_name || "معلم"}
                            imageUrl={teacher?.profile_image_url}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">المعلم</p>
                            <p className="text-sm font-bold text-foreground truncate">
                              {teacher?.full_name || "معلم غير معروف"}
                            </p>
                          </div>
                        </div>

                        <ArrowLeftRight className="h-4 w-4 text-primary shrink-0" />

                        {/* Student */}
                        <div className="flex items-center gap-2 min-w-0">
                          <TeacherAvatar
                            name={student?.full_name || "طالب"}
                            imageUrl={student?.avatar_url}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">الطالب</p>
                            <p className="text-sm font-bold text-foreground truncate">
                              {student?.full_name || "طالب غير معروف"}
                            </p>
                          </div>
                        </div>
                      </div>

                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.cls}`}>
                        {statusInfo.label}
                      </span>
                    </div>

                    {(link.subject || link.notes || student?.education_level || student?.phone) && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {link.subject && (
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary">
                            المادة: {link.subject}
                          </span>
                        )}
                        {student?.education_level && (
                          <span className="rounded-md bg-muted px-2 py-0.5">{student.education_level}</span>
                        )}
                        {student?.phone && (
                          <span className="rounded-md bg-muted px-2 py-0.5" dir="ltr">
                            {student.phone}
                          </span>
                        )}
                        <span className="rounded-md bg-muted px-2 py-0.5">
                          {new Date(link.created_at).toLocaleDateString("ar-EG")}
                        </span>
                      </div>
                    )}

                    {link.notes && (
                      <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-foreground/85">{link.notes}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-border/50 pt-2.5">
                      {link.status !== "active" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={saving}
                          onClick={() => void onUpdateLinkStatus(link.id, "active")}
                          className="h-7 text-xs text-emerald-700"
                        >
                          <PlayCircle className="h-3.5 w-3.5 ms-1" />
                          تفعيل
                        </Button>
                      )}
                      {link.status !== "paused" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={saving}
                          onClick={() => void onUpdateLinkStatus(link.id, "paused")}
                          className="h-7 text-xs text-amber-700"
                        >
                          <PauseCircle className="h-3.5 w-3.5 ms-1" />
                          إيقاف مؤقت
                        </Button>
                      )}
                      {link.status !== "completed" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={saving}
                          onClick={() => void onUpdateLinkStatus(link.id, "completed")}
                          className="h-7 text-xs text-sky-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 ms-1" />
                          إكمال
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={saving}
                        onClick={() => void onDeleteLink(link.id)}
                        className="h-7 text-xs text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5 ms-1" />
                        فك الربط
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
