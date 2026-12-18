export interface LessonQuizResource {
  id: string;
  title: string;
  file_url: string;
  file_type: string | null;
  lesson_id: string;
}

const QUIZ_RE = /quiz|اختبار|امتحان|\btest\b/i;

export function isQuizResource(r: { title: string; file_type: string | null }): boolean {
  return QUIZ_RE.test(r.title || "") || QUIZ_RE.test(r.file_type || "");
}

export function quizLabel(title: string): string {
  const t = (title || "").trim();
  if (!t) return "اختبار الدرس";
  if (/^اختبار الدرس/.test(t)) return t;
  return `اختبار الدرس: ${t}`;
}
