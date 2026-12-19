import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  CONTACT_EMAIL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_URL,
} from "@/components/LegalPage";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "تواصل معنا — معلوم" },
      { name: "description", content: "تواصل مع فريق منصة معلوم التعليمية عبر البريد الإلكتروني أو واتساب لأي استفسار عن الكورسات أو الدفع أو الاسترجاع." },
      { property: "og:title", content: "تواصل معنا — معلوم" },
      { property: "og:description", content: "تواصل مع فريق منصة معلوم التعليمية." },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("استفسار عام");
  const [message, setMessage] = useState("");

  const sendViaWhatsApp = (event: React.FormEvent) => {
    event.preventDefault();
    const text = [
      "مرحبًا منصة معلوم،",
      `الاسم: ${name}`,
      email ? `البريد الإلكتروني: ${email}` : "",
      `الموضوع: ${subject}`,
      "",
      message,
    ].filter(Boolean).join("\n");
    window.open(`${CONTACT_WHATSAPP_URL}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div dir="rtl" className="bg-background">
      <div className="bg-[linear-gradient(135deg,#102F78_0%,#087BC0_62%,#13B9CE_100%)] text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-14 text-center">
          <p className="text-sm font-bold text-white/80 mb-3">منصة معلوم التعليمية — اكتشف • طوّر • تواصل</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold mb-3">تواصل معنا</h1>
          <p className="text-white/85 leading-8">عندك سؤال عن كورس أو باقة أو الدفع أو الاسترجاع؟ ابعتلنا وهنرد عليك في أقرب وقت.</p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 grid lg:grid-cols-2 gap-8 items-start">
        <div className="bg-card rounded-2xl border border-border p-6 sm:p-8">
          <h2 className="text-xl font-bold text-card-foreground mb-2">أرسل لنا رسالة</h2>
          <p className="text-sm text-muted-foreground mb-6">هيفتح النموذج رسالتك جاهزة في واتساب لإرسالها مباشرة لفريق معلوم.</p>
          <form className="space-y-5" onSubmit={sendViaWhatsApp}>
            <div>
              <label htmlFor="contact-name" className="block text-sm font-medium text-foreground mb-2">الاسم الكامل</label>
              <input id="contact-name" required value={name} onChange={(e) => setName(e.target.value)} type="text" className="w-full h-11 rounded-lg border border-input bg-background px-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring" placeholder="أدخل اسمك" />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-sm font-medium text-foreground mb-2">البريد الإلكتروني</label>
              <input id="contact-email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="w-full h-11 rounded-lg border border-input bg-background px-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring" placeholder="example@email.com" dir="ltr" />
            </div>
            <div>
              <label htmlFor="contact-subject" className="block text-sm font-medium text-foreground mb-2">الموضوع</label>
              <select id="contact-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-11 rounded-lg border border-input bg-background px-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                <option>استفسار عام</option>
                <option>استفسار عن كورس أو باقة</option>
                <option>الدفع أو تفعيل الاشتراك</option>
                <option>طلب استرجاع</option>
                <option>مشكلة تقنية</option>
                <option>التسجيل كمعلم</option>
                <option>شراكة أو تعاون</option>
              </select>
            </div>
            <div>
              <label htmlFor="contact-message" className="block text-sm font-medium text-foreground mb-2">الرسالة</label>
              <textarea id="contact-message" required value={message} onChange={(e) => setMessage(e.target.value)} rows={5} className="w-full rounded-lg border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none" placeholder="اكتب رسالتك هنا..." />
            </div>
            <Button variant="hero" size="lg" className="w-full" type="submit">إرسال عبر واتساب</Button>
          </form>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl bg-[linear-gradient(135deg,#102F78_0%,#087BC0_100%)] p-6 sm:p-8 text-white">
            <h2 className="text-xl font-bold mb-5">بيانات التواصل</h2>
            <div className="space-y-5 text-sm leading-7">
              <div>
                <p className="font-bold">البريد الإلكتروني</p>
                <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr" className="text-white/85 hover:text-white hover:underline break-all">{CONTACT_EMAIL}</a>
              </div>
              <div>
                <p className="font-bold">واتساب</p>
                <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noreferrer" dir="ltr" className="text-white/85 hover:text-white hover:underline">{CONTACT_WHATSAPP_DISPLAY}</a>
              </div>
              <div>
                <p className="font-bold">المنصة</p>
                <p className="text-white/85">منصة معلوم التعليمية — خدمة تعليمية إلكترونية تعمل عن بُعد لطلاب الوطن العربي.</p>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-border p-6 sm:p-8">
            <h2 className="text-lg font-bold text-card-foreground mb-4">روابط مهمة</h2>
            <ul className="space-y-3 text-sm font-bold text-[#087BC0]">
              <li><Link to="/terms" className="hover:underline">الشروط والأحكام</Link></li>
              <li><Link to="/privacy" className="hover:underline">سياسة الخصوصية</Link></li>
              <li><Link to="/refund" className="hover:underline">سياسة الاسترجاع</Link></li>
              <li><Link to="/courses" className="hover:underline">تصفح الكورسات</Link></li>
            </ul>
            <div className="mt-6 space-y-4 border-t border-border pt-5">
              <div>
                <p className="font-medium text-foreground text-sm">بأي عملة أسعار الكورسات؟</p>
                <p className="text-muted-foreground text-sm mt-1 leading-7">الأسعار المعروضة على المنصة بالريال السعودي، وتظهر وسائل الدفع المتاحة في صفحة إتمام الشراء.</p>
              </div>
              <div>
                <p className="font-medium text-foreground text-sm">إزاي أطلب استرجاع؟</p>
                <p className="text-muted-foreground text-sm mt-1 leading-7">راجع <Link to="/refund" className="text-[#087BC0] hover:underline">سياسة الاسترجاع</Link> ثم ابعتلنا اسم الكورس وتاريخ الشراء.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
