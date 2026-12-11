import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, RotateCcw, ShoppingCart, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/payments/cancel")({
  head: () => ({
    meta: [{ title: "تم إلغاء الدفع — معلوم" }],
  }),
  component: PaymentCancel,
});

function PaymentCancel() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center bg-[#F5F7FB] dark:bg-slate-950 px-4 py-12">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 sm:p-10 max-w-lg w-full text-center shadow-xl shadow-[#17275B]/5">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600">
          <XCircle size={36} />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17275B] dark:text-white mb-3">
          لم يكتمل الدفع
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-7">
          تم إلغاء عملية الدفع ولم يتم خصم أي مبلغ. يمكنك العودة إلى السلة أو تصفح الكورسات والمحاولة مرة أخرى في أي وقت.
        </p>

        <div className="flex flex-col sm:flex-row justify-center gap-3">
          <Link to="/cart" className="w-full sm:w-auto">
            <Button className="w-full bg-[#17275B] hover:bg-[#2455B8] text-white rounded-xl gap-2" size="lg">
              <ShoppingCart size={17} />
              <span>العودة إلى سلة الشراء</span>
            </Button>
          </Link>
          <Link to="/courses" className="w-full sm:w-auto">
            <Button variant="outline" className="w-full rounded-xl gap-2" size="lg">
              <RotateCcw size={16} />
              <span>تصفح الكورسات</span>
            </Button>
          </Link>
          <Link to="/private-lessons" className="w-full sm:w-auto">
            <Button variant="ghost" className="w-full rounded-xl gap-1.5" size="lg">
              <ArrowRight size={16} />
              <span>باقات الحصص</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
