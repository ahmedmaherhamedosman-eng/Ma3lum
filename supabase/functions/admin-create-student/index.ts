import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const responseHeaders = {
  headers: {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Content-Type": "application/json",
  },
};

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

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

    const { data: roleRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userRes.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) {
      return new Response(JSON.stringify({ error: "Admin only" }), { status: 403, ...responseHeaders });
    }

    const body = await req.json();
    const fullName = String(body.full_name || "").trim();
    const rawUsername = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = body.phone ? String(body.phone).trim() : null;
    const age = body.age ? Number(body.age) : null;
    const educationLevel = body.education_level ? String(body.education_level).trim() : null;
    const country = body.country ? String(body.country).trim() : "SA";
    const teacherId = body.teacher_id ? String(body.teacher_id).trim() : null;
    const subject = body.subject ? String(body.subject).trim() : null;

    if (!fullName || fullName.length < 2) {
      return new Response(JSON.stringify({ error: "الاسم الكامل مطلوب" }), { status: 400, ...responseHeaders });
    }

    if (!rawUsername || rawUsername.length < 3) {
      return new Response(JSON.stringify({ error: "اسم المستخدم يجب أن يكون 3 أحرف على الأقل" }), {
        status: 400,
        ...responseHeaders,
      });
    }

    if (!password || password.length < 6) {
      return new Response(JSON.stringify({ error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" }), {
        status: 400,
        ...responseHeaders,
      });
    }

    const email = rawUsername.includes("@")
      ? rawUsername
      : `${rawUsername.replace(/[^a-z0-9._-]/g, "")}@students.ma3lum.app`;

    if (!email || email.startsWith("@")) {
      return new Response(JSON.stringify({ error: "اسم المستخدم غير صالح (استخدم حروفاً إنجليزية أو أرقاماً)" }), {
        status: 400,
        ...responseHeaders,
      });
    }

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        username: rawUsername,
        user_type: "student",
      },
    });

    if (createErr || !created.user) {
      return new Response(
        JSON.stringify({ error: createErr?.message || "تعذر إنشاء حساب الطالب" }),
        { status: 400, ...responseHeaders }
      );
    }

    const newUserId = created.user.id;

    // Update or insert profile row
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("user_id", newUserId)
      .maybeSingle();

    if (existingProfile) {
      await supabaseAdmin
        .from("profiles")
        .update({
          full_name: fullName,
          phone,
          age,
          education_level: educationLevel,
          country,
          user_type: "student",
        })
        .eq("user_id", newUserId);
    } else {
      await supabaseAdmin.from("profiles").insert({
        user_id: newUserId,
        full_name: fullName,
        phone,
        age,
        education_level: educationLevel,
        country,
        user_type: "student",
      });
    }

    // Ensure student role exists
    const { data: existingRole } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .eq("user_id", newUserId)
      .eq("role", "student")
      .maybeSingle();

    if (!existingRole) {
      await supabaseAdmin.from("user_roles").insert({
        user_id: newUserId,
        role: "student",
      });
    }

    // Optional teacher link
    if (teacherId) {
      await supabaseAdmin.from("teacher_students").insert({
        teacher_id: teacherId,
        student_user_id: newUserId,
        subject,
        assigned_by: userRes.user.id,
        status: "active",
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        userId: newUserId,
        username: rawUsername,
        email,
      }),
      responseHeaders
    );
  } catch (error: unknown) {
    console.error("admin-create-student error:", error);
    return new Response(JSON.stringify({ error: getErrorMessage(error) || "Internal error" }), {
      status: 500,
      ...responseHeaders,
    });
  }
});
