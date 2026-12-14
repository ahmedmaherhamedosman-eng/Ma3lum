import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Building2, CheckCircle2, Eye, Loader2, Save, Settings2, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/currency";
import { fetchAllPaged } from "@/lib/paged-fetch";
import type { TransferSettings } from "@/components/ManualPaymentDialog";

export const Route = createFileRoute("/admin/payments")({
  head: () => ({ meta: [{ title: "المدفوعات — معلوم" }] }),
  component: AdminPayments,
});

interface PaymentRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  payment_provider: string | null;
  stripe_session_id: string | null;
  created_at: string;
  user_id: string;
  course_id: string | null;
  live_session_id?: string | null;
  course_title?: string;
  user_name?: string;
  provider_payment_id?: string | null;
  duplicate_count?: number;
}

interface CourseTitleRow {
  id: string;
  title: string;
}

interface SessionTitleRow {
  id: string;
  title: string;
}

interface ProfileNameRow {
  user_id: string;
  full_name: string | null;
  email?: string | null;
  phone?: string | null;
}

interface ManualPaymentRequestRow {
  id: string;
  user_id: string;
  kind: "course" | "book";
  course_ids: string[];
  book_id: string | null;
  amount: number;
  currency: string;
  transfer_method: string;
  reference_number: string | null;
  receipt_path: string | null;
  sender_name: string | null;
  notes: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
  user_name?: string;
  user_contact?: string;
  item_label?: string;
}

const METHOD_LABELS: Record<string, string> = {
  saudi_bank: "تحويل بنكي سعودي",
  stc_pay: "STC Pay",
  egypt_bank: "تحويل بنكي مصري",
  instapay: "InstaPay مصر",
};

const isTestPayment = (p: { stripe_session_id?: string | null }) =>
  !!p.stripe_session_id?.startsWith("cs_test_");

const statusColor: Record<string, string> = {
  completed: "bg-success/10 text-success",
  pending: "bg-warm/15 text-warm-foreground",
  failed: "bg-destructive/10 text-destructive",
  refunded: "bg-muted text-muted-foreground",
};

const statusLabel: Record<string, string> = {
  completed: "ناجح",
  pending: "قيد الانتظار",
  failed: "فاشل",
  refunded: "مسترد",
};

function AdminPayments() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [manualRequests, setManualRequests] = useState<ManualPaymentRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [actingRequestId, setActingRequestId] = useState<string | null>(null);
  const [settings, setSettings] = useState<TransferSettings>({
    id: "",
    saudi_bank_name: "",
    saudi_account_name: "",
    saudi_iban: "",
    stc_pay_number: "",
    egypt_bank_name: "",
    egypt_account_name: "",
    egypt_account_number: "",
    instapay_address: "",
    notes: "",
  });

  const load = async () => {
    setLoading(true);
    try {
    const [pays, manualData, { data: settingsData }] = await Promise.all([
      fetchAllPaged((from, to) => supabase.from("payments").select("*").order("created_at", { ascending: false }).range(from, to)),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      fetchAllPaged((from, to) => (supabase as any).from("manual_payment_requests").select("*").order("created_at", { ascending: false }).range(from, to)),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase as any).from("payment_transfer_settings").select("*").limit(1).maybeSingle(),
    ]);

    if (settingsData) setSettings(settingsData as TransferSettings);

    const manualRows = (manualData as ManualPaymentRequestRow[]) || [];
    const payRows = pays || [];

    const allCourseIds = [
      ...new Set([
        ...payRows.map((p) => p.course_id).filter((x): x is string => !!x),
        ...manualRows.flatMap((m) => m.course_ids || []),
      ]),
    ];
    const allBookIds = [
      ...new Set(manualRows.map((m) => m.book_id).filter((x): x is string => !!x)),
    ];
    const sessionIds = [...new Set(payRows.map((p) => p.live_session_id).filter((x): x is string => !!x))];
    const userIds = [
      ...new Set([
        ...payRows.map((p) => p.user_id),
        ...manualRows.map((m) => m.user_id),
      ]),
    ];

    const [coursesRes, booksRes, sessionsRes, profilesRes] = await Promise.all([
      allCourseIds.length ? supabase.from("courses").select("id, title").in("id", allCourseIds) : Promise.resolve({ data: [] as CourseTitleRow[] }),
      allBookIds.length ? supabase.from("books").select("id, title").in("id", allBookIds) : Promise.resolve({ data: [] as CourseTitleRow[] }),
      sessionIds.length ? supabase.from("live_sessions").select("id, title").in("id", sessionIds) : Promise.resolve({ data: [] as SessionTitleRow[] }),
      userIds.length ? supabase.from("profiles").select("user_id, full_name, phone").in("user_id", userIds) : Promise.resolve({ data: [] as ProfileNameRow[] }),
    ]);

    const lookupError = ([coursesRes, booksRes, sessionsRes, profilesRes] as Array<{ error?: { message: string } | null }>).find((r) => r.error)?.error;
    if (lookupError) toast.error("تعذر تحميل بعض بيانات المدفوعات", { description: lookupError.message });
    const courseMap = Object.fromEntries((((coursesRes.data as CourseTitleRow[] | null) || []).map((c) => [c.id, c.title])));
    const bookMap = Object.fromEntries((((booksRes.data as CourseTitleRow[] | null) || []).map((b) => [b.id, b.title])));
    const sessionMap = Object.fromEntries((((sessionsRes.data as SessionTitleRow[] | null) || []).map((c) => [c.id, c.title])));
    const profileMap = Object.fromEntries((((profilesRes.data as ProfileNameRow[] | null) || []).map((p) => [p.user_id, p])));

    // Dedupe display: retries created several rows with the same provider id.
    const seenProviderIds = new Map<string, number>();
    payRows.forEach((p) => {
      const key = p.stripe_session_id || p.provider_payment_id;
      if (key) seenProviderIds.set(key, (seenProviderIds.get(key) || 0) + 1);
    });
    const shownProviderIds = new Set<string>();
    const dedupedPayRows = payRows.filter((p) => {
      const key = p.stripe_session_id || p.provider_payment_id;
      if (!key) return true;
      if (shownProviderIds.has(key)) return false;
      shownProviderIds.add(key);
      return true;
    });

    setPayments(
      dedupedPayRows.map((p) => ({
        ...p,
        course_title: p.course_id
          ? courseMap[p.course_id] || "—"
          : p.live_session_id
            ? `🎥 ${sessionMap[p.live_session_id] || "حصة مباشرة"}`
            : "—",
        user_name: profileMap[p.user_id]?.full_name || "—",
        duplicate_count: seenProviderIds.get(p.stripe_session_id || p.provider_payment_id || "") || 1,
      }))
    );

    setManualRequests(
      manualRows.map((m) => {
        const prof = profileMap[m.user_id];
        const label =
          m.kind === "book" && m.book_id
            ? `📖 ${bookMap[m.book_id] || "كتاب"}`
            : (m.course_ids || []).map((cid) => courseMap[cid]).filter(Boolean).join(" + ") || "كورس";
        return {
          ...m,
          user_name: prof?.full_name || m.sender_name || "طالب",
          user_contact: prof?.phone || "",
          item_label: label,
        };
      })
    );
    } catch (err) {
      toast.error("تعذر تحميل المدفوعات", { description: err instanceof Error ? err.message : "حدث خطأ غير متوقع" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        saudi_bank_name: settings.saudi_bank_name,
        saudi_account_name: settings.saudi_account_name,
        saudi_iban: settings.saudi_iban,
        stc_pay_number: settings.stc_pay_number,
        egypt_bank_name: settings.egypt_bank_name,
        egypt_account_name: settings.egypt_account_name,
        egypt_account_number: settings.egypt_account_number,
        instapay_address: settings.instapay_address,
        notes: settings.notes,
        updated_at: new Date().toISOString(),
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const query = (supabase as any).from("payment_transfer_settings");
      const { error } = settings.id
        ? await query.update(payload).eq("id", settings.id)
        : await query.insert(payload);
      if (error) {
        toast.error("تعذر حفظ بيانات الحسابات", { description: error.message });
        return;
      }
      toast.success("تم حفظ بيانات الحسابات البنكية والمحافظ بنجاح");
      setShowSettings(false);
      void load();
    } finally {
      setSavingSettings(false);
    }
  };

  const handleViewReceipt = async (path: string) => {
    const { data, error } = await supabase.storage
      .from("payment-receipts")
      .createSignedUrl(path, 60 * 15);
    if (error || !data?.signedUrl) {
      toast.error("تعذر فتح صورة الإيصال");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const handleApproveRequest = async (req: ManualPaymentRequestRow) => {
    if (!window.confirm(`تأكيد قبول التحويل وتفعيل "${req.item_label}" للطالب "${req.user_name}"؟`)) return;
    setActingRequestId(req.id);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any).rpc("approve_manual_payment_request", {
        _request_id: req.id,
      });
      if (error) {
        toast.error("تعذر قبول الطلب", { description: error.message });
        return;
      }
      toast.success("تم قبول التحويل وتفعيل الاشتراك للطالب!");
      void load();
    } finally {
      setActingRequestId(null);
    }
  };

  const handleRejectRequest = async (req: ManualPaymentRequestRow) => {
    const note = window.prompt("سبب الرفض (اختياري):", "");
    if (note === null) return;
    setActingRequestId(req.id);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any).rpc("reject_manual_payment_request", {
        _request_id: req.id,
        _admin_note: note.trim() || null,
      });
      if (error) {
        toast.error("تعذر رفض الطلب", { description: error.message });
        return;
      }
      toast.success("تم رفض طلب التحويل");
      void load();
    } finally {
      setActingRequestId(null);
    }
  };

  const filtered = payments.filter((p) => {
    const matchStatus = filter === "all" || p.status === filter;
    const matchSearch =
      !search ||
      p.user_name?.toLowerCase().includes(search.toLowerCase()) ||
      p.course_title?.toLowerCase().includes(search.toLowerCase()) ||
      p.stripe_session_id?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const realCompleted = payments.filter((p) => p.status === "completed" && !isTestPayment(p));
  const testCompleted = payments.filter((p) => p.status === "completed" && isTestPayment(p));
  const stats = {
    total: realCompleted.reduce((s, p) => s + Number(p.amount), 0),
    completed: realCompleted.length,
    testCompleted: testCompleted.length,
    failed: payments.filter((p) => p.status === "failed").length,
    pending: payments.filter((p) => p.status === "pending").length,
  };

  // Last 30 days revenue
  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (29 - i));
    return { date: d, total: 0 };
  });
  realCompleted.forEach((p) => {
    const d = new Date(p.created_at);
    const dayIndex = last30Days.findIndex((x) => x.date.toDateString() === d.toDateString());
    if (dayIndex >= 0) last30Days[dayIndex].total += Number(p.amount);
  });
  const maxRevenue = Math.max(...last30Days.map((x) => x.total), 1);

  const pendingRequestsCount = manualRequests.filter((r) => r.status === "pending").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">💳 المدفوعات والتحويلات</h1>
        <Button
          type="button"
          variant={showSettings ? "default" : "outline"}
          size="sm"
          onClick={() => setShowSettings(!showSettings)}
          className="gap-1.5 rounded-xl"
        >
          <Settings2 size={15} />
          <span>إعدادات الحسابات البنكية والمحافظ</span>
        </Button>
      </div>

      {/* Bank & Wallet Settings Form */}
      {showSettings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-card rounded-2xl border border-primary/25 p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Building2 size={18} className="text-primary" />
            <h2 className="font-bold text-base text-foreground">
              بيانات الاستلام الظاهرة للطلاب عند التحويل البنكي
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3 rounded-xl border border-border p-4 bg-muted/20">
              <h3 className="text-sm font-bold text-primary">🇸🇦 الحساب السعودي & STC Pay</h3>
              <div className="space-y-1.5">
                <Label className="text-xs">اسم البنك السعودي</Label>
                <Input
                  value={settings.saudi_bank_name}
                  onChange={(e) => setSettings({ ...settings, saudi_bank_name: e.target.value })}
                  placeholder="مثال: مصرف الراجحي / البنك الأهلي"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">اسم صاحب الحساب</Label>
                <Input
                  value={settings.saudi_account_name}
                  onChange={(e) => setSettings({ ...settings, saudi_account_name: e.target.value })}
                  placeholder="الاسم الكامل للمستفيد"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">رقم الآيبان (IBAN)</Label>
                <Input
                  value={settings.saudi_iban}
                  onChange={(e) => setSettings({ ...settings, saudi_iban: e.target.value })}
                  placeholder="SA00 0000 0000 0000 0000 0000"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">رقم STC Pay</Label>
                <Input
                  value={settings.stc_pay_number}
                  onChange={(e) => setSettings({ ...settings, stc_pay_number: e.target.value })}
                  placeholder="05xxxxxxxx"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border p-4 bg-muted/20">
              <h3 className="text-sm font-bold text-primary">🇪🇬 الحساب المصري & InstaPay</h3>
              <div className="space-y-1.5">
                <Label className="text-xs">اسم البنك المصري</Label>
                <Input
                  value={settings.egypt_bank_name}
                  onChange={(e) => setSettings({ ...settings, egypt_bank_name: e.target.value })}
                  placeholder="مثال: البنك الأهلي المصري / CIB / بنك مصر"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">اسم صاحب الحساب</Label>
                <Input
                  value={settings.egypt_account_name}
                  onChange={(e) => setSettings({ ...settings, egypt_account_name: e.target.value })}
                  placeholder="الاسم الكامل للمستفيد"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">رقم الحساب / IBAN المصري</Label>
                <Input
                  value={settings.egypt_account_number}
                  onChange={(e) => setSettings({ ...settings, egypt_account_number: e.target.value })}
                  placeholder="رقم الحساب أو IBAN"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">عنوان InstaPay</Label>
                <Input
                  value={settings.instapay_address}
                  onChange={(e) => setSettings({ ...settings, instapay_address: e.target.value })}
                  placeholder="username@instapay أو رقم الهاتف"
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">ملاحظات تظهر للطالب في نافذة التحويل</Label>
            <Input
              value={settings.notes}
              onChange={(e) => setSettings({ ...settings, notes: e.target.value })}
              placeholder="يرجى إرسال صورة إيصال التحويل ليتم التفعيل فوراً..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setShowSettings(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={savingSettings} className="gap-1.5">
              {savingSettings ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              <span>حفظ الحسابات</span>
            </Button>
          </div>
        </form>
      )}

      {/* Pending & Recent Manual Transfer Requests */}
      {manualRequests.length > 0 && (
        <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Building2 size={18} className="text-primary" />
              <span>طلبات التحويل البنكي</span>
              {pendingRequestsCount > 0 && (
                <span className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 text-xs font-extrabold">
                  {pendingRequestsCount} بانتظار المراجعة
                </span>
              )}
            </h2>
          </div>

          <div className="space-y-3">
            {manualRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-3.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-foreground">{req.user_name}</span>
                    <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                      {METHOD_LABELS[req.transfer_method] || req.transfer_method}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        req.status === "approved"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : req.status === "rejected"
                            ? "bg-rose-500/15 text-rose-700"
                            : "bg-amber-500/15 text-amber-700"
                      }`}
                    >
                      {req.status === "approved" ? "مقبول ومفعّل" : req.status === "rejected" ? "مرفوض" : "قيد المراجعة"}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-foreground/90">
                    {req.item_label} — <span className="text-primary font-extrabold">{formatPrice(req.amount, req.currency)}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground flex flex-wrap gap-2">
                    {req.user_contact && <span dir="ltr">{req.user_contact}</span>}
                    {req.reference_number && <span dir="ltr">• مرجع: {req.reference_number}</span>}
                    <span>• {new Date(req.created_at).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })}</span>
                  </p>
                  {req.notes && <p className="text-xs text-muted-foreground">ملاحظة: {req.notes}</p>}
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {req.receipt_path && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleViewReceipt(req.receipt_path!)}
                      className="gap-1 text-xs"
                    >
                      <Eye size={14} />
                      <span>عرض الإيصال</span>
                    </Button>
                  )}
                  {req.status === "pending" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={actingRequestId === req.id}
                        onClick={() => void handleApproveRequest(req)}
                        className="gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        {actingRequestId === req.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                        <span>قبول وتفعيل</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={actingRequestId === req.id}
                        onClick={() => void handleRejectRequest(req)}
                        className="gap-1 text-xs border-destructive/40 text-destructive hover:bg-destructive/10"
                      >
                        <XCircle size={14} />
                        <span>رفض</span>
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground mb-1">الإيرادات الحقيقية (بدون عمليات الاختبار)</div>
          <div className="text-2xl font-bold text-success">{formatPrice(stats.total)}</div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground mb-1">عمليات ناجحة حقيقية{stats.testCompleted > 0 ? ` (+${stats.testCompleted} اختبار)` : ""}</div>
          <div className="text-2xl font-bold text-foreground">{stats.completed}</div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground mb-1">قيد الانتظار</div>
          <div className="text-2xl font-bold text-warm-foreground">{stats.pending}</div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground mb-1">فشلت</div>
          <div className="text-2xl font-bold text-destructive">{stats.failed}</div>
        </div>
      </div>

      {/* 30-day chart */}
      <div className="bg-card rounded-xl border border-border p-4 mb-6">
        <div className="text-sm font-bold text-foreground mb-3">الإيرادات — آخر 30 يوم</div>
        <div className="flex items-end gap-1 h-24" dir="ltr">
          {last30Days.map((d, i) => (
            <div
              key={i}
              className="flex-1 bg-primary/20 hover:bg-primary/40 rounded-t transition-colors relative group"
              style={{ height: `${(d.total / maxRevenue) * 100}%`, minHeight: d.total > 0 ? "4px" : "1px" }}
              title={`${d.date.toLocaleDateString("ar-EG")}: ${d.total.toFixed(2)} ر.س`}
            >
              {d.total > 0 && (
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] opacity-0 group-hover:opacity-100 bg-foreground text-background px-1 rounded whitespace-nowrap">
                  {d.total.toFixed(0)} ر.س
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <Input
          placeholder="بحث بالاسم، الكورس، أو رقم العملية..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1"
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm sm:w-48"
        >
          <option value="all">كل الحالات</option>
          <option value="completed">ناجحة</option>
          <option value="pending">قيد الانتظار</option>
          <option value="failed">فاشلة</option>
          <option value="refunded">مستردة</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th className="text-right p-3 font-medium text-muted-foreground">الطالب</th>
                <th className="text-right p-3 font-medium text-muted-foreground">الكورس</th>
                <th className="text-right p-3 font-medium text-muted-foreground">المبلغ</th>
                <th className="text-right p-3 font-medium text-muted-foreground">الحالة</th>
                <th className="text-right p-3 font-medium text-muted-foreground hidden md:table-cell">التاريخ</th>
                <th className="text-right p-3 font-medium text-muted-foreground hidden lg:table-cell">رقم العملية</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">جاري التحميل...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">لا توجد مدفوعات</td></tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="border-b border-border hover:bg-muted/30">
                    <td className="p-3 font-medium text-foreground">{p.user_name}</td>
                    <td className="p-3 text-muted-foreground">{p.course_title}</td>
                    <td className="p-3 font-bold">{formatPrice(p.amount, p.currency)}</td>
                    <td className="p-3">
                      <span className={`text-xs px-2 py-1 rounded-full ${statusColor[p.status] || "bg-muted"}`}>
                        {statusLabel[p.status] || p.status}
                      </span>
                      {isTestPayment(p) && (
                        <span className="ms-1 text-xs px-2 py-1 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300">اختبار</span>
                      )}
                      {(p.duplicate_count || 1) > 1 && (
                        <span className="ms-1 text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground" title="سجلات مكررة لنفس العملية">×{p.duplicate_count}</span>
                      )}
                    </td>
                    <td className="p-3 text-muted-foreground hidden md:table-cell">
                      {new Date(p.created_at).toLocaleDateString("ar-EG", { dateStyle: "short" })}
                    </td>
                    <td className="p-3 text-muted-foreground hidden lg:table-cell font-mono text-xs" dir="ltr">
                      {p.stripe_session_id?.slice(0, 20) || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
