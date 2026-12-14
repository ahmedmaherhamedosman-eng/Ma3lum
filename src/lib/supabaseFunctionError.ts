/**
 * Extracts the JSON `error` message from a Supabase FunctionsHttpError response when available.
 */
export async function extractFunctionErrorMessage(
  error: unknown,
  data: unknown,
  fallback = "تعذّر إنشاء جلسة الدفع"
): Promise<string> {
  if (data && typeof data === "object" && "error" in data && typeof (data as { error?: unknown }).error === "string") {
    return (data as { error: string }).error;
  }

  if (error && typeof error === "object" && "context" in error) {
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try {
        const cloned = ctx.clone();
        const json = (await cloned.json()) as { error?: unknown; message?: unknown };
        if (typeof json?.error === "string" && json.error.trim()) return json.error;
        if (typeof json?.message === "string" && json.message.trim()) return json.message;
      } catch {
        // Ignore JSON parse errors and fall back to error.message
      }
    }
  }

  if (error instanceof Error && error.message && !error.message.includes("non-2xx")) return error.message;
  return fallback;
}
