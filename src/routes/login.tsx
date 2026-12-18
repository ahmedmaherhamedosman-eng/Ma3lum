import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout, GoogleIcon, translateAuthError } from "@/components/AuthLayout";
import { hasTeacherApplicationDraft } from "@/lib/teacher-application-draft";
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
  // Admin/instructor accounts are never trapped in complete-profile.
  const { data: roleRow } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .in("role", ["admin", "instructor"])
    .limit(1);
  if (roleRow && roleRow.length > 0) return true;
  const { data } = await supabase
    .from("profiles")
    .select("full_name, age, phone, country")
    .eq("user_id", userId)
    .maybeSingle();
  return !!(data && data.full_name && data.age && data.phone && data.country);
}

function LoginPage() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const redirectTo = redirect && redirect !== "/login" ? redirect : "/dashboard";
  const goToRedirect = useCallback(() => {
    window.location.replace(redirectTo);
  }, [redirectTo]);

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

      // A teacher application drafted at signup is submitted from
      // /complete-profile, so route there even if the profile is complete.
      if (!(await isProfileComplete(user.id)) || hasTeacherApplicationDraft(user.email)) {
        navigate({ to: "/complete-profile" });
        return;
      }

      goToRedirect();
    };

    void checkExistingSession();

    // Google OAuth returns to /login with a code; the session may land
    // after the first getSession() check, so listen for it too.
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted && session?.user) void checkExistingSession();
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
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

    if (
      data.user &&
      (!(await isProfileComplete(data.user.id)) || hasTeacherApplicationDraft(data.user.email))
    ) {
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
    <AuthLayout
      title="مرحباً بعودتك"
      subtitle="سجّل دخولك لمتابعة دروسك وتقدمك التعليمي"
      activeMode="login"
    >
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl p-3.5 mb-5 text-center font-medium">
          {error}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full gap-3 rounded-xl h-11 font-semibold border-slate-200 hover:bg-[#F5F7FB] hover:border-[#2455B8]/40"
        disabled={loading}
        onClick={handleGoogleSignIn}
      >
        <GoogleIcon />
        <span>المتابعة باستخدام Google</span>
      </Button>

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200 dark:border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white dark:bg-card px-3 text-slate-500 dark:text-muted-foreground font-medium">
            أو عبر البريد الإلكتروني
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-[#17275B] dark:text-foreground font-semibold">
            البريد الإلكتروني أو اسم المستخدم
          </Label>
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-input bg-[#F5F7FB]/70 dark:bg-background transition-all focus-within:border-[#2455B8] focus-within:bg-white dark:focus-within:bg-background focus-within:ring-2 focus-within:ring-[#2455B8]/15">
            <span className="flex h-11 items-center justify-center ps-3.5 pe-2 text-slate-400 shrink-0">
              <Mail className="h-4 w-4" />
            </span>
            <Input
              id="email"
              type="text"
              autoComplete="username"
              placeholder="example@email.com أو username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
              className="h-11 flex-1 min-w-0 border-0 bg-transparent px-2 text-left shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-[#17275B] dark:text-foreground font-semibold">
              كلمة المرور
            </Label>
            <Link to="/forgot-password" className="text-xs text-[#2455B8] font-bold hover:underline">
              نسيت كلمة المرور؟
            </Link>
          </div>
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-input bg-[#F5F7FB]/70 dark:bg-background transition-all focus-within:border-[#2455B8] focus-within:bg-white dark:focus-within:bg-background focus-within:ring-2 focus-within:ring-[#2455B8]/15">
            <span className="flex h-11 items-center justify-center ps-3.5 pe-2 text-slate-400 shrink-0">
              <Lock className="h-4 w-4" />
            </span>
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              dir="ltr"
              className="h-11 flex-1 min-w-0 border-0 bg-transparent px-2 text-left shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              minLength={6}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
              className="flex h-11 items-center justify-center px-3.5 text-slate-400 hover:text-[#17275B] dark:hover:text-foreground transition-colors shrink-0"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full h-11 rounded-xl gap-2 bg-gradient-to-l from-[#17275B] to-[#2455B8] text-white font-bold shadow-md hover:opacity-95"
          disabled={loading}
        >
          <LogIn className="h-4 w-4" />
          <span>{loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}</span>
        </Button>
      </form>

      <p className="text-center text-sm text-slate-500 dark:text-muted-foreground mt-6">
        ليس لديك حساب بعد؟{" "}
        <Link to="/signup" className="text-[#2455B8] font-bold hover:underline">
          أنشئ حساباً مجانياً
        </Link>
      </p>
    </AuthLayout>
  );
}
