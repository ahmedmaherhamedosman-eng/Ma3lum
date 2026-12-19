import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";

export type HtmlQuizAttemptRow = Tables<"quiz_attempts">;
export type HtmlQuizSectionId = "s1" | "s2" | "s3" | "s4" | "s5" | "full";
export const htmlQuizSectionLabels: Record<HtmlQuizSectionId, string> = {
  s1: "الجزء الأول",
  s2: "الجزء الثاني",
  s3: "الجزء الثالث",
  s4: "الجزء الرابع",
  s5: "الجزء الخامس",
  full: "الاختبار الكامل",
};

export interface HtmlQuizResult {
  quizId: HtmlQuizSectionId;
  score: number;
  total: number;
  wrongIds: Json;
  durationSeconds: number | null;
}

export function isHtmlQuizSectionId(value: unknown): value is HtmlQuizSectionId {
  return value === "s1" || value === "s2" || value === "s3" || value === "s4" || value === "s5" || value === "full";
}

export function parseHtmlQuizResult(value: unknown): HtmlQuizResult | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const payload = value as Record<string, unknown>;
  const rawQuizId = payload.quizId;
  const quizId = rawQuizId === "lesson" ? "full" : rawQuizId;
  const toNumber = (input: unknown) =>
    typeof input === "number" || (typeof input === "string" && input.trim() !== "")
      ? Number(input)
      : Number.NaN;
  const score = toNumber(payload.score);
  const total = toNumber(payload.total);

  if (
    payload.type !== "quiz_result" ||
    !isHtmlQuizSectionId(quizId) ||
    !Number.isSafeInteger(score) ||
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    score < 0 ||
    score > total
  ) {
    return null;
  }

  const wrongIds =
    Array.isArray(payload.wrongIds)
      ? payload.wrongIds.filter(
          (id): id is string | number =>
            typeof id === "string" || (typeof id === "number" && Number.isFinite(id))
        )
      : [];
  const duration =
    payload.duration === undefined || payload.duration === null ? Number.NaN : toNumber(payload.duration);

  return {
    quizId,
    score,
    total,
    wrongIds,
    durationSeconds: Number.isFinite(duration) && duration >= 0 ? Math.round(duration) : null,
  };
}

export async function saveHtmlQuizAttempt(
  quizRecordId: string,
  result: HtmlQuizResult
): Promise<HtmlQuizAttemptRow> {
  const { data, error } = await supabase.rpc("save_html_quiz_attempt", {
    _html_quiz_record_id: quizRecordId,
    _html_quiz_id: result.quizId,
    _score: result.score,
    _total: result.total,
    _wrong_ids: result.wrongIds,
    _duration_seconds: result.durationSeconds,
  });

  if (error) throw error;
  if (!data) throw new Error("The database did not return the saved quiz attempt.");
  return data;
}
