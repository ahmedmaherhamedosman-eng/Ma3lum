import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { useEffect } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CartProvider } from "@/hooks/useCart";
import { SelectedPackageProvider } from '@/context/SelectedPackageContext'
import { I18nProvider } from "@/lib/i18n";
import { Toaster } from "@/components/ui/sonner";
import { SITE_URL } from "@/lib/site-url";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { SessionRemindersWatcher } from "@/components/SessionRemindersWatcher";
import { MobileBottomNav } from "@/components/MobileBottomNav";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">٤٠٤</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          الصفحة غير موجودة
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          الصفحة اللي بتدور عليها مش موجودة أو تم نقلها.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}

function RootErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const handleHardReload = async () => {
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      /* ignore */
    }
    reset();
    window.location.reload();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4" dir="rtl">
      <div className="max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm space-y-4">
        <div className="text-3xl">⚠️</div>
        <h2 className="text-lg font-bold text-foreground">حدث خطأ غير متوقع</h2>
        <p className="text-xs text-muted-foreground break-words" dir="ltr">
          {error?.message || "Unexpected error"}
        </p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => void handleHardReload()}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 cursor-pointer"
          >
            تحديث الصفحة
          </button>
          <a
            href="/"
            className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            الرئيسية
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "معلوم — منصة تعليمية عربية متكاملة" },
      { name: "description", content: "منصة معلوم التعليمية للطلاب العرب. كورسات في العلوم والرياضيات واللغات والبرمجة." },
      { name: "keywords", content: "معلوم, منصة معلوم, معلوم التعليمية, منصة معلوم التعليمية, منصة تعليمية, منصة تعليمية عربية, منصة تعليمية أونلاين, منصة تعليم إلكتروني, التعليم عن بعد, التعليم الإلكتروني, تعليم أونلاين, تعلم أونلاين, التعلم الذاتي, كورسات أونلاين, دورات تدريبية أونلاين, دورات تعليمية عربية, كورسات عربية, دروس أونلاين, دروس تعليمية, دروس للطلاب, شرح مبسط, تعليم الطلاب, تعليم الأطفال, تعليم المراهقين, تعليم لكل المراحل, مدرسين أونلاين, مدرسين عرب, معلمين أونلاين, أفضل المعلمين, مدرس خصوصي أونلاين, حجز مدرس خصوصي, دروس خصوصية أونلاين, حصص خصوصية, حصص مباشرة أونلاين, فصول افتراضية, محاضرات مباشرة, مراجعة دراسية, مساعدة دراسية, مذاكرة أونلاين, تحفيظ القرآن أونلاين, تعليم القرآن والتجويد, رياضيات, علوم, فيزياء, كيمياء, أحياء, لغة عربية, لغة إنجليزية, لغات, برمجة, تصميم, مهارات رقمية, اختبارات تفاعلية, امتحانات أونلاين, تقييم مستوى, كتب إلكترونية تعليمية, شهادات إتمام, شهادات تعليمية, كورسات مجانية, كورسات مدفوعة, Ma3lum, Ma3lum educational platform, Arabic educational platform, online learning platform, e-learning platform, online education, distance learning, online courses, Arabic courses, online lessons, lessons for students, online teachers, Arabic teachers, private tutor online, online private lessons, live online classes, virtual classroom, Quran memorization online, Quran and Tajweed lessons, math courses, science courses, physics, chemistry, biology, Arabic language, English language, programming courses, digital skills, interactive quizzes, online exams, e-learning certificates, free online courses" },
      { name: "google-site-verification", content: "haC_-73Xv8d5r3WuOTpxe7rNk1CjwYueOVGJUxChut8" },
      { name: "robots", content: "index, follow" },
      { name: "author", content: "معلوم" },
      { name: "theme-color", content: "#4f46e5" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      { name: "apple-mobile-web-app-title", content: "معلوم" },
      { name: "format-detection", content: "telephone=no" },
      { property: "og:title", content: "معلوم — منصة تعليمية عربية متكاملة" },
      { property: "og:description", content: "منصة معلوم التعليمية للطلاب العرب. كورسات في العلوم والرياضيات واللغات والبرمجة." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "معلوم" },
      { property: "og:locale", content: "ar_AR" },
      { property: "og:url", content: SITE_URL },
      { property: "og:image", content: `${SITE_URL}/logo.png` },
      { name: "twitter:title", content: "معلوم — منصة تعليمية عربية متكاملة" },
      { name: "twitter:description", content: "منصة معلوم التعليمية للطلاب العرب. كورسات في العلوم والرياضيات واللغات والبرمجة." },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:image", content: "https://ma3lum.vercel.app/logo.png" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", sizes: "192x192", href: "https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w192" },
      { rel: "apple-touch-icon", href: "https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w192" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://qwdifepbaxylvvymbfls.supabase.co", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://drive.google.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: RootErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        name: "معلوم",
        alternateName: "Ma3lum",
        url: SITE_URL,
        logo: `${SITE_URL}/logo.png`,
        description: "منصة معلوم التعليمية للطلاب العرب. كورسات في العلوم والرياضيات واللغات والبرمجة.",
      },
      {
        "@type": "WebSite",
        name: "معلوم",
        url: SITE_URL,
        inLanguage: "ar",
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/courses?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in unsupported environments
      });
    }
  }, []);

  return (
    <I18nProvider>
      <CartProvider>
        <SelectedPackageProvider>
        <div className="min-h-dvh flex flex-col overflow-x-clip pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
          <Header />
          <main className="flex-1 min-w-0">
            <Outlet />
          </main>
          <Footer />
        </div>
        <MobileBottomNav />
        <WhatsAppButton />
        <SessionRemindersWatcher />
        <Toaster position="top-center" richColors />
        </SelectedPackageProvider>
      </CartProvider>
    </I18nProvider>
  );
}
