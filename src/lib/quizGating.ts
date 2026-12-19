export interface QuizGating { enabled: boolean; passPercentage: number }
export function parseQuizGating(config: unknown): QuizGating {
  const raw = (config && typeof config === "object" ? (config as Record<string, unknown>).quiz_gating : null) as Record<string, unknown> | null;
  const pct = Number(raw?.pass_percentage);
  return { enabled: raw?.enabled === true, passPercentage: Number.isFinite(pct) ? Math.min(100, Math.max(1, pct)) : 50 };
}
