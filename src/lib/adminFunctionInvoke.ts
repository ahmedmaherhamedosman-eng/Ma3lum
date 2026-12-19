import { supabase } from "@/integrations/supabase/client";

/**
 * Invoke an admin Edge Function with a guaranteed-fresh session.
 *
 * Why: `supabase.functions.invoke` falls back to the anon/publishable key
 * when the stored session's access token has expired and auto-refresh has
 * not run yet (e.g. tab left open, laptop slept). The function then sees
 * a non-user token and replies "انتهت جلسة تسجيل الدخول" even though the
 * admin is still signed in and the rest of the panel works. That is what
 * happened on teacher/user deletion.
 *
 * Fix: refresh the session when it is missing or about to expire, pass
 * the access token explicitly, and retry once after a forced refresh if
 * the function still answers 401.
 */
export async function ensureFreshAdminSession(forceRefresh = false): Promise<boolean> {
  return Boolean(await freshAccessToken(forceRefresh));
}

async function freshAccessToken(forceRefresh = false): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  const expiresSoon =
    !session?.expires_at || session.expires_at * 1000 - Date.now() < 60_000;

  if (forceRefresh || !session || expiresSoon) {
    const { data: refreshed } = await supabase.auth
      .refreshSession()
      .catch(() => ({ data: { session: null } }));
    if (refreshed.session?.access_token) return refreshed.session.access_token;
    // Refresh failed (e.g. refresh token revoked): fall back to whatever
    // session remains so the caller gets the real 401 message.
    return session?.access_token ?? null;
  }
  return session.access_token;
}

function isAuthError(error: unknown, data: unknown): boolean {
  const code =
    data && typeof data === "object" && "code" in data
      ? String((data as { code?: unknown }).code ?? "")
      : "";
  if (code === "AUTH_REQUIRED" || code === "INVALID_TOKEN" || code === "INVALID_SESSION" || code === "NO_AUTH") {
    return true;
  }
  const ctx =
    error && typeof error === "object" && "context" in error
      ? (error as { context?: unknown }).context
      : null;
  return ctx instanceof Response && ctx.status === 401;
}

export async function invokeAdminFunction<T = Record<string, unknown>>(
  name: string,
  body: Record<string, unknown>,
): Promise<{ data: T | null; error: unknown }> {
  const invoke = async (forceRefresh: boolean) => {
    const token = await freshAccessToken(forceRefresh);
    return supabase.functions.invoke<T>(name, {
      body,
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    });
  };

  let result = await invoke(false);
  if (isAuthError(result.error, result.data)) {
    // One retry with a forced refresh: covers a token that expired
    // between the session check and the request reaching the function.
    result = await invoke(true);
  }
  return { data: result.data ?? null, error: result.error ?? null };
}
