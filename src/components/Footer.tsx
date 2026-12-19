import { Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft, Globe, Mail, MessageCircle } from "lucide-react";
import { CONTACT_EMAIL, CONTACT_WHATSAPP_DISPLAY, CONTACT_WHATSAPP_URL } from "@/components/LegalPage";
import { BrandLogo } from "@/components/BrandLogo";
import { useSocialLinks } from "@/lib/social-links";
import { useTranslation } from "@/lib/i18n";

const quickLinks = [
  { to: "/", labelKey: "nav.home" },
  { to: "/courses", labelKey: "nav.courses" },
  { to: "/private-lessons", labelKey: "nav.privateLessons" },
  { to: "/blog", labelKey: "nav.blog" },
  { to: "/teach-with-us", labelKey: "nav.teachWithUs" },
] as const;

const exploreLinks = [
  { to: "/categories", labelKey: "footer.categories" },
  { to: "/books", labelKey: "footer.ebooks" },
  { to: "/quizzes", labelKey: "footer.interactiveQuizzes" },
  { to: "/about", labelKey: "footer.about" },
] as const;

const legalLinks = [
  { to: "/terms", labelKey: "footer.terms" },
  { to: "/privacy", labelKey: "footer.privacy" },
  { to: "/refund", labelKey: "footer.refund" },
  { to: "/contact", labelKey: "nav.contact" },
] as const;

export function Footer() {
  const socialLinks = useSocialLinks();
  const { t } = useTranslation();

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[linear-gradient(160deg,#081F6E_0%,#0F37B8_55%,#1A56DB_100%)] text-white">
      <div className="absolute inset-0 opacity-10 bg-dots pointer-events-none" />
      <div className="absolute -top-32 -end-24 h-80 w-80 rounded-full bg-white/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -start-24 h-72 w-72 rounded-full bg-sky-300/10 blur-3xl pointer-events-none" />

      <div className="relative mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8 pt-14 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Column 1: Brand & Social */}
          <div className="lg:col-span-4 space-y-5">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo
                size="md"
                variant="onDark"
                subtitle={t("brand.footerSubtitle")}
              />
            </Link>

            <p className="text-white/80 text-sm leading-7 max-w-sm">
              {t("footer.description")}
            </p>

            <div className="pt-1">
              <p className="text-xs font-semibold text-white/70 mb-3">{t("footer.followUs")}</p>
              <div className="flex items-center gap-2.5" aria-label="صفحاتنا على مواقع التواصل الاجتماعي">
                {socialLinks.map(({ label, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={label}
                    title={label}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 backdrop-blur-sm transition-all hover:scale-110 hover:border-white/40 hover:bg-white/20"
                  >
                    <Icon className="h-5 w-5" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-2">
            <div className="mb-4">
              <h4 className="text-sm font-bold text-white">{t("footer.quickLinks")}</h4>
              <span className="mt-1.5 block h-0.5 w-7 rounded-full bg-amber-400" />
            </div>
            <ul className="space-y-2.5 text-sm text-white/75">
              {quickLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-1.5 transition-colors hover:text-white"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 opacity-0 -ms-2 transition-all group-hover:opacity-100 group-hover:ms-0 text-amber-300" />
                    <span>{t(item.labelKey)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Explore */}
          <div className="lg:col-span-3">
            <div className="mb-4">
              <h4 className="text-sm font-bold text-white">{t("footer.explore")}</h4>
              <span className="mt-1.5 block h-0.5 w-7 rounded-full bg-amber-400" />
            </div>
            <ul className="space-y-2.5 text-sm text-white/75">
              {exploreLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-1.5 transition-colors hover:text-white"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 opacity-0 -ms-2 transition-all group-hover:opacity-100 group-hover:ms-0 text-amber-300" />
                    <span>{t(item.labelKey)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Contact Card */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur-sm space-y-4">
              <div>
                <h4 className="text-sm font-bold text-white">{t("footer.contactUs")}</h4>
                <span className="mt-1.5 block h-0.5 w-7 rounded-full bg-amber-400" />
              </div>

              <ul className="space-y-3 text-sm text-white/85">
                <li>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="inline-flex items-center gap-2.5 transition-colors hover:text-white"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/15">
                      <Mail className="h-4 w-4" />
                    </span>
                    <span dir="ltr" className="truncate">{CONTACT_EMAIL}</span>
                  </a>
                </li>
                <li>
                  <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 transition-colors hover:text-white">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/15">
                      <MessageCircle className="h-4 w-4" />
                    </span>
                    <span dir="ltr">{CONTACT_WHATSAPP_DISPLAY}</span>
                  </a>
                </li>
                <li className="inline-flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 border border-white/15">
                    <Globe className="h-4 w-4" />
                  </span>
                  <span>الوطن العربي</span>
                </li>
              </ul>

              <Link
                to="/contact"
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#0F37B8] shadow-sm transition-all hover:bg-white/95 hover:shadow-md"
              >
                <span>أرسل لنا رسالة</span>
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Copyright Strip */}
      <div className="relative border-t border-white/10 bg-black/15">
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-white/75">
          <p>© {new Date().getFullYear()} منصة معلوم التعليمية — جميع الحقوق محفوظة</p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {legalLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="transition-colors hover:text-white"
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
