import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Content-Type": "application/json",
};

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const fail = (status: number, code: string, error: string, detail?: string) =>
  json({ success: false, code, error, ...(detail ? { detail } : {}) }, status);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return fail(405, "METHOD_NOT_ALLOWED", "طريقة الطلب غير مسموحة.");

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return fail(401, "AUTH_REQUIRED", "انتهت جلسة تسجيل الدخول. سجّل الدخول مرة أخرى ثم حاول مجددًا.");

    const token = authHeader.replace(/^Bearer\s+/i, "");
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userRes?.user) {
      return fail(401, "INVALID_TOKEN", "انتهت جلسة تسجيل الدخول. سجّل الدخول مرة أخرى ثم حاول مجددًا.", userErr?.message);
    }

    const { data: roleRow, error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userRes.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (roleErr) return fail(500, "ROLE_CHECK_FAILED", "تعذّر التحقق من صلاحية المدير.", roleErr.message);
    if (!roleRow) return fail(403, "ADMIN_ONLY", "حذف المستخدمين متاح للمدير فقط.");

    const body = await req.json().catch(() => null);
    const targetUserId = body?.targetUserId;
    if (!targetUserId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetUserId)) {
      return fail(400, "INVALID_USER_ID", "معرّف المستخدم غير صالح.");
    }
    if (targetUserId === userRes.user.id) {
      return fail(400, "CANNOT_DELETE_SELF", "لا يمكنك حذف حسابك الحالي.");
    }

    const { data: target, error: targetErr } = await supabaseAdmin.auth.admin.getUserById(targetUserId);
    if (targetErr || !target?.user) {
      return fail(404, "USER_NOT_FOUND", "هذا المستخدم غير موجود أو حُذف بالفعل.", targetErr?.message);
    }

    // Clear references that do NOT cascade from auth.users before deleting the
    // auth user. Everything else (profiles, enrollments, payments, progress,
    // notifications, ...) cascades via ON DELETE CASCADE, so we deliberately
    // do not pre-delete it: if the auth deletion fails, the account stays intact
    // instead of being left half-deleted.
    const unlinks: Array<[string, string, Record<string, unknown>]> = [
      ["posts", "author_id", { author_id: null }],
      ["teacher_students", "assigned_by", { assigned_by: null }],
      ["student_scheduled_sessions", "created_by", { created_by: null }],
    ];
    for (const [table, column, patch] of unlinks) {
      const { error } = await supabaseAdmin.from(table).update(patch).eq(column, targetUserId);
      // Ignore missing table/column (schema drift); surface real failures.
      if (error && !/does not exist|schema cache/i.test(error.message)) {
        return fail(500, "UNLINK_FAILED", "تعذّر تجهيز بيانات المستخدم للحذف.", `${table}: ${error.message}`);
      }
    }

    const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(targetUserId);
    if (delErr) {
      console.error("admin-delete-user deleteUser failed:", delErr);
      return fail(500, "DELETE_FAILED", "تعذّر حذف حساب المستخدم. لم يُحذف الحساب؛ حاول مرة أخرى أو راجع سجلات Supabase.", delErr.message);
    }

    // Auth deletion cascades to profiles/user_roles/enrollments/etc. Sweep any
    // leftovers in case a table lacks the cascade in the live schema.
    const sweeps: Array<[string, string]> = [
      ["enrollments", "user_id"], ["cart_items", "user_id"], ["user_roles", "user_id"],
      ["profiles", "user_id"], ["user_notifications", "user_id"], ["lesson_progress", "user_id"],
      ["teacher_students", "student_user_id"],
    ];
    for (const [table, column] of sweeps) {
      const { error } = await supabaseAdmin.from(table).delete().eq(column, targetUserId);
      if (error) console.error(`admin-delete-user sweep ${table}:`, error.message);
    }

    return json({ success: true });
  } catch (error) {
    console.error("admin-delete-user error:", error);
    return fail(500, "INTERNAL_ERROR", "حدث خطأ غير متوقع أثناء حذف المستخدم.", error instanceof Error ? error.message : String(error));
  }
});
