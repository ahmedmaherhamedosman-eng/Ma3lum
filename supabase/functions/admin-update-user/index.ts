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

const usernameDomain = "@students.ma3lum.app";
const allowedEducationLevels = new Set(["إعدادي", "ثانوي", "جامعة"]);
const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, responseHeaders);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, ...responseHeaders });
    }

    const { data: userRes, error: userErr } = await supabaseAdmin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userErr || !userRes.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, ...responseHeaders });
    }

    const { data: roleRow, error: roleError } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userRes.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) {
      return new Response(JSON.stringify({ error: roleError.message }), { status: 500, ...responseHeaders });
    }
    if (!roleRow) {
      return new Response(JSON.stringify({ error: "Admin only" }), { status: 403, ...responseHeaders });
    }

    const body = await req.json();
    const targetUserId = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
    const teacherApplicationId =
      typeof body.teacherApplicationId === "string" ? body.teacherApplicationId.trim() : "";
    const userType = typeof body.user_type === "string" && body.user_type.trim() ? body.user_type.trim() : "";

    if (!targetUserId && !teacherApplicationId) {
      return new Response(JSON.stringify({ error: "targetUserId or teacherApplicationId required" }), {
        status: 400,
        ...responseHeaders,
      });
    }

    let authUser = null;
    if (targetUserId) {
      const { data: authData, error: authLookupError } = await supabaseAdmin.auth.admin.getUserById(targetUserId);
      if (!authLookupError && authData.user) {
        authUser = authData.user;
      }
    }

    if (body.action === "get") {
      if (!authUser) {
        return new Response(JSON.stringify({ success: true, hasAccount: false, username: "", email: "" }), responseHeaders);
      }

      const email = authUser.email?.toLowerCase() || "";
      const username = email.endsWith(usernameDomain)
        ? String(authUser.user_metadata?.username || email.slice(0, -usernameDomain.length))
        : "";
      return new Response(
        JSON.stringify({ success: true, hasAccount: true, username, email }),
        responseHeaders
      );
    }

    if (body.action !== "update") {
      return new Response(JSON.stringify({ error: "Unsupported action" }), { status: 400, ...responseHeaders });
    }

    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
    const educationLevel =
      typeof body.education_level === "string" && body.education_level.trim()
        ? body.education_level.trim()
        : null;
    const specialization =
      typeof body.specialization === "string" && body.specialization.trim()
        ? body.specialization.trim()
        : null;
    const hasSpecialization = Object.prototype.hasOwnProperty.call(body, "specialization");
    const age =
      body.age === null || body.age === undefined || body.age === ""
        ? null
        : Number(body.age);
    const phone = typeof body.phone === "string" && body.phone.trim() ? body.phone.trim() : null;
    const country = typeof body.country === "string" && body.country.trim() ? body.country.trim() : null;
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (fullName.length < 2 || fullName.length > 200) {
      return new Response(JSON.stringify({ error: "الاسم الكامل يجب أن يكون بين حرفين و200 حرف" }), {
        status: 400,
        ...responseHeaders,
      });
    }
    if (educationLevel && userType === "student" && !allowedEducationLevels.has(educationLevel)) {
      return new Response(JSON.stringify({ error: "المرحلة الدراسية غير صالحة" }), { status: 400, ...responseHeaders });
    }
    if (specialization && specialization.length > 150) {
      return new Response(JSON.stringify({ error: "التخصص طويل جدًا" }), { status: 400, ...responseHeaders });
    }
    if (age !== null && (!Number.isInteger(age) || age < 5 || age > 100)) {
      return new Response(JSON.stringify({ error: "العمر يجب أن يكون بين 5 و100" }), { status: 400, ...responseHeaders });
    }
    if (phone && phone.length > 50) {
      return new Response(JSON.stringify({ error: "رقم الجوال طويل جدًا" }), { status: 400, ...responseHeaders });
    }
    if (country && country.length > 10) {
      return new Response(JSON.stringify({ error: "رمز الدولة غير صالح" }), { status: 400, ...responseHeaders });
    }
    if (username && !/^[a-z0-9._-]{3,30}$/.test(username)) {
      return new Response(
        JSON.stringify({ error: "اسم المستخدم يجب أن يحتوي على 3 إلى 30 حرفًا إنجليزيًا أو رقمًا أو . _ -" }),
        { status: 400, ...responseHeaders }
      );
    }
    if (password && password.length < 6) {
      return new Response(JSON.stringify({ error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" }), {
        status: 400,
        ...responseHeaders,
      });
    }

    const profileUserType =
      userType === "student" ? "student" : userType === "parent" ? "parent" : "teacher";
    const profileChanges = {
      full_name: fullName,
      education_level: educationLevel,
      age,
      phone,
      country,
    };

    let effectiveUserId = targetUserId;
    let createdAccount = false;

    const syncTeacherApplication = async (newInstructorUserId?: string) => {
      const teacherUpdates: Record<string, unknown> = {
        full_name: fullName,
      };
      if (phone !== null) teacherUpdates.phone = phone;
      if (country !== null) teacherUpdates.country = country;
      if (educationLevel !== null) teacherUpdates.education_level = educationLevel;
      if (hasSpecialization) teacherUpdates.specialization = specialization;
      if (newInstructorUserId) teacherUpdates.instructor_user_id = newInstructorUserId;

      if (teacherApplicationId) {
        const { error: teacherUpdateError } = await supabaseAdmin
          .from("teacher_applications")
          .update(teacherUpdates)
          .eq("id", teacherApplicationId);
        if (teacherUpdateError) {
          throw new Error(teacherUpdateError.message);
        }
      } else if (targetUserId) {
        const { error: teacherUpdateError } = await supabaseAdmin
          .from("teacher_applications")
          .update(teacherUpdates)
          .eq("instructor_user_id", targetUserId);
        if (teacherUpdateError) {
          throw new Error(teacherUpdateError.message);
        }
      }
    };

    if (!authUser) {
      const wantsAccount = Boolean(username || password);
      if (wantsAccount) {
        if (!username) {
          return new Response(JSON.stringify({ error: "أدخل اسم المستخدم لإنشاء الحساب" }), {
            status: 400,
            ...responseHeaders,
          });
        }
        if (!password) {
          return new Response(JSON.stringify({ error: "أدخل كلمة المرور لإنشاء الحساب" }), {
            status: 400,
            ...responseHeaders,
          });
        }

        const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: `${username}${usernameDomain}`,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            username,
            user_type: profileUserType,
          },
        });
        if (createError || !created.user) {
          return new Response(JSON.stringify({ error: createError?.message || "تعذّر إنشاء الحساب" }), {
            status: 400,
            ...responseHeaders,
          });
        }

        effectiveUserId = created.user.id;
        createdAccount = true;

        const { error: upsertProfileError } = await supabaseAdmin.from("profiles").upsert(
          {
            ...profileChanges,
            user_id: effectiveUserId,
            user_type: profileUserType,
          },
          { onConflict: "user_id" }
        );
        if (upsertProfileError) {
          return new Response(JSON.stringify({ error: upsertProfileError.message }), {
            status: 400,
            ...responseHeaders,
          });
        }

        if (profileUserType === "student") {
          const { data: existingRole } = await supabaseAdmin
            .from("user_roles")
            .select("id")
            .eq("user_id", effectiveUserId)
            .eq("role", "student")
            .maybeSingle();
          if (!existingRole) {
            await supabaseAdmin.from("user_roles").insert({ user_id: effectiveUserId, role: "student" });
          }
        }
      } else if (targetUserId) {
        const { data: existingProfile } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("user_id", targetUserId)
          .maybeSingle();
        if (existingProfile) {
          const { error: profileUpdateError } = await supabaseAdmin
            .from("profiles")
            .update(profileChanges)
            .eq("user_id", targetUserId);
          if (profileUpdateError) {
            return new Response(JSON.stringify({ error: profileUpdateError.message }), {
              status: 400,
              ...responseHeaders,
            });
          }
        }
      }

      await syncTeacherApplication(createdAccount ? effectiveUserId : undefined);

      return new Response(
        JSON.stringify({
          success: true,
          createdAccount,
          userId: effectiveUserId || undefined,
          username: username || undefined,
        }),
        responseHeaders
      );
    }

    const { data: currentProfile, error: profileLookupError } = await supabaseAdmin
      .from("profiles")
      .select("full_name, education_level, age, phone, country")
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (profileLookupError) {
      return new Response(JSON.stringify({ error: profileLookupError.message }), { status: 500, ...responseHeaders });
    }
    if (currentProfile) {
      const { error: profileUpdateError } = await supabaseAdmin
        .from("profiles")
        .update(profileChanges)
        .eq("user_id", targetUserId);
      if (profileUpdateError) {
        return new Response(JSON.stringify({ error: profileUpdateError.message }), { status: 400, ...responseHeaders });
      }
    } else {
      const { error: profileInsertError } = await supabaseAdmin
        .from("profiles")
        .insert({ ...profileChanges, user_id: targetUserId, user_type: profileUserType });
      if (profileInsertError) {
        return new Response(JSON.stringify({ error: profileInsertError.message }), { status: 400, ...responseHeaders });
      }
    }

    const userMetadata = { ...authUser.user_metadata, full_name: fullName };
    const authUpdates: {
      email?: string;
      email_confirm?: boolean;
      password?: string;
      user_metadata?: Record<string, unknown>;
    } = { user_metadata: userMetadata };

    if (username) {
      authUpdates.email = `${username}${usernameDomain}`;
      authUpdates.email_confirm = true;
      authUpdates.user_metadata = { ...userMetadata, username };
    }
    if (password) authUpdates.password = password;

    const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(targetUserId, authUpdates);
    if (authUpdateError) {
      const { error: rollbackError } = currentProfile
        ? await supabaseAdmin.from("profiles").update(currentProfile).eq("user_id", targetUserId)
        : await supabaseAdmin.from("profiles").delete().eq("user_id", targetUserId);
      if (rollbackError) {
        console.error("admin-update-user profile rollback error:", rollbackError);
        return new Response(
          JSON.stringify({
            error: `تعذّر تحديث بيانات الدخول: ${authUpdateError.message}. كما تعذّر التراجع عن تحديث الملف الشخصي: ${rollbackError.message}`,
          }),
          { status: 500, ...responseHeaders }
        );
      }
      return new Response(JSON.stringify({ error: authUpdateError.message }), { status: 400, ...responseHeaders });
    }

    await syncTeacherApplication();

    return new Response(
      JSON.stringify({ success: true, createdAccount: false, username: username || undefined }),
      responseHeaders
    );
  } catch (error: unknown) {
    console.error("admin-update-user error:", error);
    return new Response(JSON.stringify({ error: getErrorMessage(error) || "Internal error" }), {
      status: 500,
      ...responseHeaders,
    });
  }
});
