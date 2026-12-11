import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, ShieldCheck, User } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/payments/success")({
  head: () => ({
    meta: [{ title: "تم الدفع بنجاح — معلوم" }],
  }),
  component: PaymentSuccess,
});

function PaymentSuccess() {
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setHasSession(Boolean(params.get("session_id")));
  }, []);

  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-[#F5F7FB] dark:bg-slate-950 px-4 py-12">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 sm:p-10 max-w-lg w-full text-center shadow-xl shadow-[#17275B]/5">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
          <CheckCircle2 size={36} />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17275B] dark:text-white mb-3">
          تم الدفع بنجاح!
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-6">
          {hasSession
            ? "تم تأكيد عملية الدفع وتفعيل اشتراكك بنجاح. يمكنك الآن البدء في التعلم مباشرة."
            : "شكراً لك! تم استلام دفعتك وتفعيل المحتوى الخاص بك."}
        </p>

        <div className="rounded-2xl bg-[#F5F7FB] dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-4 mb-6 flex items-center justify-center gap-2 text-xs font-semibold text-[#17275B] dark:text-slate-200">
          <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
          <span>تم إرسال إيصال الدفع وتفاصيل الطلب إلى بريدك الإلكتروني</span>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <Link to="/my-courses" className="w-full sm:w-auto">
            <Button className="w-full bg-[#17275B] hover:bg-[#2455B8] text-white rounded-xl gap-2" size="lg">
              <BookOpen size={17} />
              <span>الانتقال إلى كورساتي</span>
            </Button>
          </Link>
          <Link to="/profile" className="w-full sm:w-auto">
            <Button variant="outline" className="w-full rounded-xl gap-2" size="lg">
              <User size={17} />
              <span>ملفي الشخصي</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
