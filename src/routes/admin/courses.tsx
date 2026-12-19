import { Link, createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  Calendar,
  Copy,
  Eye,
  FileText,
  Film,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImageUpload } from "@/components/ImageUpload";
import { CourseMaterialsDialog } from "@/components/admin/CourseMaterialsDialog";
import { CourseStudentsDialog } from "@/components/admin/CourseStudentsDialog";
import { formatPrice } from "@/lib/currency";
import { getVideoEmbedInfo, isGoogleDriveUrl } from "@/lib/mediaLinks";
import { toast } from "sonner";
import type { Json, Tables } from "@/integrations/supabase/types";
import {
  CERTIFICATE_THEMES,
  downloadCertificatePDF,
  type CertificateTheme,
  type CourseCertificateConfig,
} from "@/lib/certificate";

export const Route = createFileRoute("/admin/courses")({
  head: () => ({ meta: [{ title: "إدارة الكورسات — معلوم" }] }),
  component: AdminCourses,
});

type Course = Tables<"courses">;
type Category = Tables<"categories">;

interface CourseStats {
  enrollments: number;
  avgProgress: number;
}

type CertificateRequirement = "completion" | "quiz" | "both" | "none";

interface EnrollmentProgressRow {
  course_id: string;
  progress_percentage: number | null;
}

function AdminCourses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [courseCategoryMap, setCourseCategoryMap] = useState<Record<string, string[]>>({});
  const [courseStatsMap, setCourseStatsMap] = useState<Record<string, CourseStats>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [filterPrice, setFilterPrice] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [bulkSelected, setBulkSelected] = useState<Set<string>>(new Set());
  const [materialsCourse, setMaterialsCourse] = useState<{ id: string; title: string } | null>(null);
  const [studentsCourse, setStudentsCourse] = useState<{ id: string; title: string } | null>(null);

  const todayDateInput = () => new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    title: "",
    description: "",
    image_url: "",
    preview_video_url: "",
    price: 0,
    is_free: true,
    level: "",
    category: "علوم",
    instructor: "",
    lessons_count: 0,
    is_published: false,
    certificate_requirement: "completion" as CertificateRequirement,
    quiz_gating_enabled: false,
    quiz_pass_percentage: 50,
    created_at: todayDateInput(),
  });
  const [certConfig, setCertConfig] = useState<CourseCertificateConfig>({
    theme: "royal_blue",
    title: "شهادة إتمام كورس",
    subtitle: "CERTIFICATE OF COMPLETION",
    body_text: "تُمنح هذه الشهادة تقديراً لإتمامه بنجاح متطلبات كورس",
    signature_name: "",
    signature_title: "مدرّب الكورس",
    show_score: true,
  });

  const loadCourses = useCallback(async () => {
    setLoading(true);
    const [{ data: cData }, { data: catData }, { data: ccData }, { data: enrollData }] = await Promise.all([
      supabase.from("courses").select("*").order("created_at", { ascending: false }),
      supabase.from("categories").select("*").order("sort_order"),
      supabase.from("course_categories").select("course_id, category_id"),
      supabase.from("enrollments").select("course_id, progress_percentage"),
    ]);
    setCourses(cData || []);
    setCategories(catData || []);
    const map: Record<string, string[]> = {};
    (ccData || []).forEach((row) => {
      if (!map[row.course_id]) map[row.course_id] = [];
      map[row.course_id].push(row.category_id);
    });
    setCourseCategoryMap(map);

    const statsMap: Record<string, CourseStats> = {};
    ((enrollData as EnrollmentProgressRow[] | null) || []).forEach((e) => {
      if (!statsMap[e.course_id]) statsMap[e.course_id] = { enrollments: 0, avgProgress: 0 };
      statsMap[e.course_id].enrollments++;
      statsMap[e.course_id].avgProgress += e.progress_percentage || 0;
    });
    Object.keys(statsMap).forEach((k) => {
      const s = statsMap[k];
      s.avgProgress = s.enrollments > 0 ? Math.round(s.avgProgress / s.enrollments) : 0;
    });
    setCourseStatsMap(statsMap);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const resetForm = () => {
    setForm({
      title: "",
      description: "",
      image_url: "",
      preview_video_url: "",
      price: 0,
      is_free: true,
      level: "",
      category: "علوم",
      instructor: "",
      lessons_count: 0,
      is_published: false,
      certificate_requirement: "completion",
      quiz_gating_enabled: false,
      quiz_pass_percentage: 50,
      created_at: todayDateInput(),
    });
    setCertConfig({
      theme: "royal_blue",
      title: "شهادة إتمام كورس",
      subtitle: "CERTIFICATE OF COMPLETION",
      body_text: "تُمنح هذه الشهادة تقديراً لإتمامه بنجاح متطلبات كورس",
      signature_name: "",
      signature_title: "مدرّب الكورس",
      show_score: true,
    });
    setSelectedCats([]);
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast.error("أدخل اسم الكورس");
      return;
    }
    const { created_at: createdAtDate, quiz_gating_enabled, quiz_pass_percentage, ...restForm } = form;
    const payload = {
      ...restForm,
      price: form.is_free ? 0 : form.price,
      ...(createdAtDate ? { created_at: new Date(`${createdAtDate}T12:00:00`).toISOString() } : {}),
      certificate_config: {
        ...(form.certificate_requirement === "none" ? {} : certConfig),
        quiz_gating: { enabled: quiz_gating_enabled, pass_percentage: Math.min(100, Math.max(1, quiz_pass_percentage || 50)) },
      } as unknown as Json,
    };

    let courseId = editingId;
    if (editingId) {
      const { error } = await supabase.from("courses").update(payload).eq("id", editingId);
      if (error) return toast.error("فشل الحفظ", { description: error.message });
    } else {
      const { data, error } = await supabase.from("courses").insert(payload).select("id").single();
      if (error || !data) return toast.error("فشل الإضافة", { description: error?.message });
      courseId = data.id;
    }

    if (courseId) {
      await supabase.from("course_categories").delete().eq("course_id", courseId);
      if (selectedCats.length > 0) {
        await supabase.from("course_categories").insert(
          selectedCats.map((category_id) => ({ course_id: courseId!, category_id }))
        );
      }
    }

    toast.success(editingId ? "تم تحديث الكورس" : "تم إضافة الكورس");
    resetForm();
    void loadCourses();
  };

  const handleEdit = (course: Course) => {
    setForm({
      title: course.title,
      description: course.description || "",
      image_url: course.image_url || "",
      preview_video_url: course.preview_video_url || "",
      price: course.price,
      is_free: course.is_free,
      level: course.level,
      category: course.category,
      instructor: course.instructor,
      lessons_count: course.lessons_count,
      is_published: course.is_published,
      certificate_requirement: ((course as Course & { certificate_requirement?: CertificateRequirement })
        .certificate_requirement || "completion") as CertificateRequirement,
      quiz_gating_enabled: ((course.certificate_config as any)?.quiz_gating?.enabled) === true,
      quiz_pass_percentage: Number((course.certificate_config as any)?.quiz_gating?.pass_percentage) || 50,
      created_at: course.created_at ? course.created_at.slice(0, 10) : todayDateInput(),
    });
    const rawCert = (course.certificate_config as CourseCertificateConfig | null) || {};
    setCertConfig({
      theme: rawCert.theme || "royal_blue",
      title: rawCert.title ?? "شهادة إتمام كورس",
      subtitle: rawCert.subtitle ?? "CERTIFICATE OF COMPLETION",
      body_text: rawCert.body_text ?? "تُمنح هذه الشهادة تقديراً لإتمامه بنجاح متطلبات كورس",
      signature_name: rawCert.signature_name ?? "",
      signature_title: rawCert.signature_title ?? "مدرّب الكورس",
      show_score: rawCert.show_score !== false,
    });
    setSelectedCats(courseCategoryMap[course.id] || []);
    setEditingId(course.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا الكورس؟")) return;
    await supabase.from("courses").delete().eq("id", id);
    toast.success("تم حذف الكورس");
    void loadCourses();
  };

  const handleDuplicate = async (course: Course) => {
    if (!confirm(`نسخ الكورس "${course.title}"؟`)) return;
    const payload = {
      title: `${course.title} (نسخة)`,
      description: course.description,
      image_url: course.image_url,
      preview_video_url: course.preview_video_url,
      price: course.price,
      is_free: course.is_free,
      level: course.level,
      category: course.category,
      instructor: course.instructor,
      lessons_count: course.lessons_count,
      is_published: false,
    };
    const { data, error } = await supabase.from("courses").insert(payload).select("id").single();
    if (error || !data) return toast.error("فشل النسخ", { description: error?.message });
    const cats = courseCategoryMap[course.id] || [];
    if (cats.length > 0) {
      await supabase.from("course_categories").insert(cats.map((category_id) => ({ course_id: data.id, category_id })));
    }
    toast.success("تم نسخ الكورس");
    void loadCourses();
  };

  const handleBulkPublish = async (publish: boolean) => {
    if (bulkSelected.size === 0) return;
    const ids = Array.from(bulkSelected);
    const { error } = await supabase.from("courses").update({ is_published: publish }).in("id", ids);
    if (error) return toast.error("فشلت العملية", { description: error.message });
    toast.success(`تم ${publish ? "نشر" : "إخفاء"} ${ids.length} كورس`);
    setBulkSelected(new Set());
    void loadCourses();
  };

  const toggleBulk = (id: string) => {
    setBulkSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const summary = useMemo(() => {
    const published = courses.filter((c) => c.is_published).length;
    const totalEnrollments = Object.values(courseStatsMap).reduce((sum, s) => sum + s.enrollments, 0);
    return {
      total: courses.length,
      published,
      draft: courses.length - published,
      enrollments: totalEnrollments,
    };
  }, [courses, courseStatsMap]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const matchSearch =
        !q || c.title.toLowerCase().includes(q) || c.instructor.toLowerCase().includes(q);
      const matchPrice =
        filterPrice === "all" ||
        (filterPrice === "free" && (c.is_free || c.price === 0)) ||
        (filterPrice === "paid" && !c.is_free && c.price > 0);
      const matchStatus =
        filterStatus === "all" ||
        (filterStatus === "published" && c.is_published) ||
        (filterStatus === "draft" && !c.is_published);
      const matchCat = filterCategory === "all" || (courseCategoryMap[c.id] || []).includes(filterCategory);
      return matchSearch && matchPrice && matchStatus && matchCat;
    });
  }, [courses, search, filterPrice, filterStatus, filterCategory, courseCategoryMap]);

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-background to-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-primary/15 p-2.5 text-primary">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">إدارة الكورسات</h1>
              <p className="text-sm text-muted-foreground">
                إدارة الكورسات، الدروس، ملفات PDF، والاختبارات التفاعلية (HTML) من مكان واحد منظم
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => void loadCourses()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ms-1 ${loading ? "animate-spin" : ""}`} />
              تحديث
            </Button>
            <Button
              type="button"
              variant="hero"
              size="sm"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
            >
              <Plus className="h-4 w-4 ms-1" />
              إضافة كورس جديد
            </Button>
          </div>
        </div>
      </div>

      {/* Clickable Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setFilterStatus("all")}
          className={`rounded-2xl border border-primary/20 bg-primary/10 p-4 text-right text-primary transition ${
            filterStatus === "all" ? "ring-2 ring-primary/40 shadow-sm" : "opacity-90 hover:opacity-100"
          }`}
        >
          <div className="text-xs font-medium opacity-80">إجمالي الكورسات</div>
          <div className="mt-1 text-2xl font-extrabold">{summary.total}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterStatus("published")}
          className={`rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-right text-emerald-700 transition ${
            filterStatus === "published" ? "ring-2 ring-emerald-500/40 shadow-sm" : "opacity-90 hover:opacity-100"
          }`}
        >
          <div className="text-xs font-medium opacity-80">كورسات منشورة</div>
          <div className="mt-1 text-2xl font-extrabold">{summary.published}</div>
        </button>

        <button
          type="button"
          onClick={() => setFilterStatus("draft")}
          className={`rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-right text-amber-700 transition ${
            filterStatus === "draft" ? "ring-2 ring-amber-500/40 shadow-sm" : "opacity-90 hover:opacity-100"
          }`}
        >
          <div className="text-xs font-medium opacity-80">مسودات</div>
          <div className="mt-1 text-2xl font-extrabold">{summary.draft}</div>
        </button>

        <div className="rounded-2xl border border-border bg-card p-4 text-right text-foreground">
          <div className="text-xs font-medium text-muted-foreground">إجمالي المسجلين</div>
          <div className="mt-1 text-2xl font-extrabold">{summary.enrollments}</div>
        </div>
      </div>

      {/* Course Form */}
      {showForm && (
        <div className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 rounded-2xl border border-border p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-lg font-bold">{editingId ? "تعديل الكورس" : "إضافة كورس جديد"}</h2>
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              إلغاء
            </Button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <Label>اسم الكورس *</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="مثال: أساسيات الرياضيات"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>الوصف</Label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[80px]"
                placeholder="وصف مختصر للكورس"
              />
            </div>
            <div className="space-y-2">
              <Label>المدرّس</Label>
              <Input
                value={form.instructor}
                onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                placeholder="أ. أحمد محمد"
              />
            </div>
            <div className="space-y-2">
              <Label>عدد الدروس</Label>
              <Input
                type="number"
                value={form.lessons_count}
                onChange={(e) => setForm({ ...form, lessons_count: Number(e.target.value) })}
                min={0}
              />
            </div>
            <div className="space-y-2">
              <Label className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-primary" />
                تاريخ إنشاء الكورس
              </Label>
              <Input
                type="date"
                value={form.created_at}
                onChange={(e) => setForm({ ...form, created_at: e.target.value })}
                dir="ltr"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>صورة الغلاف</Label>
              <ImageUpload value={form.image_url} onChange={(url) => setForm({ ...form, image_url: url })} folder="courses" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>رابط الفيديو التعريفي (Preview)</Label>
              <Input
                value={form.preview_video_url}
                onChange={(e) => setForm({ ...form, preview_video_url: e.target.value })}
                placeholder="https://... (YouTube / Google Drive / Vimeo / MP4)"
                dir="ltr"
              />
              {form.preview_video_url && getVideoEmbedInfo(form.preview_video_url) && (
                <div className="mt-2 space-y-1.5">
                  <div className="aspect-video max-w-md overflow-hidden rounded-xl border border-border bg-black">
                    <iframe
                      src={getVideoEmbedInfo(form.preview_video_url)!.embedUrl}
                      title="معاينة الفيديو التعريفي"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  {isGoogleDriveUrl(form.preview_video_url) && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      ☁️ رابط Google Drive — تأكد من ضبط المشاركة على «أي شخص لديه الرابط».
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>نوع الكورس</Label>
              <div className="flex gap-3">
                <label className="flex items-center gap-2 cursor-pointer flex-1 p-3 rounded-lg border border-border hover:bg-muted/50">
                  <input type="radio" checked={form.is_free} onChange={() => setForm({ ...form, is_free: true, price: 0 })} />
                  <span className="text-sm">مجاني</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer flex-1 p-3 rounded-lg border border-border hover:bg-muted/50">
                  <input type="radio" checked={!form.is_free} onChange={() => setForm({ ...form, is_free: false })} />
                  <span className="text-sm">مدفوع</span>
                </label>
              </div>
            </div>
            {!form.is_free && (
              <div className="space-y-2">
                <Label>السعر (ر.س)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0.7}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                  placeholder="9.99"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label>المستوى (اختياري)</Label>
              <Select value={form.level || "none"} onValueChange={(v) => setForm({ ...form, level: v === "none" ? "" : v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون مستوى محدد</SelectItem>
                  <SelectItem value="مبتدئ">مبتدئ</SelectItem>
                  <SelectItem value="متوسط">متوسط</SelectItem>
                  <SelectItem value="متقدم">متقدم</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>شرط الحصول على الشهادة 🎓</Label>
              <Select
                value={form.certificate_requirement}
                onValueChange={(v) => setForm({ ...form, certificate_requirement: v as CertificateRequirement })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="completion">إكمال 100% من الدروس</SelectItem>
                  <SelectItem value="quiz">اجتياز الاختبار النهائي فقط</SelectItem>
                  <SelectItem value="both">إكمال الدروس + اجتياز الاختبار</SelectItem>
                  <SelectItem value="none">بدون شهادة لهذا الكورس</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.certificate_requirement !== "none" && (
              <div className="space-y-4 sm:col-span-2 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-slate-50 dark:bg-slate-900 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Award className="h-4 w-4" />
                    </span>
                    <div>
                      <h4 className="font-bold text-sm text-foreground">تخصيص شهادة الكورس</h4>
                      <p className="text-xs text-muted-foreground">تصميم ونصوص خاصة بشهادة هذا الكورس فقط</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() =>
                      void downloadCertificatePDF({
                        studentName: "أحمد محمد علي",
                        courseTitle: form.title || "اسم الكورس التجريبي",
                        instructor: form.instructor || "أ. أحمد",
                        issuedAt: new Date().toISOString(),
                        verificationCode: "PREVIEW-2026-MA3LUM",
                        quizScore: 98,
                        level: form.level,
                        config: certConfig,
                      })
                    }
                  >
                    <Award className="h-3.5 w-3.5 text-amber-500" />
                    معاينة الشهادة PDF
                  </Button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>قالب وألوان الشهادة</Label>
                    <Select
                      value={certConfig.theme || "royal_blue"}
                      onValueChange={(v) => setCertConfig({ ...certConfig, theme: v as CertificateTheme })}
                    >
                      <SelectTrigger className="bg-white dark:bg-slate-950">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(CERTIFICATE_THEMES).map(([key, item]) => (
                          <SelectItem key={key} value={key}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>عنوان الشهادة</Label>
                    <Input
                      className="bg-white dark:bg-slate-950"
                      value={certConfig.title || ""}
                      onChange={(e) => setCertConfig({ ...certConfig, title: e.target.value })}
                      placeholder="شهادة إتمام كورس"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>العنوان الفرعي (إنجليزي)</Label>
                    <Input
                      className="bg-white dark:bg-slate-950"
                      dir="ltr"
                      value={certConfig.subtitle || ""}
                      onChange={(e) => setCertConfig({ ...certConfig, subtitle: e.target.value })}
                      placeholder="CERTIFICATE OF COMPLETION"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>نص الإهداء</Label>
                    <Input
                      className="bg-white dark:bg-slate-950"
                      value={certConfig.body_text || ""}
                      onChange={(e) => setCertConfig({ ...certConfig, body_text: e.target.value })}
                      placeholder="تُمنح هذه الشهادة تقديراً لإتمامه بنجاح متطلبات كورس"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>اسم الموقّع (اختياري)</Label>
                    <Input
                      className="bg-white dark:bg-slate-950"
                      value={certConfig.signature_name || ""}
                      onChange={(e) => setCertConfig({ ...certConfig, signature_name: e.target.value })}
                      placeholder="يترك فارغاً لاستخدام اسم المدرّب"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>صفة الموقّع</Label>
                    <Input
                      className="bg-white dark:bg-slate-950"
                      value={certConfig.signature_title || ""}
                      onChange={(e) => setCertConfig({ ...certConfig, signature_title: e.target.value })}
                      placeholder="مدرّب الكورس / المدير الأكاديمي"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={certConfig.show_score !== false}
                    onChange={(e) => setCertConfig({ ...certConfig, show_score: e.target.checked })}
                  />
                  إظهار درجة الاختبار في الشهادة (عند توفرها)
                </label>
              </div>
            )}
            <div className="space-y-3 sm:col-span-2 rounded-2xl border border-border bg-muted/20 p-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.quiz_gating_enabled} onChange={(e) => setForm({ ...form, quiz_gating_enabled: e.target.checked })} className="rounded" />
                <span className="text-sm font-bold">بوابة اختبار الدرس: لا انتقال للدرس التالي قبل اجتياز اختبار الدرس الحالي (3 محاولات يوميًا لكل طالب)</span>
              </label>
              {form.quiz_gating_enabled && (
                <div className="flex items-center gap-2 text-sm">
                  <Label>نسبة النجاح المطلوبة %</Label>
                  <Input type="number" min={1} max={100} className="w-24" value={form.quiz_pass_percentage} onChange={(e) => setForm({ ...form, quiz_pass_percentage: Number(e.target.value) })} />
                </div>
              )}
              <p className="text-xs text-muted-foreground">إعداد خاص بهذا الكورس فقط. الدروس بدون اختبار لا تُقفل، والأدمن غير مقيد.</p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>التصنيفات</Label>
              {categories.length === 0 ? (
                <p className="text-xs text-muted-foreground p-3 rounded-lg border border-dashed border-border">
                  لا توجد تصنيفات بعد. أضف من{" "}
                  <Link to="/admin/categories" className="text-primary underline">
                    صفحة التصنيفات
                  </Link>
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 p-3 rounded-lg border border-border bg-muted/20">
                  {categories.map((cat) => {
                    const active = selectedCats.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setSelectedCats((prev) => (active ? prev.filter((id) => id !== cat.id) : [...prev, cat.id]))
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                          active
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-card text-muted-foreground border-border hover:border-primary/50"
                        }`}
                      >
                        {cat.icon} {cat.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="sm:col-span-2 flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm">منشور (ظاهر للطلاب)</span>
              </label>
            </div>
          </div>

          <div className="flex gap-3 pt-2 border-t border-border">
            <Button variant="hero" onClick={() => void handleSave()}>
              {editingId ? "حفظ التعديلات" : "إضافة الكورس"}
            </Button>
            <Button variant="outline" onClick={resetForm}>
              إلغاء
            </Button>
          </div>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="rounded-2xl border border-border bg-white dark:bg-slate-900 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              placeholder="بحث باسم الكورس أو المدرّس..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 h-9"
            />
          </div>
          <select
            value={filterPrice}
            onChange={(e) => setFilterPrice(e.target.value)}
            className="flex h-9 rounded-md border border-input bg-background px-3 text-xs font-medium sm:w-32"
          >
            <option value="all">كل الأسعار</option>
            <option value="free">مجاني</option>
            <option value="paid">مدفوع</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="flex h-9 rounded-md border border-input bg-background px-3 text-xs font-medium sm:w-32"
          >
            <option value="all">كل الحالات</option>
            <option value="published">منشور</option>
            <option value="draft">مسودة</option>
          </select>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="flex h-9 rounded-md border border-input bg-background px-3 text-xs font-medium sm:w-44"
          >
            <option value="all">كل التصنيفات</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {bulkSelected.size > 0 && (
        <div className="bg-primary/10 border border-primary/30 rounded-2xl p-3 flex items-center gap-2 flex-wrap">
          <span className="text-sm font-bold text-primary flex-1">تم اختيار {bulkSelected.size} كورس</span>
          <Button size="sm" variant="outline" onClick={() => void handleBulkPublish(true)}>
            📢 نشر
          </Button>
          <Button size="sm" variant="outline" onClick={() => void handleBulkPublish(false)}>
            🙈 إخفاء
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setBulkSelected(new Set())}>
            ✕ إلغاء
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="p-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={filteredCourses.length > 0 && filteredCourses.every((c) => bulkSelected.has(c.id))}
                    onChange={(e) => {
                      if (e.target.checked) setBulkSelected(new Set(filteredCourses.map((c) => c.id)));
                      else setBulkSelected(new Set());
                    }}
                  />
                </th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الكورس</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">السعر</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground hidden sm:table-cell">الطلاب والتقدم</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground hidden md:table-cell">الحالة</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground hidden lg:table-cell">تاريخ الإنشاء</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">المحتوى والإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-6">
                    <div className="space-y-3">
                      <Skeleton className="h-12 rounded-xl" />
                      <Skeleton className="h-12 rounded-xl" />
                    </div>
                  </td>
                </tr>
              ) : filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-muted-foreground">
                    لا توجد كورسات مطابقة حالياً.
                  </td>
                </tr>
              ) : (
                filteredCourses.map((course) => {
                  const stats = courseStatsMap[course.id] || { enrollments: 0, avgProgress: 0 };
                  return (
                    <tr key={course.id} className="border-b border-border/70 hover:bg-muted/30 transition-colors">
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={bulkSelected.has(course.id)}
                          onChange={() => toggleBulk(course.id)}
                        />
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          {course.image_url ? (
                            <img
                              src={course.image_url}
                              alt={course.title}
                              className="h-10 w-14 rounded-lg object-cover border border-border shrink-0"
                            />
                          ) : (
                            <div className="h-10 w-14 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                              <BookOpen className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">{course.title}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              {course.instructor || "بدون مدرس"} • {course.category}
                            </div>
                            <button
                              type="button"
                              onClick={() => setStudentsCourse({ id: course.id, title: course.title })}
                              className="sm:hidden mt-1 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary"
                            >
                              <Users className="h-3 w-3" />
                              <span>{stats.enrollments} مشترك</span>
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5">
                        {course.is_free || course.price === 0 ? (
                          <span className="text-emerald-600 font-semibold">مجاني</span>
                        ) : (
                          <span className="font-semibold">
                            {formatPrice(course.price, course.currency)}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 hidden sm:table-cell min-w-[170px]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setStudentsCourse({ id: course.id, title: course.title })}
                            title="عرض وإدارة الطلاب المشتركين"
                            className="inline-flex items-center gap-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary px-2.5 py-1 text-xs font-bold transition-colors shrink-0 cursor-pointer"
                          >
                            <Users className="h-3.5 w-3.5" />
                            <span>{stats.enrollments}</span>
                          </button>
                          <Progress value={stats.avgProgress} className="h-1.5 flex-1" />
                          <span className="text-xs font-semibold text-muted-foreground tabular-nums">{stats.avgProgress}%</span>
                        </div>
                      </td>
                      <td className="p-3.5 hidden md:table-cell">
                        <span
                          className={`inline-flex text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                            course.is_published
                              ? "bg-emerald-500/15 text-emerald-700"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {course.is_published ? "منشور" : "مسودة"}
                        </span>
                      </td>
                      <td className="p-3.5 hidden lg:table-cell whitespace-nowrap text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-2.5 py-1 font-medium text-foreground/80">
                          <Calendar className="h-3.5 w-3.5 text-primary" />
                          {new Date(course.created_at).toLocaleDateString("ar-EG", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setStudentsCourse({ id: course.id, title: course.title })}
                            className="h-8 text-xs gap-1 border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20"
                          >
                            <Users className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                            <span>المشتركون ({stats.enrollments})</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setMaterialsCourse({ id: course.id, title: course.title })}
                            className="h-8 text-xs gap-1 border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20"
                          >
                            <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                            PDF واختبارات HTML
                          </Button>
                          <Link to="/admin/lessons/$courseId" params={{ courseId: course.id }}>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="إدارة الدروس"
                              className="h-8 w-8 p-0 bg-violet-500/10 text-violet-600 hover:bg-violet-500/20"
                            >
                              <Film className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Link to="/courses/$courseId" params={{ courseId: course.id }}>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="معاينة"
                              className="h-8 w-8 p-0 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleDuplicate(course)}
                            title="نسخ"
                            className="h-8 w-8 p-0 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(course)}
                            title="تعديل"
                            className="h-8 w-8 p-0 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleDelete(course.id)}
                            title="حذف"
                            className="h-8 w-8 p-0 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20"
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

      {/* Course PDFs & Interactive HTML Quizzes Dialog */}
      <CourseMaterialsDialog
        courseId={materialsCourse?.id || null}
        courseTitle={materialsCourse?.title || ""}
        open={Boolean(materialsCourse)}
        onClose={() => setMaterialsCourse(null)}
      />

      {/* Course Enrolled Students Dialog */}
      <CourseStudentsDialog
        courseId={studentsCourse?.id || null}
        courseTitle={studentsCourse?.title || ""}
        open={Boolean(studentsCourse)}
        onClose={() => setStudentsCourse(null)}
        onChanged={() => void loadCourses()}
      />
    </div>
  );
}
