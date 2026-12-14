// Fawaterk webhook handler — verifies HMAC-SHA256 hashKey and provisions courses/books/live sessions
import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

function hexToBytes(hex: string): Uint8Array | null {
  const clean = hex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length % 2 !== 0) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function verifyFawaterkHash(
  invoiceId: string,
  invoiceKey: string,
  paymentMethod: string,
  idLabel = "InvoiceId",
  keyLabel = "InvoiceKey",
  receivedHash: string,
  vendorKey: string,
): Promise<boolean> {
  const queryString = `${idLabel}=${invoiceId}&${keyLabel}=${invoiceKey}&PaymentMethod=${paymentMethod}`;
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(vendorKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(queryString));
  const expectedBytes = new Uint8Array(sigBuf);
  const receivedBytes = hexToBytes(receivedHash);
  if (!receivedBytes) return false;
  return timingSafeEqualBytes(expectedBytes, receivedBytes);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const vendorKey = Deno.env.get("FAWATERK_VENDOR_KEY") || Deno.env.get("FAWATERK_API_KEY");
  if (!vendorKey) {
    console.error("Missing FAWATERK_VENDOR_KEY / FAWATERK_API_KEY");
    return new Response("Server not configured", { status: 500 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let payload: Record<string, unknown> = {};
    if (contentType.includes("application/json")) {
      payload = (await req.json()) as Record<string, unknown>;
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = await req.formData();
      form.forEach((v, k) => {
        payload[k] = typeof v === "string" ? v : String(v);
      });
    } else {
      const text = await req.text();
      try {
        payload = JSON.parse(text) as Record<string, unknown>;
      } catch {
        const params = new URLSearchParams(text);
        params.forEach((v, k) => {
          payload[k] = v;
        });
      }
    }

    // API v3 sends transaction_id/transaction_key/status; v2 sent invoice_*.
    const isV3 = payload.transaction_id != null || payload.transaction_key != null;
    const invoiceId = String(payload.transaction_id ?? payload.invoice_id ?? "");
    const invoiceKey = String(payload.transaction_key ?? payload.invoice_key ?? "");
    const paymentMethod = String(payload.payment_method ?? "");
    const invoiceStatus = String(payload.status ?? payload.invoice_status ?? "").toLowerCase();
    const receivedHash = String(payload.transactionHashKey ?? payload.hashKey ?? "");

    if (!invoiceId || !invoiceKey || !receivedHash) {
      return new Response("Missing required Fawaterk fields", { status: 400 });
    }

    const valid = await verifyFawaterkHash(
      invoiceId, invoiceKey, paymentMethod,
      isV3 ? "TransactionId" : "InvoiceId",
      isV3 ? "TransactionKey" : "InvoiceKey",
      receivedHash, vendorKey,
    );
    if (!valid) {
      console.error("Invalid Fawaterk webhook hashKey for invoice:", invoiceId);
      return new Response("Invalid signature", { status: 401 });
    }

    if (invoiceStatus !== "paid") {
      console.log(`Fawaterk invoice ${invoiceId} status=${invoiceStatus} (ignored)`);
      return new Response(JSON.stringify({ received: true, status: invoiceStatus }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Find pending payment rows created by fawaterk-create-checkout
    const { data: pendingRows, error: fetchErr } = await supabaseAdmin
      .from("payments")
      .select("*")
      .eq("payment_provider", "fawaterk")
      .in("provider_payment_id", [invoiceKey, invoiceId].filter(Boolean));

    if (fetchErr) {
      console.error("Failed to fetch pending Fawaterk payments:", fetchErr);
      return new Response("Database error", { status: 500 });
    }

    if (!pendingRows || pendingRows.length === 0) {
      console.warn("No pending payment rows found for Fawaterk invoice:", invoiceId);
      return new Response(JSON.stringify({ received: true, warning: "No matching pending rows" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const userId = pendingRows[0].user_id;
    const courseIdsToClear: string[] = [];

    for (const row of pendingRows) {
      if (row.status === "completed") continue;

      await supabaseAdmin
        .from("payments")
        .update({ status: "completed" })
        .eq("id", row.id);

      if (row.course_id) {
        courseIdsToClear.push(row.course_id);
        await supabaseAdmin
          .from("enrollments")
          .insert({ user_id: row.user_id, course_id: row.course_id });
      } else if (row.book_id) {
        await supabaseAdmin
          .from("book_purchases")
          .insert({
            user_id: row.user_id,
            book_id: row.book_id,
            amount: row.amount,
          });
      } else if (row.live_session_id) {
        await supabaseAdmin
          .from("live_session_bookings")
          .insert({
            user_id: row.user_id,
            session_id: row.live_session_id,
            status: "confirmed",
            amount_paid: row.amount,
            payment_id: row.id,
          });
      }
    }

    if (courseIdsToClear.length > 0) {
      await supabaseAdmin
        .from("cart_items")
        .delete()
        .eq("user_id", userId)
        .in("course_id", courseIdsToClear);
    }

    const payLoadRaw = (payload as Record<string, unknown>).pay_load ?? (payload as Record<string, unknown>).payLoad;
    let bookingId: string | null = null;
    try {
      const parsed = typeof payLoadRaw === "string" ? JSON.parse(payLoadRaw) : payLoadRaw;
      bookingId = ((parsed as Record<string, unknown> | null)?.booking_id as string | null) ?? null;
    } catch { /* ignore */ }
    if (!bookingId) bookingId = ((pendingRows[0] as Record<string, unknown>).private_lesson_booking_id as string | null) ?? null;
    if (bookingId) {
      await supabaseAdmin.from("private_lesson_bookings")
        .update({ payment_status: "paid", booking_status: "confirmed" })
        .eq("id", bookingId).eq("user_id", userId);
    }

    const { error: notifyError } = await supabaseAdmin.from("user_notifications").insert({
      user_id: userId,
      title: "تم تأكيد الدفع بنجاح",
      message: "تم إتمام الدفع عبر فواتيرك وتفعيل اشتراكك بنجاح.",
      link: courseIdsToClear.length > 0 ? "/my-courses" : "/profile",
    });
    if (notifyError) console.error("payment notification failed", notifyError);

    console.log(`✅ Fawaterk invoice ${invoiceId} paid & provisioned for user ${userId}`);
    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("fawaterk-webhook error:", getErrorMessage(error), error);
    return new Response("Webhook handler error", { status: 500 });
  }
});
