import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Award, BarChart3, Clock, ExternalLink, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  htmlQuizSectionLabels,
  isHtmlQuizSectionId,
  type HtmlQuizAttemptRow,
} from "@/lib/htmlQuizAttempts";

export const Route = createFileRoute("/my-results")({
  head: () => ({ meta: [{ title: "نتائجي — معلوم" }] }),
  component: MyResultsPage,
});

interface QuizGroup {
  key: string;
  quizRecordId: string;
  htmlQuizId: string;
  quizTitle: string;
  courseTitle?: string;
  lessonTitle?: string;
  attempts: HtmlQuizAttemptRow[];
  best: HtmlQuizAttemptRow;
  improvement: number;
}

function MyResultsPage() {
  const [attempts, setAttempts] = useState<HtmlQuizAttemptRow[]>([]);
  const [quizTitles, setQuizTitles] = useState<Record<string, string>>({});
  const [courseTitles, setCourseTitles] = useState<Record<string, string>>({});
  const [lessonTitles, setLessonTitles] = useState<Record<string, string>>({});
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        const uid = session?.user.id;
        setSignedIn(!!uid);
        if (!uid) {
          setAttempts([]);
          return;
        }

        const { data: rows, error: attemptsError } = await supabase
          .from("quiz_attempts")
          .select("*")
          .eq("user_id", uid)
          .not("html_quiz_id", "is", null)
          .order("created_at", { ascending: true })
          .order("attempt_number", { ascending: true });
        if (attemptsError) throw attemptsError;

        const attemptRows = (rows || []) as HtmlQuizAttemptRow[];
        setAttempts(attemptRows);

        const qIds = Array.from(
          new Set(attemptRows.map((a) => a.html_quiz_record_id).filter((id): id is string => !!id))
        );
        const cIds = Array.from(
          new Set(attemptRows.map((a) => a.course_id).filter((id): id is string => !!id))
        );
        const lIds = Array.from(
          new Set(attemptRows.map((a) => a.lesson_id).filter((id): id is string => !!id))
        );

        const [qRes, cRes, lRes] = await Promise.all([
          qIds.length > 0
            ? supabase.from("html_quizzes").select("id, title").in("id", qIds)
            : Promise.resolve({ data: [], error: null }),
          cIds.length > 0
            ? supabase.from("courses").select("id, title").in("id", cIds)
            : Promise.resolve({ data: [], error: null }),
          lIds.length > 0
            ? supabase.from("lessons").select("id, title").in("id", lIds)
            : Promise.resolve({ data: [], error: null }),
        ]);
        if (qRes.error || cRes.error || lRes.error) {
          throw qRes.error || cRes.error || lRes.error;
        }

        setQuizTitles(Object.fromEntries((qRes.data || []).map((q) => [q.id, q.title])));
        setCourseTitles(Object.fromEntries((cRes.data || []).map((c) => [c.id, c.title])));
        setLessonTitles(Object.fromEntries((lRes.data || []).map((l) => [l.id, l.title])));
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : String(loadError));
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const groups = useMemo<QuizGroup[]>(() => {
    const map = new Map<string, HtmlQuizAttemptRow[]>();
    for (const a of attempts) {
      if (!a.html_quiz_record_id || !isHtmlQuizSectionId(a.html_quiz_id)) continue;
      const key = `${a.html_quiz_record_id}:${a.html_quiz_id}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    }

    const result: QuizGroup[] = [];
    for (const [key, list] of map.entries()) {
      const sorted = [...list].sort((a, b) => a.attempt_number - b.attempt_number);
      const best = sorted.reduce((acc, cur) => (cur.percentage > acc.percentage ? cur : acc), sorted[0]);
      const first = sorted[0];
      const latest = sorted[sorted.length - 1];
      const sample = sorted[0];
      const quizRecordId = sample.html_quiz_record_id;
      const htmlQuizId = sample.html_quiz_id;
      if (!quizRecordId || !isHtmlQuizSectionId(htmlQuizId)) continue;
      result.push({
        key,
        quizRecordId,
        htmlQuizId,
        quizTitle: `${quizTitles[quizRecordId] || "اختبار تفاعلي"} — ${htmlQuizSectionLabels[htmlQuizId]}`,
        courseTitle: sample.course_id ? courseTitles[sample.course_id] : undefined,
        lessonTitle: sample.lesson_id ? lessonTitles[sample.lesson_id] : undefined,
        attempts: sorted,
        best,
        improvement: latest.percentage - first.percentage,
      });
    }
    return result;
  }, [attempts, quizTitles, courseTitles, lessonTitles]);

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-background to-card p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-primary/15 p-3 text-primary">
              <BarChart3 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-foreground">نتائجي في الاختبارات</h1>
              <p className="text-sm text-muted-foreground">سجل محاولاتك، أفضل الدرجات، ومستوى التحسّن في كل اختبار</p>
            </div>
          </div>
          <Link to="/dashboard">
            <Button variant="outline" size="sm">
              العودة للوحة الطالب
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-3">
            <h2 className="font-bold text-foreground">تعذّر تحميل النتائج</h2>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
        ) : !signedIn ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-3">
            <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <h2 className="font-bold text-foreground">سجّل الدخول لعرض نتائجك</h2>
            <Link to="/login" search={{ redirect: "/my-results" }}>
              <Button variant="hero" size="sm">تسجيل الدخول</Button>
            </Link>
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-3">
            <BarChart3 className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <h2 className="font-bold text-foreground">لا توجد نتائج مسجلة بعد</h2>
            <p className="text-sm text-muted-foreground">عند إتمام أي اختبار تفاعلي، ستظهر محاولاتك ودرجاتك هنا تلقائياً.</p>
            <Link to="/quizzes">
              <Button variant="hero" size="sm">
                استعرض الاختبارات
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((g) => (
              <div key={g.key} className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">{g.quizTitle}</h2>
                    {(g.courseTitle || g.lessonTitle) && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {g.courseTitle}
                        {g.lessonTitle ? ` • ${g.lessonTitle}` : ""}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700">
                      <Award className="h-3.5 w-3.5" />
                      أفضل نتيجة: {g.best.score}/{g.best.total} ({g.best.percentage}%)
                    </span>
                    {g.attempts.length > 1 && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                          g.improvement >= 0 ? "bg-sky-500/15 text-sky-700" : "bg-amber-500/15 text-amber-700"
                        }`}
                      >
                        <TrendingUp className="h-3.5 w-3.5" />
                        {g.improvement >= 0 ? `+${g.improvement}% تحسّن` : `${g.improvement}%`}
                      </span>
                    )}
                    <Link to="/quizzes/$quizId" params={{ quizId: g.quizRecordId }}>
                      <Button variant="outline" size="sm" className="h-7 text-xs gap-1">
                        <ExternalLink className="h-3 w-3" />
                        إعادة المحاولة
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Improvement bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>نسبة الإتقان (أفضل محاولة)</span>
                    <span className="font-bold text-foreground">{g.best.percentage}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, g.best.percentage))}%` }}
                    />
                  </div>
                </div>

                {/* Attempts list */}
                <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                  {g.attempts.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm bg-background/50">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-foreground">المحاولة {a.attempt_number}:</span>
                        <span className="font-semibold text-primary" dir="ltr">
                          {a.score}/{a.total} ({a.percentage}%)
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {a.duration_seconds !== null && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {Math.floor(a.duration_seconds / 60)}:{String(a.duration_seconds % 60).padStart(2, "0")}
                          </span>
                        )}
                        <span>
                          {new Date(a.created_at).toLocaleDateString("ar-EG", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
