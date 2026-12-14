import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Building2,
  CheckCircle2,
  Copy,
  Loader2,
  Smartphone,
  Upload,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPrice } from "@/lib/currency";

export type TransferMethod = "saudi_bank" | "stc_pay" | "egypt_bank" | "instapay";

export interface TransferSettings {
  id: string;
  saudi_bank_name: string;
  saudi_account_name: string;
  saudi_iban: string;
  stc_pay_number: string;
  egypt_bank_name: string;
  egypt_account_name: string;
  egypt_account_number: string;
  instapay_address: string;
  notes: string;
}

interface ManualPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  kind: "course" | "book" | "package";
  bookingId?: string;
  courseIds?: string[];
  bookId?: string;
  itemTitle: string;
  amount: number;
  currency?: string | null;
  onSubmitted?: () => void;
}

const METHOD_META: Record<
  TransferMethod,
  { label: string; badge: string; icon: typeof Building2 }
> = {
  saudi_bank: { label: "تحويل بنكي سعودي", badge: "SA", icon: Building2 },
  stc_pay: { label: "STC Pay", badge: "STC", icon: Smartphone },
  egypt_bank: { label: "تحويل بنكي مصري", badge: "EG", icon: Building2 },
  instapay: { label: "InstaPay مصر", badge: "IP", icon: Smartphone },
};

export function ManualPaymentDialog({
  open,
  onClose,
  userId,
  kind,
  courseIds = [],
  bookId,
  bookingId,
  itemTitle,
  amount,
  currency = "SAR",
  onSubmitted,
}: ManualPaymentDialogProps) {
  const [settings, setSettings] = useState<TransferSettings | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [method, setMethod] = useState<TransferMethod>("saudi_bank");
  const [senderName, setSenderName] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSubmitted(false);
    setLoadingSettings(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any)
      .from("payment_transfer_settings")
      .select("*")
      .limit(1)
      .maybeSingle()
      .then(({ data }: { data: TransferSettings | null }) => {
        if (data) {
          setSettings(data);
          if (data.saudi_iban) setMethod("saudi_bank");
          else if (data.stc_pay_number) setMethod("stc_pay");
          else if (data.instapay_address) setMethod("instapay");
          else if (data.egypt_account_number) setMethod("egypt_bank");
        }
        setLoadingSettings(false);
      });
  }, [open]);

  const copyValue = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(`تم نسخ ${label}`);
    } catch {
      toast.info(val);
    }
  };

  const configuredMethods = (Object.keys(METHOD_META) as TransferMethod[]).filter((key) => {
    if (!settings) return false;
    if (key === "saudi_bank") return !!settings.saudi_iban;
    if (key === "stc_pay") return !!settings.stc_pay_number;
    if (key === "egypt_bank") return !!settings.egypt_account_number;
    return !!settings.instapay_address;
  });
  const manualTransferAvailable = configuredMethods.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTransferAvailable || !configuredMethods.includes(method)) {
      toast.error("التحويل اليدوي غير متاح حاليًا لعدم إدخال بيانات الحسابات");
      return;
    }
    if (!userId) {
      toast.error("يرجى تسجيل الدخول أولاً");
      return;
    }
    if (!receiptFile && !referenceNumber.trim()) {
      toast.error("أرفق صورة الإيصال أو أدخل رقم المرجع / العملية");
      return;
    }

    setSubmitting(true);
    try {
      let receiptPath: string | null = null;
      if (receiptFile) {
        const ext = receiptFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("payment-receipts")
          .upload(path, receiptFile, { upsert: false });
        if (upErr) {
          toast.error("تعذر رفع صورة الإيصال", { description: upErr.message });
          return;
        }
        receiptPath = path;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any)
        .from("manual_payment_requests")
        .insert({
          user_id: userId,
          kind,
          course_ids: kind === "course" ? courseIds : [],
          book_id: kind === "book" ? bookId || null : null,
          amount,
          currency: (currency || "SAR").toUpperCase(),
          transfer_method: method,
          reference_number: referenceNumber.trim() || null,
          receipt_path: receiptPath,
          sender_name: senderName.trim() || null,
          notes: [bookingId ? `[booking:${bookingId}]` : "", notes.trim()].filter(Boolean).join(" ") || null,
          status: "pending",
        });

      if (error) {
        toast.error("تعذر إرسال طلب التحويل", { description: error.message });
        return;
      }

      setSubmitted(true);
      toast.success("تم إرسال طلب التحويل بنجاح! سيتم تفعيل طلبك فور المراجعة.");
      onSubmitted?.();
    } finally {
      setSubmitting(false);
    }
  };

  const renderAccountDetails = () => {
    if (loadingSettings) {
      return <p className="text-xs text-muted-foreground py-3">جاري تحميل بيانات الحساب...</p>;
    }
    if (!settings) return null;

    const rows: Array<{ label: string; value: string; ltr?: boolean }> = [];
    if (method === "saudi_bank") {
      if (settings.saudi_bank_name) rows.push({ label: "اسم البنك", value: settings.saudi_bank_name });
      if (settings.saudi_account_name) rows.push({ label: "اسم الحساب", value: settings.saudi_account_name });
      if (settings.saudi_iban) rows.push({ label: "رقم الآيبان (IBAN)", value: settings.saudi_iban, ltr: true });
    } else if (method === "stc_pay") {
      if (settings.stc_pay_number) rows.push({ label: "رقم STC Pay", value: settings.stc_pay_number, ltr: true });
      if (settings.saudi_account_name) rows.push({ label: "اسم المستفيد", value: settings.saudi_account_name });
    } else if (method === "egypt_bank") {
      if (settings.egypt_bank_name) rows.push({ label: "اسم البنك", value: settings.egypt_bank_name });
      if (settings.egypt_account_name) rows.push({ label: "اسم الحساب", value: settings.egypt_account_name });
      if (settings.egypt_account_number) rows.push({ label: "رقم الحساب / IBAN", value: settings.egypt_account_number, ltr: true });
    } else if (method === "instapay") {
      if (settings.instapay_address) rows.push({ label: "عنوان InstaPay", value: settings.instapay_address, ltr: true });
      if (settings.egypt_account_name) rows.push({ label: "اسم المستفيد", value: settings.egypt_account_name });
    }

    if (rows.length === 0) {
      return (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          لم يتم إدخال بيانات هذا الحساب من لوحة التحكم بعد — يمكنك اختيار طريقة أخرى أو التواصل مع الإدارة.
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-[#2455B8]/20 bg-[#F5F7FB] dark:bg-slate-800/60 p-4 space-y-2.5">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="text-muted-foreground shrink-0">{r.label}:</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="font-bold text-[#17275B] dark:text-white truncate"
                dir={r.ltr ? "ltr" : "rtl"}
              >
                {r.value}
              </span>
              <button
                type="button"
                onClick={() => void copyValue(r.value, r.label)}
                className="p-1 rounded-md hover:bg-white dark:hover:bg-slate-700 text-[#2455B8] shrink-0"
                title={`نسخ ${r.label}`}
              >
                <Copy size={13} />
              </button>
            </div>
          </div>
        ))}
        {settings.notes && (
          <p className="pt-2 border-t border-slate-200/70 dark:border-slate-700 text-[11px] text-muted-foreground">
            {settings.notes}
          </p>
        )}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold text-[#17275B] dark:text-white">
            الدفع بالتحويل البنكي / STC Pay / InstaPay
          </DialogTitle>
        </DialogHeader>

        {submitted ? (
          <div className="py-6 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
              <CheckCircle2 size={34} />
            </div>
            <h3 className="text-xl font-extrabold text-[#17275B] dark:text-white">
              تم استلام طلب التحويل!
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              طلبك لـ <strong className="text-foreground">{itemTitle}</strong> بقيمة{" "}
              <strong className="text-primary">{formatPrice(amount, currency)}</strong> قيد المراجعة الآن، وسيصلك إشعار فور التفعيل.
            </p>
            <Button onClick={onClose} className="bg-[#17275B] hover:bg-[#2455B8] text-white rounded-xl px-8">
              تم
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl bg-[#17275B] text-white p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] text-white/75">المطلوب سداده عن</p>
                <p className="text-sm font-bold truncate">{itemTitle}</p>
              </div>
              <span className="text-lg font-extrabold text-[#F28B19] shrink-0">
                {formatPrice(amount, currency)}
              </span>
            </div>

            {!loadingSettings && !manualTransferAvailable && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                التحويل اليدوي غير متاح حاليًا: لم تُدخل بيانات الحسابات البنكية أو المحافظ بعد. استخدم بوابة الدفع الإلكتروني أو تواصل مع الإدارة.
              </div>
            )}

            {/* Method Selector */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold">اختر وسيلة التحويل</Label>
              <div className="grid grid-cols-2 gap-2">
                {configuredMethods.map((key) => {
                  const meta = METHOD_META[key];
                  const Icon = meta.icon;
                  const active = method === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMethod(key)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all text-start ${
                        active
                          ? "border-[#2455B8] bg-[#2455B8]/10 text-[#17275B] dark:text-blue-300 ring-1 ring-[#2455B8]/30"
                          : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                      }`}
                    >
                      <Icon size={15} className={active ? "text-[#2455B8]" : ""} />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {renderAccountDetails()}

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sender-name" className="text-xs">اسم المحوّل (اختياري)</Label>
                <Input
                  id="sender-name"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="الاسم كما يظهر في التحويل"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ref-num" className="text-xs">رقم المرجع / العملية</Label>
                <Input
                  id="ref-num"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="مثال: 123456789"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receipt-file" className="text-xs">صورة إيصال التحويل</Label>
              <label
                htmlFor="receipt-file"
                className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border hover:border-[#2455B8]/50 bg-muted/30 p-3.5 text-xs font-semibold text-muted-foreground cursor-pointer transition-colors"
              >
                <Upload size={16} className="text-[#2455B8]" />
                <span className="truncate">
                  {receiptFile ? receiptFile.name : "اضغط لاختيار صورة الإيصال (PNG / JPG / PDF)"}
                </span>
              </label>
              <input
                id="receipt-file"
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="transfer-notes" className="text-xs">ملاحظات إضافية (اختياري)</Label>
              <Input
                id="transfer-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي تفاصيل إضافية..."
              />
            </div>

            <Button
              type="submit"
              disabled={submitting || loadingSettings || !manualTransferAvailable}
              className="w-full h-11 rounded-xl bg-[#17275B] hover:bg-[#2455B8] text-white font-bold gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>جاري إرسال الطلب...</span>
                </>
              ) : (
                <span>تأكيد وإرسال إيصال التحويل</span>
              )}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
