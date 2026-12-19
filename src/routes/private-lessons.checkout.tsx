import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { PrivateLessonPackage } from "@/lib/private-lessons";
import SessionDateTimePicker, { formatArabicDate, formatArabicTime } from "@/components/private-lessons/SessionDateTimePicker";

const WHATSAPP_NUMBER = "201060990370";
export const Route = createFileRoute("/private-lessons/checkout")({
  head: () => ({ meta: [{ title: "تأكيد الحصة عبر واتساب — معلوم" }] }),
  component: PrivateLessonsCheckout,
});

function PrivateLessonsCheckout() {
  const [loading, setLoading] = useState(true);
  const [pkg, setPkg] = useState<PrivateLessonPackage | null>(null);
  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
  const packageId = params.get("packageId") || "";

  useEffect(() => {
    setSubject(params.get("subject") || "");
    setDate(params.get("date") || "");
    setTime(params.get("time") || "");
    (async () => {
      const [{ data: sessionRes }, pkgRes] = await Promise.all([
        supabase.auth.getSession(),
        packageId
          ? supabase.from("private_lesson_packages")
              .select("id,name,slug,short_description,sessions_count,duration_minutes,feature_list")
              .eq("id", packageId).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      setPkg((pkgRes.data as PrivateLessonPackage | null) || null);
      const session = sessionRes.session;
      if (session) {
        const { data: profile } = await supabase.from("profiles").select("full_name,phone").eq("user_id", session.user.id).maybeSingle();
        setStudentName(profile?.full_name || "");
        setStudentPhone(profile?.phone || "");
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  if (loading) return <div className="py-20 text-center text-muted-foreground">جاري تجهيز الحجز...</div>;
  if (!pkg) return <div className="py-20 text-center text-muted-foreground">لم يتم العثور على الباقة.</div>;

  const ready = Boolean(date && time);
  const message = [
    "السلام عليكم، أريد تأكيد حجز حصة في منصة معلوم.",
    `الباقة: ${pkg.name}`,
    subject.trim() ? `المادة: ${subject.trim()}` : "",
    studentName.trim() ? `اسم الطالب: ${studentName.trim()}` : "",
    studentPhone.trim() ? `رقم الجوال: ${studentPhone.trim()}` : "",
    `التاريخ: ${formatArabicDate(date)} (${date})`,
    `الوقت: ${formatArabicTime(time)}`,
    "برجاء تأكيد الموعد. شكرًا لكم.",
  ].filter(Boolean).join("\n");
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

  return (
    <div className="py-12 lg:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold mb-2">اختر موعد الحصة</h1>
        <p className="text-muted-foreground mb-6">اختر التاريخ والوقت المناسبين، ثم أكّد الحصة عبر واتساب.</p>
        <div className="rounded-3xl border border-border bg-card p-6 space-y-6">
          <div className="rounded-2xl border border-border bg-muted/30 p-4">
            <p className="text-sm text-muted-foreground mb-1">الباقة المختارة</p>
            <p className="text-xl font-bold">{pkg.name}</p>
            <p className="text-sm text-muted-foreground mt-1">{pkg.sessions_count} {pkg.sessions_count===1?"حصة":"حصص"} • {pkg.duration_minutes} دقيقة لكل حصة</p>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="اسم الطالب (اختياري)"><Input value={studentName} onChange={e=>setStudentName(e.target.value)} /></Field>
            <Field label="رقم الجوال (اختياري)"><Input value={studentPhone} onChange={e=>setStudentPhone(e.target.value)} dir="ltr" /></Field>
            <Field label="المادة (اختياري)"><Input value={subject} onChange={e=>setSubject(e.target.value)} /></Field>
          </div>
          <SessionDateTimePicker date={date} time={time} onDate={setDate} onTime={setTime} />
          <a href={ready ? whatsappHref : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!ready}
            onClick={e=>{ if(!ready) e.preventDefault(); }}
            className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-base font-extrabold text-white shadow-md transition ${ready?"bg-[#25D366] hover:brightness-95":"cursor-not-allowed bg-slate-400 opacity-70"}`}>
            <MessageCircle className="h-5 w-5" />
            {ready ? "تأكيد الحصة عبر واتساب" : "اختر التاريخ والوقت أولًا"}
          </a>
          <p className="text-center text-xs text-muted-foreground">سيتم فتح واتساب برسالة جاهزة فيها الباقة والتاريخ والوقت.</p>
        </div>
      </div>
    </div>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="space-y-2"><Label className="text-sm font-semibold">{label}</Label>{children}</div>;
}
