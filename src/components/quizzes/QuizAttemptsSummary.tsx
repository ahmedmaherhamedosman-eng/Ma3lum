import { Link } from "@tanstack/react-router";
import { Award, History, TrendingUp } from "lucide-react";
import {
  htmlQuizSectionLabels,
  isHtmlQuizSectionId,
  type HtmlQuizAttemptRow,
  type HtmlQuizSectionId,
} from "@/lib/htmlQuizAttempts";

export function QuizAttemptsSummary({
  attempts,
  showAllLink = true,
}: {
  attempts: HtmlQuizAttemptRow[];
  showAllLink?: boolean;
}) {
  if (attempts.length === 0) return null;

  const grouped = new Map<HtmlQuizSectionId, HtmlQuizAttemptRow[]>();
  for (const attempt of attempts) {
    if (!isHtmlQuizSectionId(attempt.html_quiz_id)) continue;
    const quizId = attempt.html_quiz_id;
    grouped.set(quizId, [...(grouped.get(quizId) || []), attempt]);
  }
  if (grouped.size === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <h4 className="text-sm font-bold text-foreground">
            محاولاتك السابقة ({attempts.length})
          </h4>
        </div>
      </div>

      {Array.from(grouped.entries()).map(([quizId, rows]) => {
        const sorted = [...rows].sort((a, b) => a.attempt_number - b.attempt_number);
        const best = sorted.reduce((acc, cur) => (cur.percentage > acc.percentage ? cur : acc), sorted[0]);
        const improvement = sorted[sorted.length - 1].percentage - sorted[0].percentage;

        return (
          <div key={quizId} className="space-y-2 border-t border-border/70 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-foreground">{htmlQuizSectionLabels[quizId]}</span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  <Award className="h-3.5 w-3.5" />
                  الأفضل: {best.score}/{best.total} ({best.percentage}%)
                </span>
                {sorted.length > 1 && (
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    improvement >= 0 ? "bg-sky-500/15 text-sky-700" : "bg-amber-500/15 text-amber-700"
                  }`}>
                    <TrendingUp className="h-3.5 w-3.5" />
                    {improvement >= 0 ? `+${improvement}%` : `${improvement}%`}
                  </span>
                )}
              </div>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {sorted.map((attempt) => (
                <div
                  key={attempt.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">المحاولة {attempt.attempt_number}:</span>
                    <span className="font-semibold text-primary" dir="ltr">
                      {attempt.score}/{attempt.total} ({attempt.percentage}%)
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(attempt.created_at).toLocaleDateString("ar-EG", { month: "short", day: "numeric" })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {showAllLink && (
        <div className="flex justify-end">
          <Link to="/my-results" className="text-xs font-semibold text-primary hover:underline">
            عرض كل نتائجي ←
          </Link>
        </div>
      )}
    </div>
  );
}
