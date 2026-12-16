// Arabic text must read right-to-left; English stays LTR.
// Direction follows the predominant script of the text itself.
export function textDirection(text: string | null | undefined): "rtl" | "ltr" {
  if (!text) return "ltr";
  const arabic = (text.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  return arabic > latin ? "rtl" : "ltr";
}
