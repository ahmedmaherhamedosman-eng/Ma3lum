import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { htmlQuizSectionLabels, isHtmlQuizSectionId } from "@/lib/htmlQuizAttempts";

export const Route = createFileRoute("/admin/quiz-results")({
  head: () => ({ meta: [{ title: "نتائج الطلاب — لوحة التحكم" }] }),
  component: AdminQuizResultsPage,
});

interface ResultRow {
  id: string;
  student_id: string;
  student_name: string;
  quiz_filter_id: string;
  quiz_title: string;
  quiz_kind: "HTML" | "MCQ";
  course_id: string | null;
  course_title: string;
  lesson_id: string | null;
  lesson_title: string;
  attempt_number: number;
  score_label: string;
  percentage: number;
  duration_seconds: number | null;
  created_at: string;
}

interface CourseOption {
  id: string;
  title: string;
}

interface LessonOption {
  id: string;
  course_id: string;
  title: string;
  sort_order: number;
  created_at: string;
}

function formatDuration(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return "—";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function AdminQuizResultsPage() {
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [lessons, setLessons] = useState<LessonOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [quizFilter, setQuizFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [lessonFilter, setLessonFilter] = useState("all");
  const [studentFilter, setStudentFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        legacyHtmlAttemptsRes,
        attemptsRes,
        coursesRes,
        lessonsRes,
        htmlQuizzesRes,
        mcqQuizzesRes,
        profilesRes,
      ] = await Promise.all([
        supabase
          .from("html_quiz_attempts")
          .select("id, user_id, quiz_id, attempt_number, score, total, percentage, duration_seconds, lesson_id, course_id, created_at")
          .order("created_at", { ascending: true }),
        supabase
          .from("quiz_attempts")
          .select("id, user_id, quiz_id, html_quiz_record_id, html_quiz_id, lesson_id, course_id, attempt_number, score, total, percentage, duration_seconds, created_at, completed_at")
          .order("created_at", { ascending: true }),
        supabase.from("courses").select("id, title").order("title"),
        supabase.from("lessons").select("id, course_id, title, sort_order, created_at").order("sort_order").order("created_at").order("id"),
        supabase.from("html_quizzes").select("id, title, course_id, lesson_id"),
        supabase.from("quizzes").select("id, title, course_id"),
        supabase.from("profiles").select("user_id, full_name"),
      ]);

      const queryErrors = [
        legacyHtmlAttemptsRes.error,
        attemptsRes.error,
        coursesRes.error,
        lessonsRes.error,
        htmlQuizzesRes.error,
        mcqQuizzesRes.error,
        profilesRes.error,
      ].filter((error) => error !== null);
      if (queryErrors.length > 0) {
        toast.error("تعذّر تحميل بعض بيانات نتائج الطلاب", {
          description: queryErrors.map((error) => error.message).join("، "),
        });
      }

      const courseList = coursesRes.data || [];
      const lessonList = (lessonsRes.data || []) as LessonOption[];
      setCourses(courseList);
      setLessons(lessonList);

      const studentMap = new Map<string, string>();
      for (const profile of profilesRes.data || []) {
        studentMap.set(profile.user_id, profile.full_name || "طالب");
      }
      const courseMap = new Map(courseList.map((course) => [course.id, course.title]));
      const lessonMap = new Map(lessonList.map((lesson) => [lesson.id, lesson]));
      const courseLessonsMap = new Map<string, LessonOption[]>();
      for (const lesson of lessonList) {
        const courseLessons = courseLessonsMap.get(lesson.course_id) || [];
        courseLessons.push(lesson);
        courseLessonsMap.set(lesson.course_id, courseLessons);
      }
      const htmlQuizMap = new Map((htmlQuizzesRes.data || []).map((quiz) => [quiz.id, quiz]));
      const mcqQuizMap = new Map((mcqQuizzesRes.data || []).map((quiz) => [quiz.id, quiz]));

      const htmlRows: ResultRow[] = (attemptsRes.data || [])
        .filter((attempt) => attempt.html_quiz_id !== null || attempt.html_quiz_record_id !== null)
        .map((attempt) => {
          const recordId = attempt.html_quiz_record_id || attempt.quiz_id || "unknown";
          const quiz = htmlQuizMap.get(recordId);
          const sectionId = isHtmlQuizSectionId(attempt.html_quiz_id) ? attempt.html_quiz_id : null;
          const baseLessonId = attempt.lesson_id || quiz?.lesson_id || null;
          const courseId = attempt.course_id || quiz?.course_id || (baseLessonId ? lessonMap.get(baseLessonId)?.course_id : null) || null;
          const sectionIndex = sectionId && sectionId !== "full" ? Number(sectionId.slice(1)) - 1 : -1;
          const lessonId = baseLessonId || (
            sectionIndex >= 0 && courseId
              ? courseLessonsMap.get(courseId)?.[sectionIndex]?.id || null
              : null
          );
          const sectionLabel = sectionId ? ` — ${htmlQuizSectionLabels[sectionId]}` : "";
          return {
            id: `html-${attempt.id}`,
            student_id: attempt.user_id,
            student_name: studentMap.get(attempt.user_id) || "طالب",
            quiz_filter_id: `html:${recordId}:${sectionId || "legacy"}`,
            quiz_title: `${quiz?.title || "اختبار تفاعلي"}${sectionLabel}`,
            quiz_kind: "HTML",
            course_id: courseId,
            course_title: courseId ? courseMap.get(courseId) || "—" : "—",
            lesson_id: lessonId,
            lesson_title: lessonId
              ? lessonMap.get(lessonId)?.title || "—"
              : sectionId === "full" ? "الاختبار الشامل" : "—",
            attempt_number: attempt.attempt_number,
            score_label: `${attempt.score}/${attempt.total}`,
            percentage: Number(attempt.percentage ?? 0),
            duration_seconds: attempt.duration_seconds,
            created_at: attempt.created_at || attempt.completed_at,
          };
        });

      const legacyHtmlRows: ResultRow[] = (legacyHtmlAttemptsRes.data || []).map((attempt) => {
        const quiz = htmlQuizMap.get(attempt.quiz_id);
        const courseId = attempt.course_id || quiz?.course_id || null;
        const lessonId = attempt.lesson_id || quiz?.lesson_id || null;
        return {
          id: `legacy-html-${attempt.id}`,
          student_id: attempt.user_id,
          student_name: studentMap.get(attempt.user_id) || "طالب",
          quiz_filter_id: `html:${attempt.quiz_id}:legacy`,
          quiz_title: quiz?.title || "اختبار تفاعلي",
          quiz_kind: "HTML",
          course_id: courseId,
          course_title: courseId ? courseMap.get(courseId) || "—" : "—",
          lesson_id: lessonId,
          lesson_title: lessonId ? lessonMap.get(lessonId)?.title || "—" : "—",
          attempt_number: attempt.attempt_number,
          score_label: `${attempt.score}/${attempt.total}`,
          percentage: Number(attempt.percentage ?? 0),
          duration_seconds: attempt.duration_seconds,
          created_at: attempt.created_at,
        };
      });

      const mcqAttempts = (attemptsRes.data || [])
        .filter((attempt) => attempt.html_quiz_id === null && attempt.html_quiz_record_id === null && attempt.quiz_id !== null)
        .sort((a, b) => (a.completed_at || a.created_at).localeCompare(b.completed_at || b.created_at));
      const mcqCounter = new Map<string, number>();
      const mcqRows: ResultRow[] = mcqAttempts.map((attempt) => {
        const quizId = attempt.quiz_id || "unknown";
        const counterKey = `${attempt.user_id}__${quizId}`;
        const attemptNumber = (mcqCounter.get(counterKey) || 0) + 1;
        mcqCounter.set(counterKey, attemptNumber);
        const quiz = mcqQuizMap.get(quizId);
        const courseId = attempt.course_id || quiz?.course_id || null;
        return {
          id: `mcq-${attempt.id}`,
          student_id: attempt.user_id,
          student_name: studentMap.get(attempt.user_id) || "طالب",
          quiz_filter_id: `mcq:${quizId}`,
          quiz_title: quiz?.title || "اختبار MCQ",
          quiz_kind: "MCQ",
          course_id: courseId,
          course_title: courseId ? courseMap.get(courseId) || "—" : "—",
          lesson_id: null,
          lesson_title: "—",
          attempt_number: attemptNumber,
          score_label: `${attempt.score}%`,
          percentage: Number(attempt.score ?? 0),
          duration_seconds: attempt.duration_seconds,
          created_at: attempt.completed_at || attempt.created_at,
        };
      });

      setRows([...htmlRows, ...legacyHtmlRows, ...mcqRows].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    } catch (error) {
      setRows([]);
      toast.error("تعذّر تحميل نتائج الطلاب", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const courseStudentRows = useMemo(
    () => rows.filter((row) =>
      (courseFilter === "all" || row.course_id === courseFilter) &&
      (studentFilter === "all" || row.student_id === studentFilter)
    ),
    [rows, courseFilter, studentFilter]
  );

  const scopedRows = useMemo(
    () => courseStudentRows.filter((row) =>
      lessonFilter === "all" ||
      (lessonFilter === "__no_lesson__" ? row.lesson_id === null : row.lesson_id === lessonFilter)
    ),
    [courseStudentRows, lessonFilter]
  );

  const studentOptions = useMemo(() => {
    const students = new Map<string, string>();
    for (const row of rows) students.set(row.student_id, row.student_name);
    return Array.from(students, ([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "ar"));
  }, [rows]);

  const filteredLessons = useMemo(
    () => lessons.filter((lesson) => courseFilter === "all" || lesson.course_id === courseFilter),
    [lessons, courseFilter]
  );

  const hasUnassignedLessonRows = courseStudentRows.some((row) => row.lesson_id === null);

  const quizAverages = useMemo(() => {
    const map = new Map<string, { quizId: string; title: string; kind: string; sum: number; count: number }>();
    for (const r of scopedRows) {
      const cur = map.get(r.quiz_filter_id) || {
        quizId: r.quiz_filter_id,
        title: r.quiz_title,
        kind: r.quiz_kind,
        sum: 0,
        count: 0,
      };
      cur.sum += r.percentage;
      cur.count += 1;
      map.set(r.quiz_filter_id, cur);
    }
    return Array.from(map.values()).map((v) => ({
      ...v,
      avg: Math.round(v.sum / v.count),
    }));
  }, [scopedRows]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRows.filter((r) => {
      if (quizFilter !== "all" && r.quiz_filter_id !== quizFilter) return false;
      if (!q) return true;
      return [
        r.student_name,
        r.quiz_title,
        r.course_title,
        r.lesson_title,
      ].some((value) => value.toLowerCase().includes(q));
    });
  }, [scopedRows, searchQuery, quizFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-background to-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-primary/15 p-2.5 text-primary">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">نتائج الطلاب في الاختبارات</h1>
              <p className="text-sm text-muted-foreground">متابعة محاولات الطلاب ودرجاتهم ومتوسط كل اختبار</p>
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ms-1 ${loading ? "animate-spin" : ""}`} />
            تحديث
          </Button>
        </div>
      </div>

      {/* Quiz Averages */}
      {!loading && quizAverages.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-foreground">متوسط الدرجات لكل اختبار</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quizAverages.map((q) => (
              <button
                key={q.quizId}
                type="button"
                onClick={() => setQuizFilter(quizFilter === q.quizId ? "all" : q.quizId)}
                className={`rounded-2xl border p-4 text-right transition ${
                  quizFilter === q.quizId
                    ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-foreground truncate">{q.title}</span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-bold">{q.kind}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{q.count} محاولة</span>
                  <span className="text-sm font-extrabold text-primary">المتوسط: {q.avg}%</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search & Filter */}
      <div className="grid gap-3 rounded-2xl border border-border bg-card p-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الطالب أو الاختبار..."
            className="pr-9 h-9"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(e) => {
            setCourseFilter(e.target.value);
            setLessonFilter("all");
            setQuizFilter("all");
          }}
          className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
        >
          <option value="all">كل الكورسات</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
        <select
          value={lessonFilter}
          onChange={(e) => {
            setLessonFilter(e.target.value);
            setQuizFilter("all");
          }}
          className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
        >
          <option value="all">كل الدروس</option>
          {filteredLessons.map((lesson) => (
            <option key={lesson.id} value={lesson.id}>
              {lesson.title}
            </option>
          ))}
          {hasUnassignedLessonRows && <option value="__no_lesson__">اختبار غير مرتبط بدرس</option>}
        </select>
        <select
          value={studentFilter}
          onChange={(e) => {
            setStudentFilter(e.target.value);
            setQuizFilter("all");
          }}
          className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
        >
          <option value="all">كل الطلاب</option>
          {studentOptions.map((student) => (
            <option key={student.id} value={student.id}>
              {student.name}
            </option>
          ))}
        </select>
        <select
          value={quizFilter}
          onChange={(e) => setQuizFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-xs font-medium"
        >
          <option value="all">كل الاختبارات</option>
          {quizAverages.map((q) => (
            <option key={q.quizId} value={q.quizId}>{q.title} ({q.kind})</option>
          ))}
        </select>
      </div>

      {/* Results Table */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الطالب</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الكورس</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الاختبار</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الدرس</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">رقم المحاولة</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">الدرجة/المجموع</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">النسبة</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">المدة</th>
                <th className="text-right p-3.5 font-semibold text-muted-foreground">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-6">
                    <div className="space-y-3">
                      <Skeleton className="h-10 rounded-xl" />
                      <Skeleton className="h-10 rounded-xl" />
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-10 text-center text-muted-foreground">
                    لا توجد نتائج مسجلة مطابقة حالياً.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id} className="border-b border-border/70 hover:bg-muted/30">
                    <td className="p-3.5 font-semibold text-foreground">{r.student_name}</td>
                    <td className="p-3.5 text-foreground">{r.course_title}</td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-foreground">{r.quiz_title}</span>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          {r.quiz_kind}
                        </span>
                      </div>
                    </td>
                    <td className="p-3.5 text-foreground">{r.lesson_title}</td>
                    <td className="p-3.5 font-medium text-muted-foreground">المحاولة {r.attempt_number}</td>
                    <td className="p-3.5 font-bold text-primary" dir="ltr">
                      {r.score_label}
                    </td>
                    <td className="p-3.5 font-semibold text-foreground" dir="ltr">{r.percentage}%</td>
                    <td className="p-3.5 text-muted-foreground" dir="ltr">{formatDuration(r.duration_seconds)}</td>
                    <td className="p-3.5 text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleString("ar-EG", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
