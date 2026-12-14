import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { extractFunctionErrorMessage } from "@/lib/supabaseFunctionError";
import { toast } from "sonner";

interface FawaterkCheckoutOptions {
  kind: "course" | "book" | "live_session" | "package_booking";
  bookingId?: string;
  courseIds?: string[];
  bookId?: string;
  sessionId?: string;
  customerEmail?: string;
  successUrl?: string;
  cancelUrl?: string;
}

export function useFawaterkCheckout() {
  const [loading, setLoading] = useState(false);

  const openCheckout = async (options: FawaterkCheckoutOptions) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("fawaterk-create-checkout", {
        body: {
          kind: options.kind,
          courseIds: options.courseIds,
          bookId: options.bookId,
          sessionId: options.sessionId,
          bookingId: options.bookingId,
          customerEmail: options.customerEmail,
          successUrl: options.successUrl || `${window.location.origin}/payments/success`,
          cancelUrl: options.cancelUrl || `${window.location.origin}/payments/cancel`,
        },
      });

      if (error || !data?.url) {
        const errMsg = await extractFunctionErrorMessage(error, data, "تعذّر إنشاء فاتورة فواتيرك");
        throw new Error(errMsg);
      }

      window.location.href = data.url;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "حدث خطأ غير متوقع";
      toast.error("تعذّر فتح صفحة الدفع", { description: message });
      setLoading(false);
    }
  };

  return { openCheckout, loading };
}
