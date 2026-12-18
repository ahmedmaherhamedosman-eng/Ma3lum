import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, range, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const STREAM_SECRET =
  Deno.env.get("VIDEO_STREAM_SECRET") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const GOOGLE_DRIVE_API_KEY = Deno.env.get("GOOGLE_DRIVE_API_KEY") || "";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getLessonVideoPath(value: string | null | undefined): string | null {
  if (!value) return null;
  const marker = "/lesson-videos/";
  const idx = value.indexOf(marker);
  let path: string;
  if (idx >= 0) {
    try {
      path = decodeURIComponent(value.slice(idx + marker.length).split(/[?#]/, 1)[0]);
    } catch {
      return null;
    }
  } else {
    if (/^[a-z][a-z\d+.-]*:/i.test(value) || value.startsWith("/")) return null;
    path = value;
  }
  if (!path || path.split(/[\\/]/).some((p) => p === "..")) return null;
  return path;
}

function extractDriveFileId(url: string): string | null {
  const m1 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (m1?.[1]) return m1[1];
  const m2 = url.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (m2?.[1]) return m2[1];
  return null;
}

function resolveExternalEmbed(url: string): {
  provider: "youtube" | "gdrive" | "vimeo";
  embedUrl: string;
  driveFileId?: string;
} | null {
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]+)/i);
  if (yt?.[1]) {
    return {
      provider: "youtube",
      embedUrl: `https://www.youtube.com/embed/${yt[1]}?rel=0&modestbranding=1`,
    };
  }

  const driveId = extractDriveFileId(url);
  if (driveId) {
    return {
      provider: "gdrive",
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      driveFileId: driveId,
    };
  }

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeo?.[1]) {
    return {
      provider: "vimeo",
      embedUrl: `https://player.vimeo.com/video/${vimeo[1]}`,
    };
  }

  return null;
}

async function signStreamToken(payload: { fileId: string; exp: number }): Promise<string> {
  const data = btoa(JSON.stringify(payload));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(STREAM_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const sig = btoa(String.fromCharCode(...new Uint8Array(sigBuf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${data}.${sig}`;
}

async function verifyStreamToken(token: string): Promise<{ fileId: string; exp: number } | null> {
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(STREAM_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const sigNorm = sig.replace(/-/g, "+").replace(/_/g, "/");
  const sigBytes = Uint8Array.from(atob(sigNorm), (c) => c.charCodeAt(0));
  const valid = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(data));
  if (!valid) return null;
  const parsed = JSON.parse(atob(data)) as { fileId: string; exp: number };
  if (!parsed?.fileId || Date.now() > parsed.exp) return null;
  return parsed;
}

async function logUnauthorized(params: {
  req: Request;
  userId: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  targetType: string;
  reason: string;
}) {
  try {
    const ip =
      params.req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      params.req.headers.get("cf-connecting-ip") ||
      null;
    const ua = params.req.headers.get("user-agent") || null;
    await supabaseAdmin.from("video_access_logs").insert({
      user_id: params.userId,
      course_id: params.courseId || null,
      lesson_id: params.lessonId || null,
      target_type: params.targetType,
      reason: params.reason,
      ip_address: ip,
      user_agent: ua,
    });
  } catch (e) {
    console.error("[lesson-video-access] failed to log unauthorized attempt:", e);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // Stream endpoint for Google Drive API proxy (when GOOGLE_DRIVE_API_KEY is configured)
  if (req.method === "GET") {
    const url = new URL(req.url);
    const streamToken = url.searchParams.get("stream");
    if (!streamToken || !GOOGLE_DRIVE_API_KEY) {
      return json({ error: "Stream unavailable" }, 403);
    }

    const verified = await verifyStreamToken(streamToken);
    if (!verified) {
      return json({ error: "Expired or invalid stream token" }, 403);
    }

    const driveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      verified.fileId
    )}?alt=media&key=${encodeURIComponent(GOOGLE_DRIVE_API_KEY)}`;

    const forwardHeaders: Record<string, string> = {};
    const rangeHeader = req.headers.get("range");
    if (rangeHeader) forwardHeaders["Range"] = rangeHeader;

    const driveRes = await fetch(driveUrl, { headers: forwardHeaders });
    if (!driveRes.ok && driveRes.status !== 206) {
      return json({ error: "Failed to stream video from storage" }, 502);
    }

    const outHeaders = new Headers(corsHeaders);
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges"]) {
      const val = driveRes.headers.get(h);
      if (val) outHeaders.set(h, val);
    }
    outHeaders.set("Cache-Control", "private, no-store");
    outHeaders.set("Content-Disposition", "inline");

    return new Response(driveRes.body, {
      status: driveRes.status,
      headers: outHeaders,
    });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const body = await req.json();
    const mode = String(body.mode || "lesson");
    const lessonId = body.lessonId || body.lesson_id ? String(body.lessonId || body.lesson_id).trim() : null;
    const courseId = body.courseId || body.course_id ? String(body.courseId || body.course_id).trim() : null;

    // Resolve optional authenticated user
    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token && token !== "undefined") {
        const { data: userRes } = await supabaseAdmin.auth.getUser(token);
        userId = userRes?.user?.id || null;
      }
    }

    let isAdmin = false;
    if (userId) {
      const { data: roleRow } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .in("role", ["admin", "instructor"])
        .limit(1);
      isAdmin = !!(roleRow && roleRow.length > 0);
    }

    let rawVideoUrl: string | null = null;

    if (mode === "course_preview") {
      if (!courseId) return json({ error: "Missing courseId" }, 400);
      const { data: courseRow } = await supabaseAdmin
        .from("courses")
        .select("id, is_published, preview_video_url")
        .eq("id", courseId)
        .maybeSingle();

      if (!courseRow || (!courseRow.is_published && !isAdmin)) {
        await logUnauthorized({
          req,
          userId,
          courseId,
          targetType: "course_preview",
          reason: "Course not found or unpublished",
        });
        return json({ error: "غير مصرح بمشاهدة الفيديو التعريفي" }, 403);
      }

      rawVideoUrl = courseRow.preview_video_url;
    } else {
      if (!lessonId) return json({ error: "Missing lessonId" }, 400);
      const { data: lessonRow } = await supabaseAdmin
        .from("lessons")
        .select("id, course_id, is_published, is_preview")
        .eq("id", lessonId)
        .maybeSingle();

      if (!lessonRow || (!lessonRow.is_published && !isAdmin)) {
        await logUnauthorized({
          req,
          userId,
          courseId: lessonRow?.course_id || courseId,
          lessonId,
          targetType: "lesson",
          reason: "Lesson not found or unpublished",
        });
        return json({ error: "الدرس غير متاح حالياً" }, 403);
      }

      const { data: courseRow } = await supabaseAdmin
        .from("courses")
        .select("id, is_free, price")
        .eq("id", lessonRow.course_id)
        .maybeSingle();

      // Full paywall: enrolled or admin/instructor only.
      // Course intro (course_preview mode) remains public marketing.
      let isEnrolled = false;
      if (userId && !isAdmin) {
        const { data: enrollRow } = await supabaseAdmin
          .from("enrollments")
          .select("id")
          .eq("user_id", userId)
          .eq("course_id", lessonRow.course_id)
          .maybeSingle();
        isEnrolled = !!enrollRow;
      }

      // Preview lessons are open by design: free courses fully open
      // (all lessons marked preview) and the free first lesson of a
      // paid course. Non-preview paid lessons stay enrolled-only.
      const isFreePreview = !!lessonRow.is_preview;
      if (!isAdmin && !isEnrolled && !isFreePreview) {
        await logUnauthorized({
          req,
          userId,
          courseId: lessonRow.course_id,
          lessonId,
          targetType: "lesson",
          reason: userId ? "User not enrolled in paid course" : "Unauthenticated access attempt",
        });
        return json({ error: userId ? "يجب الاشتراك في الكورس أولاً لمشاهدة هذا الدرس" : "AUTH_REQUIRED", code: userId ? "NOT_ENROLLED" : "AUTH_REQUIRED" }, 403);
      }

      const { data: sourceRow } = await supabaseAdmin
        .from("lesson_video_sources").select("video_url").eq("lesson_id", lessonId).maybeSingle();
      rawVideoUrl = sourceRow?.video_url ?? null;
    }

    if (!rawVideoUrl) {
      return json({ kind: "empty" });
    }

    // 1. Private Supabase Storage video -> short-lived signed URL
    const storagePath = getLessonVideoPath(rawVideoUrl);
    if (storagePath) {
      const { data: signed, error: signErr } = await supabaseAdmin.storage
        .from("lesson-videos")
        .createSignedUrl(storagePath, 60 * 60);

      if (signErr || !signed?.signedUrl) {
        return json({ error: "تعذر تجهيز رابط الفيديو" }, 500);
      }
      return json({ kind: "native", src: signed.signedUrl });
    }

    // 2. External provider (YouTube, Google Drive, Vimeo)
    const external = resolveExternalEmbed(rawVideoUrl);
    if (external) {
      if (external.provider === "gdrive" && external.driveFileId && GOOGLE_DRIVE_API_KEY) {
        const streamToken = await signStreamToken({
          fileId: external.driveFileId,
          exp: Date.now() + 1000 * 60 * 60 * 2,
        });
        const baseUrl = Deno.env.get("SUPABASE_URL")!;
        return json({
          kind: "native",
          src: `${baseUrl}/functions/v1/lesson-video-access?stream=${encodeURIComponent(streamToken)}`,
        });
      }

      return json({
        kind: "embed",
        provider: external.provider,
        embedUrl: external.embedUrl,
      });
    }

    // 3. Direct MP4 / WebM URL
    return json({ kind: "native", src: rawVideoUrl });
  } catch (err) {
    console.error("[lesson-video-access] error:", err);
    return json({ error: "حدث خطأ أثناء التحقق من صلاحية الفيديو" }, 500);
  }
});
