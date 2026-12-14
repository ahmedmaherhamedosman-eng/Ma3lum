import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthChipIcon, AuthLayout, GoogleIcon, translateAuthError } from "@/components/AuthLayout";
import { Eye, EyeOff, Lock, LogIn, Mail } from "lucide-react";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect =
      typeof search.redirect === "string" && search.redirect.startsWith("/")
        ? search.redirect
        : undefined;
    return redirect ? { redirect } : {};
  },
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — معلوم" },
      { name: "description", content: "سجّل دخولك لمنصة معلوم التعليمية" },
    ],
  }),
  component: LoginPage,
});

async function isProfileComplete(userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("profiles")
    .select("full_name, age, phone, country")
    .eq("user_id", userId)
    .maybeSingle();
  return !!(data && data.full_name && data.age && data.phone && data.country);
}


async function syncTeacherApplication(user: { id:string; email?:string; user_metadata?:Record<string,unknown> }) {
  const meta=user.user_metadata||{}; const t=meta.teacher_application as Record<string,string>|undefined;
  if(!t||meta.user_type!=="teacher"||!user.email) return;
  const { data: existing }=await supabase.from("teacher_applications").select("id").eq("email",user.email).limit(1);
  if(existing?.length) return;
  await supabase.from("teacher_applications").insert({ full_name:String(meta.full_name||""), email:user.email, phone:String(meta.phone||""), country:t.country||String(meta.country||""), city:t.city||"", education_level:t.qualification||"", university:t.university||"", specialization:t.specialization||"", teaching_subject:t.subjects||"", grade_levels:(t.levels||"").split(",").map(x=>x.trim()).filter(Boolean), years_experience:Number(t.experience)||0, bio_short:t.bio||null, bio_full:t.bio||null, profile_image_url:t.photoUrl||null, resume_url:t.cvUrl||null, availability:t.availability||null, birth_date:t.birthDate||null, status:"pending", terms_accepted:true } as never);
}

function LoginPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const { redirect } = Route.useSearch();
  const redirectTo = redirect && redirect !== "/login" ? redirect : "/dashboard";
  // SPA navigation (no full reload); invalidate so auth-aware route data
  // refreshes for the signed-in session.
  const goToRedirect = useCallback(() => {
    void navigate({ to: redirectTo as "/dashboard", replace: true }).then(() =>
      router.invalidate(),
    );
  }, [navigate, redirectTo, router]);

  // Warm the dashboard chunk while the user types.
  useEffect(() => {
    void router.preloadRoute({ to: "/dashboard" }).catch(() => {});
  }, [router]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    const checkExistingSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;

      if (!mounted || !user) return;

      await syncTeacherApplication(user);
      if (!(await isProfileComplete(user.id))) {
        navigate({ to: "/complete-profile" });
        return;
      }

      goToRedirect();
    };

    void checkExistingSession();

    return () => {
      mounted = false;
    };
  }, [navigate, goToRedirect]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const identifier = email.trim();
    const loginEmail = identifier.includes("@")
      ? identifier
      : `${identifier.toLowerCase().replace(/[^a-z0-9._-]/g, "")}@students.ma3lum.app`;

    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: loginEmail, password });

    if (signInError) {
      setError(translateAuthError(signInError.message));
      setLoading(false);
      return;
    }

    if (data.user) await syncTeacherApplication(data.user);
    if (data.user && !(await isProfileComplete(data.user.id))) {
      navigate({ to: "/complete-profile" });
      return;
    }

    goToRedirect();
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setLoading(true);
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/login${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ""}`,
      },
    });

    if (oauthError) {
      setError(translateAuthError(oauthError.message));
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="مرحباً بعودتك" subtitle="سجّل دخولك لمتابعة دروسك وتقدمك التعليمي">
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl p-3.5 mb-5 text-center font-medium">
          {error}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-12 w-full gap-3 rounded-2xl px-4 font-bold shadow-sm"
        disabled={loading}
        onClick={handleGoogleSignIn}
      >
        <GoogleIcon />
        المتابعة باستخدام Google
      </Button>

      <div className="relative my-6" aria-hidden="true">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-card px-3 text-muted-foreground">أو عبر البريد الإلكتروني</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label className="text-sm font-bold text-foreground" htmlFor="email">البريد الإلكتروني أو اسم المستخدم</Label>
          <div className="relative">
            <AuthChipIcon icon={Mail} tone="blue" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            <Input
              id="email"
              type="text"
              autoComplete="username"
              placeholder="example@email.com أو username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
              className="h-12 rounded-2xl pl-4 pr-14 text-left text-base sm:text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-bold text-foreground" htmlFor="password">كلمة المرور</Label>
            <Link to="/forgot-password" className="text-xs text-primary font-semibold hover:underline">
              نسيت كلمة المرور؟
            </Link>
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
              className="absolute left-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#13B9CE]/40"
            >
              <AuthChipIcon icon={showPassword ? EyeOff : Eye} tone="cyan" />
            </button>
            <AuthChipIcon icon={Lock} tone="orange" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              dir="ltr"
              className="h-12 rounded-2xl pl-14 pr-14 text-left text-base sm:text-sm"
              minLength={6}
            />
          </div>
        </div>

        <Button type="submit" variant="hero" size="lg" className="h-12 w-full gap-2 rounded-2xl text-base font-extrabold shadow-lg shadow-[#087BC0]/20" disabled={loading}>
          <AuthChipIcon icon={LogIn} tone="orange" className="h-7 w-7 rounded-lg" iconClassName="h-4 w-4" />
          {loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
        </Button>
      </form>

      <p className="mt-7 border-t border-border/70 pt-5 text-center text-sm leading-6 text-muted-foreground">
        ليس لديك حساب بعد؟{" "}
        <Link to="/signup" className="text-primary font-bold hover:underline">
          أنشئ حساباً مجانياً
        </Link>
      </p>
    </AuthLayout>
  );
}
