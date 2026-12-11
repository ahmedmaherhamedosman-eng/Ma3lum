import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Zap,
} from "lucide-react";
import { ManualPaymentDialog } from "@/components/ManualPaymentDialog";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/hooks/useCart";
import { useFawaterkCheckout } from "@/hooks/useFawaterkCheckout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { formatPrice } from "@/lib/currency";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "سلة الشراء — معلوم" },
      { name: "description", content: "راجع الكورسات في سلتك وأكمل الشراء على منصة معلوم" },
    ],
  }),
  component: CartPage,
});

interface CartCourseExt {
  is_free: boolean;
}

interface CartCourseExtRow extends CartCourseExt {
  id: string;
}

function CartPage() {
  const { items, count, loading, removeFromCart, clearCart, refresh } = useCart();
  const navigate = useNavigate();
  const { openCheckout, loading: checkoutLoading } = useFawaterkCheckout();
  const [authChecked, setAuthChecked] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [extras, setExtras] = useState<Record<string, CartCourseExt>>({});
  const [processing, setProcessing] = useState(false);
  const [bankTransferOpen, setBankTransferOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserId(session?.user?.id || null);
      setUserEmail(session?.user?.email);
      setAuthChecked(true);
    });
  }, []);

  // Load is_free for all cart courses
  useEffect(() => {
    if (items.length === 0) return;
    const courseIds = items.map((i) => i.course_id);
    supabase
      .from("courses")
      .select("id, is_free")
      .in("id", courseIds)
      .then(({ data }) => {
        const map: Record<string, CartCourseExt> = {};
        (data as CartCourseExtRow[] | null)?.forEach((c) => {
          map[c.id] = { is_free: c.is_free };
        });
        setExtras(map);
      });
  }, [items]);

  const freeItems = items.filter((i) => extras[i.course_id]?.is_free || i.course.price === 0);
  const paidItems = items.filter((i) => !(extras[i.course_id]?.is_free || i.course.price === 0));
  const paidItemsReady = paidItems;
  const paidTotal = paidItems.reduce((s, i) => s + Number(i.course.price || 0), 0);
  const paidCurrencies = Array.from(new Set(paidItems.map((i) => (i.course.currency || "SAR").toUpperCase())));
  const paidCurrency = paidCurrencies[0] || "SAR";
  const mixedCurrencies = paidCurrencies.length > 1;

  const handleCheckout = async () => {
    if (mixedCurrencies) {
      toast.error("لا يمكن دفع كورسات بعملات مختلفة معاً", {
        description: "احذف الكورسات التي تختلف عملتها ثم أعد المحاولة.",
      });
      return;
    }
    if (!userId || items.length === 0) return;
    setProcessing(true);
    try {
      // 1. Enroll free items immediately
      if (freeItems.length > 0) {
        const enrollments = freeItems.map((i) => ({ user_id: userId, course_id: i.course_id }));
        const { error } = await supabase.from("enrollments").insert(enrollments);
        if (error && !error.message.includes("duplicate")) {
          toast.error("تعذر تسجيل الكورسات المجانية", { description: error.message });
          return;
        }
        // Remove free items from cart
        await supabase
          .from("cart_items")
          .delete()
          .eq("user_id", userId)
          .in("course_id", freeItems.map((i) => i.course_id));
        if (freeItems.length > 0 && paidItemsReady.length === 0) {
          toast.success(`✅ تم تسجيلك في ${freeItems.length} كورس مجاني`);
        }
        await refresh();
      }

      // 2. Open Fawaterk checkout for paid items (Visa / Mastercard)
      if (paidItemsReady.length > 0) {
        await openCheckout({
          kind: "course",
          courseIds: paidItemsReady.map((i) => i.course_id),
          customerEmail: userEmail,
          successUrl: `${window.location.origin}/payments/success`,
          cancelUrl: `${window.location.origin}/payments/cancel`,
        });
      } else if (freeItems.length > 0) {
        navigate({ to: "/my-courses" });
      }
    } finally {
      setProcessing(false);
    }
  };

  if (!authChecked || loading) {
    return (
      <div className="min-h-[70vh] bg-[#F5F7FB] dark:bg-slate-950 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-4">
          <Skeleton className="h-10 w-56 rounded-xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#F5F7FB] dark:bg-slate-950 px-4 py-16">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-10 max-w-md w-full text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2455B8]/10 text-[#2455B8]">
            <ShoppingCart size={30} />
          </div>
          <h1 className="text-2xl font-extrabold text-[#17275B] dark:text-white mb-2">
            سجّل الدخول لعرض سلتك
          </h1>
          <p className="text-sm text-muted-foreground mb-6">
            احفظ كورساتك المفضلة وأكمل التسجيل والدفع بأمان في أي وقت.
          </p>
          <Link to="/login">
            <Button className="bg-[#17275B] hover:bg-[#2455B8] text-white rounded-xl px-8" size="lg">
              تسجيل الدخول
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const busy = processing || checkoutLoading;

  return (
    <div className="min-h-[75vh] bg-[#F5F7FB] dark:bg-slate-950 py-8 lg:py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header & Checkout Steps */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#17275B] dark:text-white flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#17275B] text-white shrink-0">
                <ShoppingCart size={20} />
              </span>
              <span>سلة الشراء</span>
              {count > 0 && (
                <span className="text-sm font-bold bg-[#F28B19]/15 text-[#F28B19] px-3 py-0.5 rounded-full">
                  {count} {count === 1 ? "كورس" : "كورسات"}
                </span>
              )}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/courses">
              <Button variant="outline" size="sm" className="rounded-xl gap-1.5">
                <BookOpen size={15} />
                <span>تصفح الكورسات</span>
              </Button>
            </Link>
            {count > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearCart}
                className="rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5"
              >
                <Trash2 size={14} />
                <span>إفراغ السلة</span>
              </Button>
            )}
          </div>
        </div>

        {count > 0 && (
          <div className="mb-8 grid grid-cols-3 gap-2 sm:gap-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 shadow-sm text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-bold text-[#17275B] dark:text-white">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2455B8] text-white text-xs shrink-0">
                1
              </span>
              <span className="truncate">مراجعة السلة</span>
            </div>
            <div className="flex items-center gap-2 font-medium text-muted-foreground">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold shrink-0">
                2
              </span>
              <span className="truncate">الدفع الآمن</span>
            </div>
            <div className="flex items-center gap-2 font-medium text-muted-foreground">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold shrink-0">
                3
              </span>
              <span className="truncate">تفعيل فوري</span>
            </div>
          </div>
        )}

        {count === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2455B8]/10 text-[#2455B8]">
              <ShoppingBag size={30} />
            </div>
            <h2 className="text-xl font-extrabold text-[#17275B] dark:text-white mb-2">
              سلة الشراء فارغة
            </h2>
            <p className="text-sm text-muted-foreground mb-6">
              تصفح الكورسات المتاحة وأضف ما يناسبك للبدء في التعلم.
            </p>
            <Link to="/courses">
              <Button className="bg-[#17275B] hover:bg-[#2455B8] text-white rounded-xl px-8 gap-2" size="lg">
                <span>تصفح الكورسات</span>
                <ArrowLeft size={17} />
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-6 items-start">
            {/* Items */}
            <div className="lg:col-span-2 space-y-3.5">
              {items.map((item) => {
                const ext = extras[item.course_id];
                const isFree = ext?.is_free || item.course.price === 0;
                return (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex gap-4 shadow-sm hover:border-[#2455B8]/30 transition-colors"
                  >
                    <Link to="/courses/$courseId" params={{ courseId: item.course_id }} className="shrink-0">
                      {item.course.image_url ? (
                        <img
                          src={item.course.image_url}
                          alt={item.course.title}
                          className="w-24 h-24 sm:w-28 sm:h-24 rounded-xl object-cover border border-slate-200/70 dark:border-slate-700"
                        />
                      ) : (
                        <div className="w-24 h-24 sm:w-28 sm:h-24 rounded-xl bg-gradient-to-br from-[#17275B] to-[#2455B8] flex items-center justify-center text-white">
                          <BookOpen size={24} />
                        </div>
                      )}
                    </Link>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <Link to="/courses/$courseId" params={{ courseId: item.course_id }}>
                          <h3 className="font-extrabold text-base text-[#17275B] dark:text-white hover:text-[#2455B8] transition-colors line-clamp-1">
                            {item.course.title}
                          </h3>
                        </Link>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          المدرّس: {item.course.instructor || "معلوم"}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2">
                        <span
                          className={`text-base sm:text-lg font-extrabold ${
                            isFree ? "text-emerald-600" : "text-[#17275B] dark:text-white"
                          }`}
                        >
                          {isFree ? "مجاني" : formatPrice(item.course.price, item.course.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.course_id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-destructive hover:bg-destructive/10 px-2.5 py-1.5 rounded-lg transition-colors"
                        >
                          <Trash2 size={14} />
                          <span>إزالة</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Summary */}
            <div className="lg:col-span-1">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 sticky top-24 shadow-lg shadow-[#17275B]/5 space-y-5">
                <h2 className="text-lg font-extrabold text-[#17275B] dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
                  ملخص الطلب
                </h2>

                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>الكورسات المجانية</span>
                    <span className="font-bold text-foreground">{freeItems.length}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>الكورسات المدفوعة</span>
                    <span className="font-bold text-foreground">{paidItems.length}</span>
                  </div>
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 mt-3 flex justify-between items-baseline">
                    <span className="font-bold text-foreground">إجمالي الدفع</span>
                    <span className="text-2xl font-extrabold text-[#17275B] dark:text-white">
                      {formatPrice(paidTotal, paidCurrency)}
                    </span>
                  </div>
                  {mixedCurrencies && (
                    <p className="text-xs text-destructive mt-2 rounded-xl bg-destructive/10 p-2.5">
                      ⚠️ سلتك تحتوي كورسات بعملات مختلفة ({paidCurrencies.join("، ")}). الرجاء دفع كل عملة على حدة.
                    </p>
                  )}
                </div>

                <Button
                  size="lg"
                  className="w-full bg-[#17275B] hover:bg-[#2455B8] text-white rounded-xl h-12 font-extrabold gap-2 shadow-md shadow-[#17275B]/15"
                  onClick={handleCheckout}
                  disabled={busy || mixedCurrencies || (freeItems.length === 0 && paidItemsReady.length === 0)}
                >
                  {busy ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>جاري التحويل لبوابة الدفع...</span>
                    </>
                  ) : paidItemsReady.length > 0 ? (
                    <>
                      <CreditCard size={18} />
                      <span>الدفع بـ Visa / Mastercard — {formatPrice(paidTotal, paidCurrency)}</span>
                    </>
                  ) : freeItems.length > 0 ? (
                    <>
                      <CheckCircle2 size={18} />
                      <span>تأكيد التسجيل المجاني</span>
                    </>
                  ) : (
                    <span>لا يوجد ما يمكن دفعه</span>
                  )}
                </Button>

                {paidItemsReady.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full rounded-xl h-11 font-bold gap-2 border-[#2455B8]/30 text-[#17275B] hover:bg-[#2455B8]/5 dark:text-slate-100"
                    onClick={() => setBankTransferOpen(true)}
                  >
                    <Building2 size={17} className="text-[#2455B8]" />
                    <span>التحويل البنكي / STC Pay / InstaPay</span>
                  </Button>
                )}

                {/* Trust & Security Highlights */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
                    <span>دفع آمن ومُشفّر عبر بوابة فواتيرك (Visa / Mastercard)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Zap size={15} className="text-[#F28B19] shrink-0" />
                    <span>تفعيل فوري للكورسات فور إتمام الدفع</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail size={15} className="text-[#2455B8] shrink-0" />
                    <span>إيصال وفاتورة تلقائية على بريدك الإلكتروني</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1 text-[11px] text-muted-foreground/80">
                    <Lock size={13} className="shrink-0" />
                    <span>يدعم البطاقات البنكية Visa / Mastercard و Apple Pay</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ManualPaymentDialog
        open={bankTransferOpen}
        onClose={() => setBankTransferOpen(false)}
        userId={userId}
        kind="course"
        courseIds={paidItemsReady.map((i) => i.course_id)}
        itemTitle={
          paidItemsReady.length === 1
            ? paidItemsReady[0].course.title
            : `${paidItemsReady.length} كورسات في السلة`
        }
        amount={paidTotal}
        currency={paidCurrency}
      />
    </div>
  );
}
