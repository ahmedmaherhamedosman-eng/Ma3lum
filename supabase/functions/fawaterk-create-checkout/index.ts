// Creates a Fawaterk Invoice Link (Visa / Mastercard / Wallets / Fawry) for courses, books, or live sessions
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const fawaterkKey = Deno.env.get("FAWATERK_API_KEY");
    if (!fawaterkKey) {
      return jsonResponse(
        { error: "FAWATERK_API_KEY غير معرّف. أضفه من إعدادات Supabase Edge Function Secrets." },
        500,
      );
    }

    const baseUrl =
      Deno.env.get("FAWATERK_ENV") === "staging"
        ? "https://staging.fawaterk.com"
        : "https://app.fawaterk.com";

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);
    const token = authHeader.replace("Bearer ", "");
    const { data: userRes, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userRes?.user) return jsonResponse({ error: "Invalid token" }, 401);

    const user = userRes.user;
    const body = await req.json();
    const {
      kind = "course",
      courseIds = [],
      bookId,
      sessionId,
      successUrl,
      cancelUrl,
      customerEmail,
    } = body as {
      kind?: "course" | "book" | "live_session";
      courseIds?: string[];
      bookId?: string;
      sessionId?: string;
      successUrl?: string;
      cancelUrl?: string;
      customerEmail?: string;
    };

    // Load user profile for Fawaterk customer object
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email, phone")
      .eq("user_id", user.id)
      .maybeSingle();

    const fullName = (profile?.full_name || "Ma3lum Student").trim();
    const nameParts = fullName.split(/\s+/);
    const firstName = nameParts[0] || "Student";
    const lastName = nameParts.slice(1).join(" ") || "Ma3lum";
    const email = customerEmail || profile?.email || user.email || "student@ma3lum.com";
    const phone = (profile?.phone || "01000000000").replace(/\s+/g, "");

    const cartItems: Array<{ name: string; price: string; quantity: string }> = [];
    const paymentRowsToInsert: Array<Record<string, unknown>> = [];
    let totalAmount = 0;
    let itemCurrency = (Deno.env.get("FAWATERK_CURRENCY") || "").toUpperCase();

    if (kind === "book") {
      if (!bookId) return jsonResponse({ error: "bookId مطلوب" }, 400);
      const { data: book, error: bErr } = await supabaseAdmin
        .from("books")
        .select("id, title, price, currency, is_free")
        .eq("id", bookId)
        .maybeSingle();
      if (bErr || !book) return jsonResponse({ error: "الكتاب غير موجود" }, 404);
      if (book.is_free || Number(book.price) <= 0) {
        return jsonResponse({ error: "هذا الكتاب مجاني" }, 400);
      }
      totalAmount = Number(book.price);
      if (!itemCurrency) itemCurrency = (book.currency || "SAR").toUpperCase();
      cartItems.push({ name: book.title.slice(0, 120), price: String(totalAmount), quantity: "1" });
      paymentRowsToInsert.push({
        user_id: user.id,
        book_id: book.id,
        amount: totalAmount,
        currency: itemCurrency,
        status: "pending",
        payment_provider: "fawaterk",
      });
    } else if (kind === "live_session") {
      if (!sessionId) return jsonResponse({ error: "sessionId مطلوب" }, 400);
      const { data: ls, error: lsErr } = await supabaseAdmin
        .from("live_sessions")
        .select("id, title, price, currency, is_free")
        .eq("id", sessionId)
        .maybeSingle();
      if (lsErr || !ls) return jsonResponse({ error: "الحصة غير موجودة" }, 404);
      if (ls.is_free || Number(ls.price) <= 0) {
        return jsonResponse({ error: "هذه الحصة مجانية" }, 400);
      }
      totalAmount = Number(ls.price);
      if (!itemCurrency) itemCurrency = (ls.currency || "SAR").toUpperCase();
      cartItems.push({ name: ls.title.slice(0, 120), price: String(totalAmount), quantity: "1" });
      paymentRowsToInsert.push({
        user_id: user.id,
        live_session_id: ls.id,
        amount: totalAmount,
        currency: itemCurrency,
        status: "pending",
        payment_provider: "fawaterk",
      });
    } else {
      if (!Array.isArray(courseIds) || courseIds.length === 0) {
        return jsonResponse({ error: "courseIds مطلوب" }, 400);
      }
      const { data: courses, error: cErr } = await supabaseAdmin
        .from("courses")
        .select("id, title, price, currency, is_free")
        .in("id", courseIds);
      if (cErr || !courses?.length) return jsonResponse({ error: "كورسات غير موجودة" }, 404);

      const paidCourses = courses.filter((c) => !c.is_free && Number(c.price) > 0);
      if (paidCourses.length === 0) {
        return jsonResponse({ error: "لا يوجد كورسات مدفوعة في الطلب" }, 400);
      }
      if (!itemCurrency) itemCurrency = (paidCourses[0].currency || "SAR").toUpperCase();

      for (const c of paidCourses) {
        const p = Number(c.price);
        totalAmount += p;
        cartItems.push({ name: c.title.slice(0, 120), price: String(p), quantity: "1" });
        paymentRowsToInsert.push({
          user_id: user.id,
          course_id: c.id,
          amount: p,
          currency: itemCurrency,
          status: "pending",
          payment_provider: "fawaterk",
        });
      }
    }

    const origin = req.headers.get("origin") || Deno.env.get("PUBLIC_SITE_URL") || "https://ma3lum.vercel.app";
    const resolvedSuccessUrl = successUrl || `${origin}/payments/success`;
    const resolvedFailUrl = cancelUrl || `${origin}/payments/cancel`;

    const fawaterkPayload = {
      cartTotal: String(totalAmount),
      currency: itemCurrency || "SAR",
      customer: {
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        address: "Ma3lum Platform",
      },
      redirectionUrls: {
        successUrl: resolvedSuccessUrl,
        failUrl: resolvedFailUrl,
        pendingUrl: resolvedSuccessUrl,
      },
      cartItems,
      payLoad: {
        user_id: user.id,
        kind,
        course_ids: kind === "course" ? paymentRowsToInsert.map((r) => r.course_id) : [],
        book_id: kind === "book" ? bookId : null,
        session_id: kind === "live_session" ? sessionId : null,
      },
    };

    const fwRes = await fetch(`${baseUrl}/api/v2/createInvoiceLink`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${fawaterkKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(fawaterkPayload),
    });

    const fwJson = (await fwRes.json()) as {
      status?: string;
      message?: string;
      data?: { url?: string; invoiceId?: number | string; invoiceKey?: string };
      result?: { url?: string; invoiceId?: number | string; invoiceKey?: string };
    };

    const invoiceData = fwJson.data || fwJson.result;
    if (!fwRes.ok || fwJson.status !== "success" || !invoiceData?.url) {
      console.error("Fawaterk createInvoiceLink failed:", fwRes.status, fwJson);
      return jsonResponse(
        { error: fwJson.message || "تعذّر إنشاء فاتورة فواتيرك" },
        fwRes.ok ? 400 : fwRes.status,
      );
    }

    const invoiceId = String(invoiceData.invoiceId || "");
    const invoiceKey = String(invoiceData.invoiceKey || "");

    // Save pending payment rows linked by provider_payment_id = invoiceId
    if (invoiceId) {
      const rows = paymentRowsToInsert.map((r, idx) => ({
        ...r,
        provider_payment_id: invoiceId,
        stripe_session_id: paymentRowsToInsert.length === 1 ? `fw_${invoiceId}` : `fw_${invoiceId}_${idx}`,
      }));
      const { error: insertErr } = await supabaseAdmin.from("payments").insert(rows);
      if (insertErr) {
        console.error("Failed to insert pending Fawaterk payment rows:", insertErr);
      }
    }

    return jsonResponse({
      url: invoiceData.url,
      invoiceId,
      invoiceKey,
    });
  } catch (error: unknown) {
    console.error("fawaterk-create-checkout error:", getErrorMessage(error), error);
    return jsonResponse({ error: getErrorMessage(error) || "Internal error" }, 500);
  }
});
