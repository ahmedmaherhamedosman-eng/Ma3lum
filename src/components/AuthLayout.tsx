import { Link } from "@tanstack/react-router";
import { Award, BookOpen, CheckCircle2, ShieldCheck, Users } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { ReactNode } from "react";

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 shrink-0">
      <path
        fill="#4285F4"
        d="M21.35 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h5.23a4.47 4.47 0 0 1-1.94 2.93v2.79h3.14c1.84-1.7 2.92-4.2 2.92-7.75Z"
      />
      <path
        fill="#34A853"
        d="M12 21.76c2.62 0 4.81-.87 6.42-2.36l-3.14-2.79c-.87.58-1.98.92-3.28.92-2.52 0-4.66-1.7-5.42-3.99H3.34v2.88A9.7 9.7 0 0 0 12 21.76Z"
      />
      <path
        fill="#FBBC05"
        d="M6.58 13.54A5.8 5.8 0 0 1 6.28 12c0-.53.1-1.04.3-1.54V7.58H3.34A9.7 9.7 0 0 0 2.3 12c0 1.57.38 3.06 1.04 4.42l3.24-2.88Z"
      />
      <path
        fill="#EA4335"
        d="M12 6.47c1.42 0 2.69.49 3.69 1.44l2.77-2.77C16.8 3.58 14.62 2.24 12 2.24a9.7 9.7 0 0 0-8.66 5.34l3.24 2.88C7.34 8.17 9.48 6.47 12 6.47Z"
      />
    </svg>
  );
}

export function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة";
  }
  if (lower.includes("email not confirmed")) {
    return "يرجى تأكيد بريدك الإلكتروني أولاً من الرابط المرسل إليك";
  }
  if (lower.includes("user already registered") || lower.includes("already exists")) {
    return "هذا البريد الإلكتروني مسجل بالفعل، يمكنك تسجيل الدخول مباشرة";
  }
  if (lower.includes("password should be at least")) {
    return "كلمة المرور يجب أن تكون 6 أحرف على الأقل";
  }
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى";
  }
  return message;
}

const highlights = [
  {
    icon: BookOpen,
    title: "محتوى تعليمي متكامل",
    desc: "كورسات مسجلة وحصص مباشرة مع نخبة من المعلمين العرب.",
  },
  {
    icon: Award,
    title: "شهادات معتمدة",
    desc: "احصل على شهادة إتمام موثقة بعد اجتياز كل كورس بنجاح.",
  },
  {
    icon: Users,
    title: "متابعة وتفاعل مستمر",
    desc: "اختبارات تفاعلية ولوحة متابعة دقيقة لتقدمك الدراسي.",
  },
];

export function AuthLayout({
  title,
  subtitle,
  activeMode,
  wide = false,
  children,
}: {
  title: string;
  subtitle: string;
  activeMode?: "login" | "signup";
  /** Wider form column, e.g. signup with the teacher application section. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-[calc(100vh-4.5rem)] bg-[#F5F7FB] dark:bg-background py-8 sm:py-12 px-4 flex items-center">
      <div className={`mx-auto w-full grid lg:grid-cols-12 gap-6 items-stretch ${wide ? "max-w-6xl" : "max-w-5xl"}`}>
        {/* Form Card */}
        <div className={`${wide ? "lg:col-span-8" : "lg:col-span-7"} bg-white dark:bg-card rounded-3xl border border-slate-200/80 dark:border-border p-5 sm:p-10 shadow-xl shadow-slate-200/50 dark:shadow-none`}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo size="md" subtitle="منصة تعليمية عربية" />
            </Link>

            {activeMode && (
              <div className="inline-flex rounded-xl bg-[#F5F7FB] dark:bg-muted p-1 border border-slate-200/80 dark:border-border">
                <Link
                  to="/login"
                  search={{ redirect: undefined }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    activeMode === "login"
                      ? "bg-[#17275B] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#17275B] dark:text-muted-foreground"
                  }`}
                >
                  تسجيل الدخول
                </Link>
                <Link
                  to="/signup"
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                    activeMode === "signup"
                      ? "bg-[#17275B] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#17275B] dark:text-muted-foreground"
                  }`}
                >
                  حساب مجاني
                </Link>
              </div>
            )}
          </div>

          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17275B] dark:text-foreground">
              {title}
            </h1>
            <p className="text-sm text-slate-500 dark:text-muted-foreground mt-1.5">{subtitle}</p>
          </div>

          {children}
        </div>

        {/* Brand Showcase Panel */}
        <aside className={`hidden lg:flex ${wide ? "lg:col-span-4" : "lg:col-span-5"} relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#17275B] via-[#1E3A8A] to-[#2455B8] p-8 text-white flex-col justify-between shadow-xl`}>
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 30%, white 1.5px, transparent 1.5px), radial-gradient(circle at 80% 70%, white 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          <div className="absolute -top-20 -end-20 w-60 h-60 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.16)_0%,transparent_70%)] pointer-events-none" />
          <div className="absolute -bottom-20 -start-20 w-60 h-60 rounded-full bg-[radial-gradient(circle,rgba(242,139,25,0.28)_0%,transparent_70%)] pointer-events-none" />

          <div className="relative space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-3.5 py-1.5 text-xs font-bold">
              <ShieldCheck className="h-4 w-4 text-[#F28B19] shrink-0" />
              <span>منصة تعليمية عربية موثوقة</span>
            </span>

            <div>
              <h2 className="text-2xl font-extrabold leading-snug text-white">
                رحلتك نحو التفوق الدراسي تبدأ بخطوة واحدة
              </h2>
              <p className="mt-2.5 text-sm text-white/80 leading-relaxed">
                انضم لآلاف الطلاب والمعلمين في تجربة تعلم ذكية وممتعة تناسب كل المراحل.
              </p>
            </div>

            <div className="space-y-3.5 pt-2">
              {highlights.map(({ icon: Icon, title: hTitle, desc }) => (
                <div
                  key={hTitle}
                  className="flex items-start gap-3.5 rounded-2xl bg-white/10 border border-white/15 p-4 transition-colors hover:bg-white/15"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F28B19]/20 border border-[#F28B19]/30">
                    <Icon className="h-5 w-5 text-[#F28B19]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white">{hTitle}</h3>
                    <p className="text-xs text-white/75 mt-1 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative pt-6 border-t border-white/15 flex items-center gap-2.5 text-xs font-medium text-white/85">
            <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            <span>وصول فوري للكورسات والتحديثات من أي جهاز</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
