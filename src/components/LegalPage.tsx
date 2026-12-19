import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

export const CONTACT_EMAIL = "ahmedmaherhamedosman@gmail.com";
export const CONTACT_WHATSAPP_DISPLAY = "+20 106 099 0370";
export const CONTACT_WHATSAPP_URL = "https://wa.me/201060990370";

export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div dir="rtl" className="bg-background">
      <div className="bg-[linear-gradient(135deg,#102F78_0%,#087BC0_62%,#13B9CE_100%)] text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-14">
          <p className="text-sm font-bold text-white/80 mb-3">منصة معلوم التعليمية — اكتشف • طوّر • تواصل</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold mb-3">{title}</h1>
          <p className="text-white/85 leading-8 max-w-2xl">{intro}</p>
          <p className="text-xs text-white/70 mt-4">آخر تحديث: 19 ديسمبر 2026</p>
        </div>
      </div>
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="space-y-8 text-foreground [&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-bold [&_h2]:mb-3 [&_h2]:text-[#102F78] dark:[&_h2]:text-foreground [&_p]:text-muted-foreground [&_p]:leading-8 [&_li]:text-muted-foreground [&_li]:leading-8 [&_a]:text-[#087BC0] [&_a]:hover:underline">
          {children}
        </div>
        <nav aria-label="صفحات معلوم" className="mt-12 flex flex-wrap gap-3 border-t border-border pt-6 text-sm font-bold">
          <Link to="/terms" className="rounded-full border border-border px-4 py-2 hover:border-[#F28A13]">الشروط والأحكام</Link>
          <Link to="/privacy" className="rounded-full border border-border px-4 py-2 hover:border-[#F28A13]">سياسة الخصوصية</Link>
          <Link to="/refund" className="rounded-full border border-border px-4 py-2 hover:border-[#F28A13]">سياسة الاسترجاع</Link>
          <Link to="/contact" className="rounded-full border border-border px-4 py-2 hover:border-[#F28A13]">تواصل معنا</Link>
        </nav>
      </div>
    </div>
  );
}

export function ContactDetails() {
  return (
    <ul className="list-disc list-inside space-y-2">
      <li>
        البريد الإلكتروني:{" "}
        <a href={`mailto:${CONTACT_EMAIL}`} dir="ltr">{CONTACT_EMAIL}</a>
      </li>
      <li>
        واتساب:{" "}
        <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noreferrer" dir="ltr">{CONTACT_WHATSAPP_DISPLAY}</a>
      </li>
      <li>منصة معلوم التعليمية — خدمة تعليمية إلكترونية تعمل عن بُعد لطلاب الوطن العربي.</li>
    </ul>
  );
}
