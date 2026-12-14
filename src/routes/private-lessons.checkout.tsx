import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { PrivateLessonPackage, PrivateLessonTeacher } from "@/lib/private-lessons";
import { CreditCard, Landmark, ShieldCheck } from "lucide-react";
import { ManualPaymentDialog } from "@/components/ManualPaymentDialog";
import { useFawaterkCheckout } from "@/hooks/useFawaterkCheckout";

export const Route = createFileRoute("/private-lessons/checkout")({
  head: () => ({ meta: [{ title: "تأكيد الحجز — معلوم" }] }),
  component: PrivateLessonsCheckout,
});

function PrivateLessonsCheckout() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [packageRow, setPackageRow] = useState<PrivateLessonPackage | null>(null);
  const [teacher, setTeacher] = useState<PrivateLessonTeacher | null>(null);
  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [educationLevel, setEducationLevel] = useState("ثانوي");
  const [subject, setSubject] = useState("رياضيات");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"fawaterk" | "manual">("fawaterk");
  const [manualAvailable, setManualAvailable] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [pendingBookingId, setPendingBookingId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const { openCheckout, loading: fawaterkLoading } = useFawaterkCheckout();
  const [isSaving, setIsSaving] = useState(false);

  const searchParams = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
  const packageId = searchParams.get("packageId") || "";
  const teacherId = searchParams.get("teacherId") || "";
  const initialSubject = searchParams.get("subject") || "";
  const initialDate = searchParams.get("date") || "";
  const initialTime = searchParams.get("time") || "";

  useEffect(() => {
    if (initialSubject) setSubject(initialSubject);
    if (initialDate) setDate(initialDate);
    if (initialTime) setTime(initialTime);
  }, [initialDate, initialSubject, initialTime]);

  useEffect(() => {
    const load = async () => {
      const { data: sessionRes } = await supabase.auth.getSession();
      const session = sessionRes.session;
      if (!session) {
        navigate({ to: "/login" });
        return;
      }

      const [profileRes, pkgRes, teacherRes, fallbackPkgRes] = await Promise.all([
        supabase.from("profiles").select("full_name, phone, education_level").eq("user_id", session.user.id).maybeSingle(),
        packageId
          ? supabase
              .from("private_lesson_packages")
              .select("id,name,slug,short_description,full_description,badge,icon,color_key,duration_minutes,sessions_count,includes_followup,includes_homework,includes_reports,includes_tests,includes_summaries,includes_question_bank,includes_certificate,includes_priority_booking,includes_reschedule,includes_tech_support,feature_list,old_price,price,discount_percent,is_featured,sort_order,cancellation_policy,refund_policy,seats_remaining,image_url")
              .eq("id", packageId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        teacherId
          ? supabase
              .from("teacher_applications")
              .select("id,full_name,specialization,teaching_subject,years_experience,profile_image_url,bio_short,rating_avg,rating_count,students_count,courses_count,grade_levels,availability,badge,status")
              .eq("id", teacherId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from("private_lesson_packages")
          .select("id,name,slug,short_description,full_description,badge,icon,color_key,duration_minutes,sessions_count,includes_followup,includes_homework,includes_reports,includes_tests,includes_summaries,includes_question_bank,includes_certificate,includes_priority_booking,includes_reschedule,includes_tech_support,feature_list,old_price,price,discount_percent,is_featured,sort_order,cancellation_policy,refund_policy,seats_remaining,image_url")
          .eq("slug", "single-session")
          .maybeSingle(),
      ]);

      setUserId(session.user.id);
      const { data: transferSettings } = await (supabase as any)
        .from("payment_transfer_settings").select("saudi_iban,stc_pay_number,egypt_account_number,instapay_address").limit(1).maybeSingle();
      setManualAvailable(Boolean(transferSettings && (transferSettings.saudi_iban || transferSettings.stc_pay_number || transferSettings.egypt_account_number || transferSettings.instapay_address)));
      setStudentName(profileRes.data?.full_name || session.user.email?.split("@")[0] || "");
      setStudentPhone(profileRes.data?.phone || "");
      setEducationLevel(profileRes.data?.education_level || "ثانوي");
      setPackageRow((pkgRes.data as PrivateLessonPackage | null) || (fallbackPkgRes.data as PrivateLessonPackage | null));
      setTeacher((teacherRes.data as PrivateLessonTeacher | null) || null);
      setLoading(false);
    };

    void load();
  }, [navigate, packageId, teacherId]);

  const priceSummary = useMemo(() => {
    const price = packageRow?.price || 0;
    return { price, total: price, subtotal: price };
  }, [packageRow?.price]);

  const handleConfirm = async () => {
    if (!packageRow) return;
    if (!subject.trim() || !studentName.trim() || !studentPhone.trim() || !date || !time) {
      toast.error("يرجى إكمال جميع الحقول المطلوبة");
      return;
    }

    const { data: sessionRes } = await supabase.auth.getSession();
    const session = sessionRes.session;
    if (!session) {
      toast.error("يرجى تسجيل الدخول أولاً");
      navigate({ to: "/login" });
      return;
    }

    setIsSaving(true);

    const { data: booking, error } = await supabase
      .from("private_lesson_bookings")
      .insert({
        user_id: session.user.id,
        package_id: packageRow.id,
        teacher_application_id: teacher?.id || null,
        instructor_user_id: null,
        student_name: studentName,
        student_email: session.user.email || null,
        student_phone: studentPhone,
        subject,
        education_level: educationLevel,
        lesson_date: date,
        lesson_time: time,
        sessions_count: packageRow.sessions_count,
        duration_minutes: packageRow.duration_minutes,
        seats_left_snapshot: packageRow.seats_remaining,
        subtotal: Number(priceSummary.subtotal.toFixed(2)),
        discount_amount: 0,
        tax_amount: 0,
        total_amount: Number(priceSummary.total.toFixed(2)),
        coupon_code: null,
        payment_status: "pending",
        booking_status: "pending",
      })
      .select("id")
      .single();

    if (error || !booking) {
      setIsSaving(false);
      toast.error("تعذّر تأكيد الحجز", { description: error?.message || "حاول مرة أخرى" });
      return;
    }

    // Booking stays pending payment until Fawaterk webhook or manual approval.
    setPendingBookingId(booking.id);
    await supabase.from("user_notifications").insert({
      user_id: session.user.id,
      title: "تم استلام طلب الحجز — بانتظار الدفع",
      message: `طلب حجزك في باقة ${packageRow.name} بانتظار إتمام الدفع (${priceSummary.total.toFixed(2)} ر.س).`,
      link: "/dashboard",
    });
    setIsSaving(false);
    if (paymentMethod === "manual") {
      setManualOpen(true);
      return;
    }
    await openCheckout({
      kind: "package_booking",
      bookingId: booking.id,
      customerEmail: session.user.email || undefined,
      successUrl: `${window.location.origin}/private-lessons/success?bookingId=${booking.id}`,
      cancelUrl: `${window.location.origin}/private-lessons/success?bookingId=${booking.id}`,
    });
    // If Fawaterk is not activated yet, openCheckout shows the error and the
    // booking remains saved as pending payment (never marked paid).
    toast.info("حجزك محفوظ بانتظار الدفع", { description: "لو تعذّر الدفع الإلكتروني الآن، جرّب التحويل اليدوي أو تواصل مع الإدارة." });
  };

  if (loading) {
    return <div className="py-20 text-center text-muted-foreground">جاري تجهيز بيانات الحجز...</div>;
  }

  if (!packageRow) {
    return <div className="py-20 text-center text-muted-foreground">لم يتم العثور على الباقة.</div>;
  }

  return (
    <div className="py-12 lg:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold text-foreground mb-2">مراجعة الحجز</h1>
        <p className="text-muted-foreground mb-6">تأكد من التفاصيل ثم اضغط تأكيد الحجز والدفع</p>

        <div className="rounded-3xl border border-border bg-card p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="اسم الطالب">
              <Input value={studentName} onChange={(e) => setStudentName(e.target.value)} />
            </Field>
            <Field label="الجوال">
              <Input value={studentPhone} onChange={(e) => setStudentPhone(e.target.value)} dir="ltr" />
            </Field>
            <Field label="المادة">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
            </Field>
            <Field label="المرحلة">
              <Input value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} />
            </Field>
            <Field label="التاريخ">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="الوقت">
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>

          <div className="rounded-2xl border border-border bg-muted/30 p-4">
            <p className="text-sm text-muted-foreground mb-2">نوع الباقة</p>
            <p className="text-xl font-bold text-foreground">{packageRow.name}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {packageRow.sessions_count} حصص • {packageRow.duration_minutes} دقيقة لكل حصة
            </p>
            {teacher && (
              <p className="text-sm text-muted-foreground mt-2">المعلم: {teacher.full_name}</p>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-sm font-bold">وسيلة الدفع</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <button type="button" onClick={() => setPaymentMethod("fawaterk")} className={`flex items-center gap-3 rounded-2xl border p-4 text-start transition ${paymentMethod === "fawaterk" ? "border-[#087BC0] bg-[#087BC0]/10 ring-1 ring-[#087BC0]/40" : "border-border hover:bg-muted/50"}`}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#13B9CE] to-[#102F78] text-white shadow-md"><CreditCard className="h-5 w-5" /></span>
                <span><span className="block font-bold">الدفع الإلكتروني</span><span className="text-xs text-muted-foreground">بطاقة / محفظة عبر فواتيرك</span></span>
              </button>
              <button type="button" disabled={!manualAvailable} onClick={() => setPaymentMethod("manual")} className={`flex items-center gap-3 rounded-2xl border p-4 text-start transition disabled:cursor-not-allowed disabled:opacity-50 ${paymentMethod === "manual" ? "border-[#F28A13] bg-[#F28A13]/10 ring-1 ring-[#F28A13]/40" : "border-border hover:bg-muted/50"}`}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F28A13] to-[#087BC0] text-white shadow-md"><Landmark className="h-5 w-5" /></span>
                <span><span className="block font-bold">تحويل يدوي</span><span className="text-xs text-muted-foreground">{manualAvailable ? "بنك / STC Pay / InstaPay مع رفع الإيصال" : "غير مهيأ حاليًا من الإدارة"}</span></span>
              </button>
            </div>
            <div className="rounded-xl border border-border bg-background p-3 text-sm">
              <p className="flex justify-between"><span>سعر الباقة</span><strong>{priceSummary.price.toFixed(2)} ر.س</strong></p>
              <p className="mt-2 pt-2 border-t border-border flex justify-between text-base font-bold"><span>الإجمالي المستحق</span><strong>{priceSummary.total.toFixed(2)} ر.س</strong></p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 text-[#087BC0]" /> لن يُؤكَّد الحجز إلا بعد نجاح الدفع أو اعتماد التحويل من الإدارة.</p>
            </div>
          </div>

          <Button onClick={handleConfirm} size="lg" className="w-full" disabled={isSaving || fawaterkLoading}>
            {isSaving || fawaterkLoading ? "جاري تجهيز الدفع..." : paymentMethod === "manual" ? "تأكيد الحجز والتحويل" : "تأكيد الحجز والدفع الإلكتروني"}
          </Button>
        </div>
      </div>
      <ManualPaymentDialog
        open={manualOpen}
        onClose={() => { setManualOpen(false); if (pendingBookingId) navigate({ to: "/private-lessons/success", search: { bookingId: pendingBookingId } }); }}
        userId={userId}
        kind="package"
        bookingId={pendingBookingId || undefined}
        itemTitle={packageRow.name}
        amount={priceSummary.total}
        currency="SAR"
        onSubmitted={() => { if (pendingBookingId) navigate({ to: "/private-lessons/success", search: { bookingId: pendingBookingId } }); }}
      />
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold text-foreground">{label}</Label>
      {children}
    </div>
  );
}
