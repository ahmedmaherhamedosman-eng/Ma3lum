import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const responseHeaders = {
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Content-Type": "application/json",
  },
};

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

async function sendWhatsAppIfConfigured(phone: string | null | undefined, message: string) {
  const webhookUrl = Deno.env.get("WHATSAPP_WEBHOOK_URL");
  if (!webhookUrl || !phone) return;
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(Deno.env.get("WHATSAPP_WEBHOOK_TOKEN")
          ? { Authorization: `Bearer ${Deno.env.get("WHATSAPP_WEBHOOK_TOKEN")}` }
          : {}),
      },
      body: JSON.stringify({ phone, message }),
    });
  } catch (err) {
    console.error("WhatsApp webhook error:", err);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, responseHeaders);

  try {
    const now = new Date();
    const nowIso = now.toISOString();
    const in65MinIso = new Date(now.getTime() + 65 * 60 * 1000).toISOString();
    const minus10MinIso = new Date(now.getTime() - 10 * 60 * 1000).toISOString();
    const plus2MinIso = new Date(now.getTime() + 2 * 60 * 1000).toISOString();

    let reminded1hCount = 0;
    let remindedStartCount = 0;

    // 1. 1-hour before reminders
    const { data: due1h } = await supabaseAdmin
      .from("student_scheduled_sessions")
      .select("id, teacher_id, student_user_id, title, session_time, scheduled_at, meeting_url")
      .eq("status", "scheduled")
      .is("reminded_1h_at", null)
      .gte("scheduled_at", nowIso)
      .lte("scheduled_at", in65MinIso);

    for (const s of due1h || []) {
      const [{ data: studentProfile }, { data: teacherApp }] = await Promise.all([
        supabaseAdmin.from("profiles").select("full_name, phone").eq("user_id", s.student_user_id).maybeSingle(),
        supabaseAdmin
          .from("teacher_applications")
          .select("full_name, phone, instructor_user_id")
          .eq("id", s.teacher_id)
          .maybeSingle(),
      ]);

      const studentMsg = `⏰ تذكير: حصتك المباشرة "${s.title}" مع أ. ${teacherApp?.full_name || "المعلم"} تبدأ خلال ساعة (الساعة ${s.session_time}). رابط الدخول: ${s.meeting_url}`;
      const teacherMsg = `⏰ تذكير: حصتك المباشرة "${s.title}" مع الطالب ${studentProfile?.full_name || "الطالب"} تبدأ خلال ساعة (الساعة ${s.session_time}). رابط الدخول: ${s.meeting_url}`;

      const notifs: Array<{ user_id: string; title: string; message: string; link: string }> = [
        {
          user_id: s.student_user_id,
          title: "⏰ تذكير قبل الحصة بساعة",
          message: studentMsg,
          link: "/dashboard",
        },
      ];
      if (teacherApp?.instructor_user_id) {
        notifs.push({
          user_id: teacherApp.instructor_user_id,
          title: "⏰ تذكير قبل الحصة بساعة",
          message: teacherMsg,
          link: "/instructor/students",
        });
      }

      await Promise.all([
        supabaseAdmin.from("user_notifications").insert(notifs),
        sendWhatsAppIfConfigured(studentProfile?.phone, studentMsg),
        sendWhatsAppIfConfigured(teacherApp?.phone, teacherMsg),
        supabaseAdmin
          .from("student_scheduled_sessions")
          .update({ reminded_1h_at: nowIso })
          .eq("id", s.id),
      ]);
      reminded1hCount++;
    }

    // 2. Start-time reminders
    const { data: dueStart } = await supabaseAdmin
      .from("student_scheduled_sessions")
      .select("id, teacher_id, student_user_id, title, session_time, scheduled_at, meeting_url")
      .eq("status", "scheduled")
      .is("reminded_start_at", null)
      .gte("scheduled_at", minus10MinIso)
      .lte("scheduled_at", plus2MinIso);

    for (const s of dueStart || []) {
      const [{ data: studentProfile }, { data: teacherApp }] = await Promise.all([
        supabaseAdmin.from("profiles").select("full_name, phone").eq("user_id", s.student_user_id).maybeSingle(),
        supabaseAdmin
          .from("teacher_applications")
          .select("full_name, phone, instructor_user_id")
          .eq("id", s.teacher_id)
          .maybeSingle(),
      ]);

      const studentMsg = `🔴 حان الآن موعد حصتك المباشرة "${s.title}" مع أ. ${teacherApp?.full_name || "المعلم"}! رابط الدخول: ${s.meeting_url}`;
      const teacherMsg = `🔴 حان الآن موعد حصتك المباشرة "${s.title}" مع الطالب ${studentProfile?.full_name || "الطالب"}! رابط الدخول: ${s.meeting_url}`;

      const notifs: Array<{ user_id: string; title: string; message: string; link: string }> = [
        {
          user_id: s.student_user_id,
          title: "🔴 بدأت حصتك المباشرة الآن",
          message: studentMsg,
          link: "/dashboard",
        },
      ];
      if (teacherApp?.instructor_user_id) {
        notifs.push({
          user_id: teacherApp.instructor_user_id,
          title: "🔴 بدأت حصتك المباشرة الآن",
          message: teacherMsg,
          link: "/instructor/students",
        });
      }

      await Promise.all([
        supabaseAdmin.from("user_notifications").insert(notifs),
        sendWhatsAppIfConfigured(studentProfile?.phone, studentMsg),
        sendWhatsAppIfConfigured(teacherApp?.phone, teacherMsg),
        supabaseAdmin
          .from("student_scheduled_sessions")
          .update({ reminded_start_at: nowIso })
          .eq("id", s.id),
      ]);
      remindedStartCount++;
    }

    return new Response(
      JSON.stringify({ success: true, reminded1hCount, remindedStartCount }),
      responseHeaders
    );
  } catch (error) {
    console.error("send-session-reminders error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Internal error" }),
      { status: 500, ...responseHeaders }
    );
  }
});
