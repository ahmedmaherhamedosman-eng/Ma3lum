import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Search, UserMinus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CourseStudentsDialogProps {
  courseId: string | null;
  courseTitle: string;
  open: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

interface EnrolledStudentItem {
  enrollmentId: string;
  userId: string;
  enrolledAt: string;
  progressPct: number;
  fullName: string;
  email: string;
  phone: string;
}

interface EnrollmentRow {
  id: string;
  user_id: string;
  enrolled_at: string;
  progress_percentage: number | null;
}

interface ProfileRow {
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
}

export function CourseStudentsDialog({
  courseId,
  courseTitle,
  open,
  onClose,
  onChanged,
}: CourseStudentsDialogProps) {
  const [students, setStudents] = useState<EnrolledStudentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const { data: enrollRows, error: enrollErr } = await supabase
        .from("enrollments")
        .select("id, user_id, enrolled_at, progress_percentage")
        .eq("course_id", courseId)
        .order("enrolled_at", { ascending: false });

      if (enrollErr) {
        toast.error("تعذر تحميل قائمة المشتركين", { description: enrollErr.message });
        setStudents([]);
        return;
      }

      const rows = (enrollRows as EnrollmentRow[] | null) || [];
      if (rows.length === 0) {
        setStudents([]);
        return;
      }

      const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("user_id, full_name, email, phone")
        .in("user_id", userIds);

      const profileMap = new Map<string, ProfileRow>();
      ((profilesData as ProfileRow[] | null) || []).forEach((p) => {
        profileMap.set(p.user_id, p);
      });

      setStudents(
        rows.map((r) => {
          const p = profileMap.get(r.user_id);
          return {
            enrollmentId: r.id,
            userId: r.user_id,
            enrolledAt: r.enrolled_at,
            progressPct: Math.round(r.progress_percentage || 0),
            fullName: p?.full_name?.trim() || "طالب بدون اسم",
            email: p?.email?.trim() || "",
            phone: p?.phone?.trim() || "",
          };
        })
      );
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    if (open && courseId) {
      setSearch("");
      void loadStudents();
    }
  }, [open, courseId, loadStudents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
  }, [students, search]);

  const avgProgress = useMemo(() => {
    if (students.length === 0) return 0;
    return Math.round(students.reduce((sum, s) => sum + s.progressPct, 0) / students.length);
  }, [students]);

  const handleUnenroll = async (student: EnrolledStudentItem) => {
    if (
      !window.confirm(
        `هل أنت متأكد من إلغاء اشتراك الطالب "${student.fullName}" في كورس "${courseTitle}"؟`
      )
    ) {
      return;
    }
    setRemovingId(student.enrollmentId);
    try {
      const { error } = await supabase
        .from("enrollments")
        .delete()
        .eq("id", student.enrollmentId);

      if (error) {
        toast.error("تعذر إلغاء اشتراك الطالب", { description: error.message });
        return;
      }

      setStudents((prev) => prev.filter((s) => s.enrollmentId !== student.enrollmentId));
      toast.success(`تم إلغاء اشتراك "${student.fullName}" بنجاح`);
      onChanged?.();
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
              <Users size={18} />
            </span>
            <span className="truncate">المشتركون في: {courseTitle}</span>
          </DialogTitle>
        </DialogHeader>

        {/* Stats summary */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground">إجمالي المشتركين</p>
            <p className="text-2xl font-extrabold text-primary tabular-nums mt-0.5">
              {students.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground">متوسط التقدم</p>
            <p className="text-2xl font-extrabold text-emerald-600 tabular-nums mt-0.5">
              {avgProgress}%
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="h-4 w-4 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم الطالب أو البريد الإلكتروني أو الهاتف..."
            className="ps-9"
          />
        </div>

        {/* Students List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pe-1 min-h-[180px]">
          {loading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              {students.length === 0
                ? "لا يوجد طلاب مشتركون في هذا الكورس حالياً."
                : "لا توجد نتائج مطابقة للبحث."}
            </div>
          ) : (
            filtered.map((s) => (
              <div
                key={s.enrollmentId}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 hover:bg-muted/30 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-foreground truncate">
                      {s.fullName}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      • اشترك في{" "}
                      {new Date(s.enrolledAt).toLocaleDateString("ar-EG", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                  {(s.email || s.phone) && (
                    <p className="text-xs text-muted-foreground truncate" dir="ltr">
                      {[s.email, s.phone].filter(Boolean).join(" • ")}
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-1 max-w-xs">
                    <Progress value={s.progressPct} className="h-1.5 flex-1" />
                    <span className="text-xs font-bold text-primary tabular-nums">
                      {s.progressPct}%
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={removingId === s.enrollmentId}
                  onClick={() => void handleUnenroll(s)}
                  className="shrink-0 gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  {removingId === s.enrollmentId ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <UserMinus size={14} />
                  )}
                  <span>إلغاء الاشتراك</span>
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
