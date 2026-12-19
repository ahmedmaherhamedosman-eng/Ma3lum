import { supabase } from "@/integrations/supabase/client";

/**
 * Certificate issuance (adopted design 2026-12-19):
 * - Only after 100% lesson completion AND passing the comprehensive
 *   final quiz (html_quiz_id='full', course-level) at >= 50%.
 * - Each certificate gets a unique human verification serial
 *   MA-YYYY-NNNNNN stored in certificates.verification_code
 *   (UNIQUE in DB); QR/verification page look it up at
 *   /certificates/<serial>.
 */
function makeSerial(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `MA-${year}-${rand}`;
}

export async function issueCertificateIfEligible(
  userId: string,
  courseId: string,
  quizScore?: number | null
): Promise<{ id: string; verification_code: string } | null> {
  const { data: existing } = await supabase
    .from("certificates")
    .select("id, verification_code")
    .eq("user_id", userId)
    .eq("course_id", courseId)
    .maybeSingle();
  if (existing) return existing;

  const [{ data: course }, { data: enrollment }, { data: attempts }] =
    await Promise.all([
      supabase
        .from("courses")
        .select("certificate_requirement")
        .eq("id", courseId)
        .maybeSingle(),
      supabase
        .from("enrollments")
        .select("progress_percentage")
        .eq("user_id", userId)
        .eq("course_id", courseId)
        .maybeSingle(),
      supabase
        .from("quiz_attempts")
        .select("percentage")
        .eq("user_id", userId)
        .eq("course_id", courseId)
        .eq("html_quiz_id", "full")
        .is("lesson_id", null)
        .order("percentage", { ascending: false })
        .limit(1),
    ]);

  if (!course || course.certificate_requirement === "none") return null;
  if ((enrollment?.progress_percentage ?? 0) < 100) return null;
  const bestFinal = attempts?.[0]?.percentage ?? null;
  if (bestFinal === null || bestFinal < 50) return null;

  for (let i = 0; i < 5; i++) {
    const { data: created, error } = await supabase
      .from("certificates")
      .insert({
        user_id: userId,
        course_id: courseId,
        quiz_score: bestFinal ?? quizScore ?? null,
        verification_code: makeSerial(),
      })
      .select("id, verification_code")
      .maybeSingle();
    if (created) return created;
    if (error && !/duplicate|unique/i.test(error.message)) return null;
  }
  return null;
}
