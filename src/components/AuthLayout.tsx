import { Link } from "@tanstack/react-router";
import { Award, BookOpen, CheckCircle2, ShieldCheck, Users } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { ComponentType, ReactNode } from "react";

export function GoogleIcon() {
  return (
    <span aria-hidden="true" className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-gradient-to-br from-white via-slate-50 to-slate-200 shadow-lg ring-1 ring-slate-200">
      <span className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-full bg-gradient-to-b from-white/80 to-white/0" />
    <svg viewBox="0 0 24 24" className="relative h-5 w-5 shrink-0 drop-shadow-sm">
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
    </span>
  );
}

const authChipTones = {
  blue: "from-[#102F78] via-[#087BC0] to-[#13B9CE] shadow-[#087BC0]/35",
  cyan: "from-[#087BC0] via-[#13B9CE] to-[#67E8F9] shadow-[#13B9CE]/35",
  orange: "from-[#F28A13] via-[#FB923C] to-[#FBBF24] shadow-[#F28A13]/35",
  emerald: "from-[#047857] via-[#10B981] to-[#6EE7B7] shadow-emerald-500/35",
  violet: "from-[#6D28D9] via-[#8B5CF6] to-[#C4B5FD] shadow-violet-500/35",
  rose: "from-[#BE123C] via-[#F43F5E] to-[#FDA4AF] shadow-rose-500/35",
} as const;

export type AuthChipTone = keyof typeof authChipTones;

/** Glossy realistic 3D-chip icon, matching the header icon style. */
export function AuthChipIcon({
  icon: Icon,
  tone = "blue",
  className = "",
  iconClassName = "h-4 w-4",
}: {
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: AuthChipTone;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-gradient-to-br text-white shadow-lg ring-1 ring-white/50 ${authChipTones[tone]} ${className}`}
    >
      <span className="pointer-events-none absolute inset-x-1 top-0.5 h-1/2 rounded-full bg-gradient-to-b from-white/55 to-white/0" />
      <span className="pointer-events-none absolute inset-0 rounded-[10px] shadow-[inset_0_-3px_6px_rgba(0,0,0,0.22),inset_0_1px_2px_rgba(255,255,255,0.65)]" />
      <Icon className={`relative drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] ${iconClassName}`} strokeWidth={2.4} />
    </span>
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
    icon: BookOpen, tone: "blue" as const,
    title: "محتوى تعليمي متكامل",
    desc: "كورسات تحصيلي وSAAT مسجلة بشرح من الصفر.",
  },
  {
    icon: Award, tone: "orange" as const,
    title: "شهادة إتمام",
    desc: "احصل على شهادة إتمام موثقة بعد اجتياز كل كورس بنجاح.",
  },
  {
    icon: Users, tone: "cyan" as const,
    title: "متابعة وتفاعل مستمر",
    desc: "اختبارات تفاعلية ولوحة متابعة لتقدمك.",
  },
];

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div dir="rtl" className="min-h-[calc(100vh-4.5rem)] overflow-x-clip bg-[radial-gradient(circle_at_top_right,rgba(19,185,206,.18),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(242,138,19,.16),transparent_35%),linear-gradient(135deg,#eef6ff,#ffffff_55%,#fff7ed)] px-3 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Form Card */}
        <div className="relative min-w-0 overflow-hidden rounded-[2rem] border border-border/80 bg-card p-5 shadow-elegant sm:p-8 lg:col-span-7 lg:p-10"><div aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-[#102F78] via-[#13B9CE] to-[#F28A13]" />
          <div className="mb-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link to="/" className="inline-flex min-w-0 items-center rounded-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#13B9CE]/40">
                <BrandLogo size="md" subtitle="منصة تعليمية عربية" />
              </Link>
              <span className="hidden rounded-full border border-[#13B9CE]/30 bg-[#13B9CE]/10 px-3 py-1.5 text-xs font-extrabold text-[#102F78] sm:inline-flex">اكتشف • طوّر • تواصل</span>
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">{title}</h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground">{subtitle}</p>
              <div className="h-1.5 w-28 rounded-full bg-gradient-to-l from-[#102F78] via-[#13B9CE] to-[#F28A13]" />
            </div>
          </div>
          {children}
        </div>

        {/* Brand Showcase Panel */}
        <aside className="gradient-hero sticky top-24 hidden min-w-0 overflow-hidden rounded-[2rem] p-7 text-white shadow-elegant lg:col-span-5 lg:flex lg:flex-col lg:gap-6">
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 30%, white 1.5px, transparent 1.5px), radial-gradient(circle at 80% 70%, white 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />
          <div className="absolute -top-20 -end-20 w-56 h-56 rounded-full bg-white/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -start-20 w-56 h-56 rounded-full bg-warm/25 blur-3xl pointer-events-none" />

          <div className="relative space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
              <AuthChipIcon icon={ShieldCheck} tone="orange" className="h-6 w-6 rounded-lg" iconClassName="h-3.5 w-3.5" />
              منصة تعليمية عربية موثوقة
            </span>

            <div>
              <h2 className="text-2xl font-extrabold leading-snug">
                رحلتك نحو التفوق الدراسي تبدأ بخطوة واحدة
              </h2>
              <p className="mt-2 text-sm text-white/80 leading-relaxed">
                استعد للتحصيلي وSAAT مع 8 كورسات و851 درسًا بالعربي والإنجليزي.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {highlights.map(({ icon: Icon, tone, title: hTitle, desc }) => (
                <div
                  key={hTitle}
                  className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                >
<AuthChipIcon icon={Icon} tone={tone} className="h-10 w-10 rounded-xl" iconClassName="h-5 w-5" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold leading-6">{hTitle}</h3>
                    <p className="text-xs text-white/75 mt-0.5 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative flex items-center gap-2 border-t border-white/15 pt-5 text-xs leading-5 text-white/85">
            <AuthChipIcon icon={CheckCircle2} tone="emerald" className="h-7 w-7 rounded-lg" iconClassName="h-4 w-4" />
            <span>وصول فوري للكورسات والتحديثات من أي جهاز</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
