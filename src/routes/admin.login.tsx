import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [
      { title: "دخول الإدارة — معلومة" },
      { name: "description", content: "تسجيل الدخول الآمن إلى لوحة تحكم معلومة" },
    ],
  }),
  component: AdminLoginPage,
});

async function hasAdminRole(userId: string) {
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();

  return Boolean(data);
}

function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    const redirectIfAdmin = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && (await hasAdminRole(session.user.id)) && active) {
        await navigate({ to: "/admin", replace: true });
      }
    };

    void redirectIfAdmin();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError || !data.user) {
      setError("بيانات الدخول غير صحيحة. تأكد من البريد وكلمة المرور.");
      setLoading(false);
      return;
    }

    if (!(await hasAdminRole(data.user.id))) {
      await supabase.auth.signOut();
      setError("هذا الحساب ليس لديه صلاحية دخول إلى لوحة الإدارة.");
      setLoading(false);
      return;
    }

    await navigate({ to: "/admin", replace: true });
  };

  return (
    <div className="min-h-[calc(100vh-4.5rem)] overflow-hidden bg-slate-950 px-4 py-10 sm:py-16">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/10 bg-white shadow-2xl lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
          <div className="absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-orange-400/20 blur-3xl" />
          <div className="relative">
            <div className="mb-16 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-indigo-100">
              <ShieldCheck className="h-4 w-4 text-cyan-300" />
              بوابة الإدارة الآمنة
            </div>
            <h1 className="max-w-sm text-4xl font-black leading-tight">كل أدوات منصتك التعليمية في مكان واحد.</h1>
            <p className="mt-5 max-w-md leading-8 text-indigo-100/75">
              أدر الطلاب، المعلمين، الكورسات والمحتوى التعليمي من لوحة تحكم واحدة مصممة لفريقك.
            </p>
          </div>
          <div className="relative flex items-center gap-3 border-t border-white/10 pt-6 text-sm text-indigo-100/70">
            <LockKeyhole className="h-4 w-4 text-orange-300" />
            دخول مشفّر ومخصص لحسابات الإدارة فقط
          </div>
        </section>

        <section className="bg-white p-6 sm:p-10 lg:p-14">
          <Link to="/" className="mb-10 inline-flex">
            <BrandLogo size="md" subtitle="لوحة تحكم الإدارة" />
          </Link>
          <div className="mb-8">
            <p className="mb-2 text-sm font-bold text-indigo-600">مرحباً بعودتك</p>
            <h2 className="text-3xl font-black tracking-tight text-slate-900">دخول لوحة التحكم</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">استخدم حساب المدير المصرح له بالوصول.</p>
          </div>

          {error && (
            <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-center text-sm font-semibold text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="admin-email">البريد الإلكتروني</Label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute end-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input id="admin-email" type="email" autoComplete="username" required dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" className="h-12 rounded-xl pe-10 text-left" />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-password">كلمة المرور</Label>
              <div className="relative">
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} className="absolute start-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400 hover:text-slate-700">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <LockKeyhole className="pointer-events-none absolute end-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input id="admin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required minLength={6} dir="ltr" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" className="h-12 rounded-xl pe-10 ps-10 text-left" />
              </div>
            </div>

            <Button type="submit" disabled={loading} className="h-12 w-full rounded-xl bg-indigo-600 text-base font-bold shadow-lg shadow-indigo-600/20 hover:bg-indigo-700">
              {loading ? "جارٍ التحقق..." : "دخول لوحة التحكم"}
              {!loading && <ArrowRight className="h-4 w-4 rotate-180" />}
            </Button>
          </form>

          <Link to="/login" className="mt-7 block text-center text-sm font-semibold text-slate-500 hover:text-indigo-600">
            العودة إلى دخول الطلاب
          </Link>
        </section>
      </div>
    </div>
  );
}
