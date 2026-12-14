import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const fail = (code: string, error: string, status = 400, detail?: string) =>
  json({ success: false, code, error, ...(detail ? { detail } : {}) }, status);

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// profiles.education_level check constraint historically allows only
// إعدادي/ثانوي/جامعة; normalize synonyms, keep ابتدائي as-is (constraint
// expanded by migration) and fall back gracefully if DB still rejects it.
function normalizeEducation(raw: string | null): string | null {
  if (!raw) return null;
  const v = raw.trim();
  if (["ابتدائي", "ابتدائية", "ابتدائى", "primary"].includes(v)) return "ابتدائي";
  if (["إعدادي", "اعدادي", "متوسط", "متوسطة"].includes(v)) return "إعدادي";
  if (["ثانوي", "ثانوية"].includes(v)) return "ثانوي";
  if (["جامعة", "جامعي", "جامعية"].includes(v)) return "جامعة";
  return v;
}

function arabicCreateError(message: string): { code: string; error: string } {
  const m = message.toLowerCase();
  if (m.includes("already") || m.includes("exists") || m.includes("duplicate"))
    return { code: "USERNAME_TAKEN", error: "اسم المستخدم مستخدم بالفعل، اختر اسمًا آخر" };
  if (m.includes("weak") || m.includes("pwned") || m.includes("leaked") || m.includes("password"))
    return { code: "WEAK_PASSWORD", error: "كلمة المرور ضعيفة أو شائعة جدًا، اختر كلمة أقوى (8 أحرف على الأقل مع أرقام)" };
  if (m.includes("invalid") && m.includes("email"))
    return { code: "INVALID_USERNAME", error: "اسم المستخدم غير صالح، استخدم حروفًا إنجليزية أو أرقامًا" };
  return { code: "CREATE_FAILED", error: "تعذّر إنشاء حساب الطالب، تحقق من البيانات وحاول مرة أخرى" };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return fail("NO_AUTH", "انتهت جلسة تسجيل الدخول، سجّل دخولك مرة أخرى", 401);
    const token = authHeader.replace("Bearer ", "");
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userRes?.user)
      return fail("INVALID_SESSION", "انتهت جلسة تسجيل الدخول، سجّل دخولك مرة أخرى", 401);

    const { data: roleRow, error: roleErr } = await supabaseAdmin
      .from("user_roles").select("role")
      .eq("user_id", userRes.user.id).eq("role", "admin").maybeSingle();
    if (roleErr) return fail("ROLE_CHECK_FAILED", "تعذّر التحقق من صلاحية المدير، حاول مرة أخرى", 500, roleErr.message);
    if (!roleRow) return fail("ADMIN_ONLY", "هذه العملية للمدير فقط", 403);

    const body = await req.json().catch(() => ({}));
    const fullName = String(body.full_name || "").trim();
    const rawUsername = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = body.phone ? String(body.phone).trim() : null;
    const age = body.age ? Number(body.age) : null;
    const educationLevel = normalizeEducation(body.education_level ? String(body.education_level) : null);
    const country = body.country ? String(body.country).trim() : "SA";
    const teacherId = body.teacher_id ? String(body.teacher_id).trim() : null;
    const subject = body.subject ? String(body.subject).trim() : null;

    if (fullName.length < 2) return fail("NAME_REQUIRED", "الاسم الكامل مطلوب");
    if (rawUsername.length < 3) return fail("USERNAME_SHORT", "اسم المستخدم يجب أن يكون 3 أحرف على الأقل");
    if (password.length < 6) return fail("PASSWORD_SHORT", "كلمة المرور يجب أن تكون 6 أحرف على الأقل");
    if (age !== null && (!Number.isFinite(age) || age < 3 || age > 100))
      return fail("INVALID_AGE", "السن غير صالح");

    const email = rawUsername.includes("@")
      ? rawUsername
      : `${rawUsername.replace(/[^a-z0-9._-]/g, "")}@students.ma3lum.app`;
    if (!email || email.startsWith("@"))
      return fail("INVALID_USERNAME", "اسم المستخدم غير صالح (استخدم حروفًا إنجليزية أو أرقامًا)");

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { full_name: fullName, username: rawUsername, user_type: "student", education_level: educationLevel },
    });
    if (createErr || !created.user) {
      const mapped = arabicCreateError(createErr?.message || "");
      return fail(mapped.code, mapped.error, 400, createErr?.message);
    }
    const newUserId = created.user.id;
    const rollback = async () => { await supabaseAdmin.auth.admin.deleteUser(newUserId).catch(() => {}); };

    const profile = { full_name: fullName, phone, age, education_level: educationLevel, country, user_type: "student" };
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles").select("id").eq("user_id", newUserId).maybeSingle();
    let profileErr = existingProfile
      ? (await supabaseAdmin.from("profiles").update(profile).eq("user_id", newUserId)).error
      : (await supabaseAdmin.from("profiles").insert({ user_id: newUserId, ...profile })).error;
    // Old check constraint rejects ابتدائي etc: retry without education_level
    // rather than failing the whole creation (value kept in user_metadata).
    if (profileErr && profileErr.code === "23514") {
      const retry = { ...profile, education_level: null };
      profileErr = existingProfile
        ? (await supabaseAdmin.from("profiles").update(retry).eq("user_id", newUserId)).error
        : (await supabaseAdmin.from("profiles").insert({ user_id: newUserId, ...retry })).error;
    }
    if (profileErr) {
      await rollback();
      return fail("PROFILE_FAILED", "تعذّر حفظ بيانات الطالب، لم يتم إنشاء الحساب", 500, profileErr.message);
    }

    const { data: existingRole } = await supabaseAdmin
      .from("user_roles").select("id").eq("user_id", newUserId).eq("role", "student").maybeSingle();
    if (!existingRole) {
      const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: newUserId, role: "student" });
      if (error) { await rollback(); return fail("ROLE_FAILED", "تعذّر تعيين دور الطالب، لم يتم إنشاء الحساب", 500, error.message); }
    }

    if (teacherId) {
      const { error } = await supabaseAdmin.from("teacher_students").insert({
        teacher_id: teacherId, student_user_id: newUserId, subject,
        assigned_by: userRes.user.id, status: "active",
      });
      if (error) return fail("TEACHER_LINK_FAILED", "تم إنشاء حساب الطالب لكن تعذّر ربطه بالمعلم", 500, error.message);
    }

    return json({ success: true, userId: newUserId, username: rawUsername, email });
  } catch (error: unknown) {
    console.error("admin-create-student error:", error);
    return fail("INTERNAL", "حدث خطأ غير متوقع أثناء إنشاء الطالب، حاول مرة أخرى", 500,
      error instanceof Error ? error.message : String(error));
  }
});
