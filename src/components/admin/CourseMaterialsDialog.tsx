import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Code2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { isExternalHttpUrl, isGoogleDriveUrl } from "@/lib/mediaLinks";

interface CourseMaterialsDialogProps {
  courseId: string | null;
  courseTitle: string;
  open: boolean;
  onClose: () => void;
}

interface LessonOption {
  id: string;
  title: string;
}

interface CourseResourceRow {
  id: string;
  lesson_id: string;
  lesson_title: string;
  title: string;
  file_url: string;
  file_type: string | null;
}

interface CourseHtmlQuizRow {
  id: string;
  title: string;
  description: string | null;
  difficulty: string;
  estimated_minutes: number | null;
  source_type: string;
  html_content: string | null;
  external_url: string | null;
  is_published: boolean;
}

type MaterialTab = "pdf" | "html";
type QuizSourceMode = "code" | "url";

export function CourseMaterialsDialog({
  courseId,
  courseTitle,
  open,
  onClose,
}: CourseMaterialsDialogProps) {
  const [activeTab, setActiveTab] = useState<MaterialTab>("pdf");
  const [loading, setLoading] = useState(false);

  // PDFs & Lesson Resources state
  const [lessons, setLessons] = useState<LessonOption[]>([]);
  const [resources, setResources] = useState<CourseResourceRow[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [pdfTitle, setPdfTitle] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [resourceType, setResourceType] = useState<"pdf" | "html">("pdf");
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [savingPdf, setSavingPdf] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  // HTML Quizzes state
  const [quizzes, setQuizzes] = useState<CourseHtmlQuizRow[]>([]);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");
  const [quizDifficulty, setQuizDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [quizMinutes, setQuizMinutes] = useState("15");
  const [quizSourceMode, setQuizSourceMode] = useState<QuizSourceMode>("code");
  const [quizHtmlCode, setQuizHtmlCode] = useState("");
  const [quizExternalUrl, setQuizExternalUrl] = useState("");
  const [quizPublished, setQuizPublished] = useState(true);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const htmlFileRef = useRef<HTMLInputElement>(null);

  const loadAll = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);

    const [lessonsRes, quizzesRes] = await Promise.all([
      supabase.from("lessons").select("id, title").eq("course_id", courseId).order("sort_order"),
      supabase
        .from("html_quizzes")
        .select("id, title, description, difficulty, estimated_minutes, source_type, html_content, external_url, is_published")
        .eq("course_id", courseId)
        .order("sort_order"),
    ]);

    const lessonRows = (lessonsRes.data as LessonOption[] | null) || [];
    setLessons(lessonRows);
    setSelectedLessonId((prev) => (prev && lessonRows.some((l) => l.id === prev) ? prev : lessonRows[0]?.id || ""));
    setQuizzes((quizzesRes.data as CourseHtmlQuizRow[] | null) || []);

    if (lessonRows.length > 0) {
      const lessonTitleMap = Object.fromEntries(lessonRows.map((l) => [l.id, l.title]));
      const { data: resData } = await supabase
        .from("lesson_resources")
        .select("id, lesson_id, title, file_url, file_type")
        .in(
          "lesson_id",
          lessonRows.map((l) => l.id)
        )
        .order("sort_order");

      setResources(
        (resData || []).map((r) => ({
          ...r,
          lesson_title: lessonTitleMap[r.lesson_id] || "درس",
        }))
      );
    } else {
      setResources([]);
    }

    setLoading(false);
  }, [courseId]);

  useEffect(() => {
    if (open && courseId) {
      void loadAll();
    }
  }, [open, courseId, loadAll]);

  if (!open || !courseId) return null;

  const handleUploadResourceFile = async (file: File) => {
    if (file.size > 25 * 1024 * 1024) {
      toast.error("حجم الملف يجب أن يكون أقل من 25 ميجا");
      return;
    }
    setUploadingPdf(true);
    try {
      const ext = file.name.split(".").pop() || "pdf";
      const fileName = `course-pdfs/${courseId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("media")
        .upload(fileName, file, { cacheControl: "3600", upsert: false });
      if (upErr) throw upErr;

      const { data } = supabase.storage.from("media").getPublicUrl(fileName);
      setPdfUrl(data.publicUrl);
      const uploadedExt = ext.toLowerCase();
      setResourceType(uploadedExt === "html" || uploadedExt === "htm" ? "html" : "pdf");
      if (!pdfTitle.trim()) {
        setPdfTitle(file.name.replace(/\.[^.]+$/, ""));
      }
      toast.success("تم رفع ملف PDF بنجاح");
    } catch (e) {
      toast.error("فشل رفع الملف", { description: e instanceof Error ? e.message : "خطأ غير معروف" });
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleAddPdf = async (e: FormEvent) => {
    e.preventDefault();
    if (!pdfTitle.trim() || !pdfUrl.trim()) {
      toast.error("أدخل عنوان الملف ورابطه أو قم برفعه");
      return;
    }
    if (!isExternalHttpUrl(pdfUrl)) {
      toast.error("أدخل رابطًا صحيحًا يبدأ بـ http:// أو https://");
      return;
    }

    setSavingPdf(true);
    let targetLessonId = selectedLessonId;

    // Auto-create a default lesson for course attachments if the course has no lessons yet
    if (!targetLessonId) {
      const { data: createdLesson, error: lessonErr } = await supabase
        .from("lessons")
        .insert({
          course_id: courseId,
          title: "مرفقات وملفات الكورس",
          sort_order: 1,
          is_published: true,
          is_preview: false,
        })
        .select("id")
        .single();

      if (lessonErr || !createdLesson) {
        toast.error("تعذّر إنشاء قسم للمرفقات", { description: lessonErr?.message });
        setSavingPdf(false);
        return;
      }
      targetLessonId = createdLesson.id;
    }

    const { error } = await supabase.from("lesson_resources").insert({
      lesson_id: targetLessonId,
      title: pdfTitle.trim(),
      file_url: pdfUrl.trim(),
      file_type: resourceType,
      sort_order: resources.length + 1,
    });

    if (error) {
      toast.error("تعذّر حفظ الملف", { description: error.message });
    } else {
      toast.success("تمت إضافة ملف PDF للكورس");
      setPdfTitle("");
      setPdfUrl("");
      setResourceType("pdf");
      await loadAll();
    }
    setSavingPdf(false);
  };

  const handleDeleteResource = async (id: string) => {
    if (!confirm("هل تريد حذف هذا الملف؟")) return;
    await supabase.from("lesson_resources").delete().eq("id", id);
    toast.success("تم حذف الملف");
    await loadAll();
  };

  const handleHtmlFilePick = async (file: File) => {
    try {
      const text = await file.text();
      setQuizHtmlCode(text);
      setQuizSourceMode("code");
      if (!quizTitle.trim()) {
        setQuizTitle(file.name.replace(/\.[^.]+$/, ""));
      }
      toast.success(`تم استيراد الكود من "${file.name}"`);
    } catch {
      toast.error("تعذّر قراءة الملف");
    }
  };

  const handleAddQuiz = async (e: FormEvent) => {
    e.preventDefault();
    if (!quizTitle.trim()) {
      toast.error("أدخل عنوان الاختبار التفاعلي");
      return;
    }
    if (quizSourceMode === "code" && !quizHtmlCode.trim()) {
      toast.error("أدخل كود HTML / البرمجة أو ارفع ملف HTML");
      return;
    }
    if (quizSourceMode === "url" && !quizExternalUrl.trim()) {
      toast.error("أدخل رابط الاختبار الخارجي");
      return;
    }
    if (quizSourceMode === "url" && !isExternalHttpUrl(quizExternalUrl)) {
      toast.error("أدخل رابطًا صحيحًا يبدأ بـ http:// أو https://");
      return;
    }

    setSavingQuiz(true);
    const { error } = await supabase.from("html_quizzes").insert({
      course_id: courseId,
      title: quizTitle.trim(),
      description: quizDescription.trim() || null,
      difficulty: quizDifficulty,
      estimated_minutes: Number(quizMinutes) || 15,
      source_type: quizSourceMode,
      html_content: quizSourceMode === "code" ? quizHtmlCode : null,
      external_url: quizSourceMode === "url" ? quizExternalUrl.trim() : null,
      is_published: quizPublished,
      access_type: "course",
      sort_order: quizzes.length + 1,
    });

    if (error) {
      toast.error("تعذّر إضافة الاختبار التفاعلي", { description: error.message });
    } else {
      toast.success("تمت إضافة الاختبار التفاعلي للكورس بنجاح");
      setQuizTitle("");
      setQuizDescription("");
      setQuizHtmlCode("");
      setQuizExternalUrl("");
      setShowPreview(false);
      await loadAll();
    }
    setSavingQuiz(false);
  };

  const handleToggleQuizPublish = async (quiz: CourseHtmlQuizRow) => {
    const { error } = await supabase
      .from("html_quizzes")
      .update({ is_published: !quiz.is_published })
      .eq("id", quiz.id);

    if (error) {
      toast.error("تعذّر تحديث الحالة", { description: error.message });
    } else {
      await loadAll();
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    if (!confirm("هل تريد حذف هذا الاختبار التفاعلي؟")) return;
    await supabase.from("html_quizzes").delete().eq("id", id);
    toast.success("تم حذف الاختبار");
    await loadAll();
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
          <div className="min-w-0">
            <h2 className="text-lg font-bold truncate">ملفات PDF والاختبارات التفاعلية</h2>
            <p className="text-xs text-muted-foreground truncate">الكورس: {courseTitle}</p>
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

        {/* Sub-tabs */}
        <div className="flex gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("pdf")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
              activeTab === "pdf"
                ? "bg-white dark:bg-slate-900 text-primary shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileText className="h-4 w-4" />
            ملفات PDF والمرفقات ({resources.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("html")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
              activeTab === "html"
                ? "bg-white dark:bg-slate-900 text-primary shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Code2 className="h-4 w-4" />
            اختبارات تفاعلية HTML / كود ({quizzes.length})
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-32 rounded-xl" />
          </div>
        ) : activeTab === "pdf" ? (
          <div className="space-y-5">
            <form
              onSubmit={handleAddPdf}
              className="rounded-2xl border border-border bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3"
            >
              <h3 className="text-sm font-bold">إضافة ملف PDF أو HTML للكورس</h3>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">عنوان الملف *</Label>
                  <Input
                    value={pdfTitle}
                    onChange={(e) => setPdfTitle(e.target.value)}
                    placeholder="مثال: ملزمة الفصل الأول PDF"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">الدرس المرتبط</Label>
                  {lessons.length > 0 ? (
                    <select
                      value={selectedLessonId}
                      onChange={(e) => setSelectedLessonId(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {lessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="h-9 flex items-center rounded-md border border-dashed border-border px-3 text-xs text-muted-foreground">
                      سيُنشأ قسم «مرفقات وملفات الكورس» تلقائياً
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold">رفع ملف أو لصق رابط (PDF / HTML / Google Drive / أي رابط مباشر) *</Label>
                  <div className="flex gap-2">
                    <Input
                      value={pdfUrl}
                      onChange={(e) => setPdfUrl(e.target.value)}
                      placeholder="https://drive.google.com/... أو https://example.com/file.html"
                      dir="ltr"
                      required
                    />
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept=".pdf,.html,.htm,.doc,.docx,.ppt,.pptx,.zip"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadResourceFile(f);
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingPdf}
                      onClick={() => pdfInputRef.current?.click()}
                      className="shrink-0"
                    >
                      <Upload className="h-4 w-4 ms-1" />
                      {uploadingPdf ? "جاري الرفع..." : "رفع PDF"}
                    </Button>
                  </div>
                  <select
                    value={resourceType}
                    onChange={(e) => setResourceType(e.target.value as "pdf" | "html")}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm sm:max-w-40"
                    aria-label="نوع الملف"
                  >
                    <option value="pdf">PDF</option>
                    <option value="html">HTML</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="hero" size="sm" disabled={savingPdf}>
                  <Plus className="h-4 w-4 ms-1" />
                  {savingPdf ? "جاري الحفظ..." : "إضافة الملف"}
                </Button>
              </div>
            </form>

            {/* Existing PDFs list */}
            <div className="rounded-xl border border-border overflow-hidden">
              {resources.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  لا توجد ملفات PDF مضافة لهذا الكورس بعد.
                </div>
              ) : (
                <ul className="divide-y divide-border max-h-64 overflow-y-auto">
                  {resources.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 p-3 hover:bg-muted/30">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{r.title}</div>
                          <div className="text-[11px] text-muted-foreground truncate">الدرس: {r.lesson_title}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={r.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-primary hover:bg-primary/10"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          فتح
                        </a>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleDeleteResource(r.id)}
                          className="text-destructive hover:text-destructive h-8 w-8 p-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <form
              onSubmit={handleAddQuiz}
              className="rounded-2xl border border-border bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">إضافة اختبار تفاعلي (HTML / كود برمجي)</h3>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuizSourceMode("code")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                      quizSourceMode === "code"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    كود HTML / ملف
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizSourceMode("url")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                      quizSourceMode === "url"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    رابط خارجي
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold">عنوان الاختبار *</Label>
                  <Input
                    value={quizTitle}
                    onChange={(e) => setQuizTitle(e.target.value)}
                    placeholder="مثال: اختبار تفاعلي على الوحدة الأولى"
                    required
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold">وصف مختصر</Label>
                  <Input
                    value={quizDescription}
                    onChange={(e) => setQuizDescription(e.target.value)}
                    placeholder="تعليمات أو وصف سريع للاختبار..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">المستوى</Label>
                  <select
                    value={quizDifficulty}
                    onChange={(e) => setQuizDifficulty(e.target.value as "easy" | "medium" | "hard")}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="easy">سهل</option>
                    <option value="medium">متوسط</option>
                    <option value="hard">صعب</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">المدة التقديرية (بالدقائق)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={quizMinutes}
                    onChange={(e) => setQuizMinutes(e.target.value)}
                    dir="ltr"
                  />
                </div>
              </div>

              {quizSourceMode === "code" ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label className="text-xs font-semibold">كود الاختبار (HTML / CSS / JS) *</Label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={htmlFileRef}
                        type="file"
                        accept=".html,.htm,.txt"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleHtmlFilePick(f);
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => htmlFileRef.current?.click()}
                        className="h-7 text-xs"
                      >
                        <Upload className="h-3.5 w-3.5 ms-1" />
                        استيراد ملف HTML
                      </Button>
                      {quizHtmlCode.trim() && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShowPreview((p) => !p)}
                          className="h-7 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5 ms-1" />
                          {showPreview ? "إخفاء المعاينة" : "معاينة حية"}
                        </Button>
                      )}
                    </div>
                  </div>
                  <Textarea
                    value={quizHtmlCode}
                    onChange={(e) => setQuizHtmlCode(e.target.value)}
                    rows={6}
                    dir="ltr"
                    placeholder="<!DOCTYPE html><html>...</html>"
                    className="font-mono text-xs"
                  />
                  {showPreview && quizHtmlCode.trim() && (
                    <div className="rounded-xl border border-border overflow-hidden bg-white">
                      <iframe
                        title="معاينة الاختبار"
                        srcDoc={quizHtmlCode}
                        sandbox="allow-scripts allow-forms"
                        className="w-full h-64 border-0"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">رابط الاختبار الخارجي *</Label>
                  <Input
                    value={quizExternalUrl}
                    onChange={(e) => setQuizExternalUrl(e.target.value)}
                    placeholder="https://..."
                    dir="ltr"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quizPublished}
                    onChange={(e) => setQuizPublished(e.target.checked)}
                    className="rounded"
                  />
                  <span>نشر الاختبار مباشرة في صفحة الكورس</span>
                </label>

                <Button type="submit" variant="hero" size="sm" disabled={savingQuiz}>
                  <Plus className="h-4 w-4 ms-1" />
                  {savingQuiz ? "جاري الحفظ..." : "إضافة الاختبار"}
                </Button>
              </div>
            </form>

            {/* Existing Course HTML Quizzes */}
            <div className="rounded-xl border border-border overflow-hidden">
              {quizzes.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  لا توجد اختبارات تفاعلية مرتبطة بهذا الكورس بعد.
                </div>
              ) : (
                <ul className="divide-y divide-border max-h-64 overflow-y-auto">
                  {quizzes.map((q) => (
                    <li key={q.id} className="flex items-center justify-between gap-3 p-3 hover:bg-muted/30">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold truncate">{q.title}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              q.is_published
                                ? "bg-emerald-500/15 text-emerald-700"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {q.is_published ? "منشور" : "مسودة"}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {q.source_type === "url" ? "رابط خارجي" : "كود HTML تفاعلي"} • {q.estimated_minutes || 15} دقيقة
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleToggleQuizPublish(q)}
                          className="h-8 text-xs"
                        >
                          {q.is_published ? "إخفاء" : "نشر"}
                        </Button>
                        <Link
                          to="/quizzes/$quizId"
                          params={{ quizId: q.id }}
                          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary hover:bg-primary/10"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          عرض
                        </Link>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleDeleteQuiz(q.id)}
                          className="text-destructive hover:text-destructive h-8 w-8 p-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
