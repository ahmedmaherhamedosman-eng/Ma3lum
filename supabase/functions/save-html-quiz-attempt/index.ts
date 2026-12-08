import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const responseHeaders = {
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Content-Type": "application/json",
  },
};

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, responseHeaders);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, ...responseHeaders });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userRes?.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, ...responseHeaders });
    }

    // Always use authenticated user from session, never trust user_id from client/iframe
    const userId = userRes.user.id;
    const body = await req.json();

    const quizId = String(body.quiz_id || "").trim();
    const score = Number(body.score);
    const total = Number(body.total);
    const durationSeconds = body.duration_seconds !== undefined && body.duration_seconds !== null
      ? Math.max(0, Math.round(Number(body.duration_seconds)))
      : null;
    const wrongIds = Array.isArray(body.wrong_question_ids) ? body.wrong_question_ids : null;

    if (!quizId || Number.isNaN(score) || Number.isNaN(total) || total <= 0) {
      return new Response(JSON.stringify({ error: "Invalid quiz result payload" }), {
        status: 400,
        ...responseHeaders,
      });
    }

    const clampedScore = Math.max(0, Math.min(score, total));
    const percentage = Math.round((clampedScore / total) * 100);

    // Fetch authoritative quiz metadata
    const { data: quizRow, error: quizErr } = await supabaseAdmin
      .from("html_quizzes")
      .select("id, course_id, lesson_id")
      .eq("id", quizId)
      .maybeSingle();

    if (quizErr || !quizRow) {
      return new Response(JSON.stringify({ error: "Quiz not found" }), { status: 404, ...responseHeaders });
    }

    const resolvedCourseId = quizRow.course_id || (body.course_id ? String(body.course_id) : null);
    const resolvedLessonId = quizRow.lesson_id || (body.lesson_id ? String(body.lesson_id) : null);

    // Compute attempt_number on the server
    const { data: lastAttempt } = await supabaseAdmin
      .from("html_quiz_attempts")
      .select("attempt_number")
      .eq("user_id", userId)
      .eq("quiz_id", quizId)
      .order("attempt_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const attemptNumber = (lastAttempt?.attempt_number || 0) + 1;

    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("html_quiz_attempts")
      .insert({
        user_id: userId,
        quiz_id: quizId,
        lesson_id: resolvedLessonId,
        course_id: resolvedCourseId,
        attempt_number: attemptNumber,
        score: clampedScore,
        total,
        percentage,
        duration_seconds: durationSeconds,
        wrong_question_ids: wrongIds,
      })
      .select("*")
      .single();

    if (insertErr || !inserted) {
      return new Response(JSON.stringify({ error: insertErr?.message || "Insert failed" }), {
        status: 500,
        ...responseHeaders,
      });
    }

    // Mark lesson as completed in lesson_progress if linked to a lesson & course
    if (resolvedLessonId && resolvedCourseId) {
      await supabaseAdmin.from("lesson_progress").upsert(
        {
          user_id: userId,
          lesson_id: resolvedLessonId,
          course_id: resolvedCourseId,
          completed: true,
          last_watched_at: new Date().toISOString(),
        },
        { onConflict: "user_id,lesson_id" }
      );
    }

    return new Response(JSON.stringify({ success: true, attempt: inserted }), responseHeaders);
  } catch (error) {
    console.error("save-html-quiz-attempt error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal error" }),
      { status: 500, ...responseHeaders }
    );
  }
});
