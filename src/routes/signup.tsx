import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ARAB_COUNTRIES, getCountryByCode } from "@/lib/arab-countries";
import { AuthLayout, GoogleIcon, translateAuthError } from "@/components/AuthLayout";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  Presentation,
  User as UserIcon,
  UserPlus,
  Users,
} from "lucide-react";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "إنشاء حساب جديد — معلوم" },
      { name: "description", content: "سجّل حساب جديد في منصة معلوم التعليمية" },
    ],
  }),
  component: SignupPage,
});

const accountTypes = [
  { value: "student", label: "طالب", icon: GraduationCap },
  { value: "teacher", label: "معلم", icon: Presentation },
  { value: "parent", label: "ولي أمر", icon: Users },
] as const;

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: "", color: "bg-muted" };
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
  if (score <= 1) return { score: 1, label: "ضعيفة", color: "bg-destructive" };
  if (score === 2) return { score: 2, label: "متوسطة", color: "bg-amber-500" };
  return { score: 3, label: "قوية", color: "bg-emerald-500" };
}

function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [userType, setUserType] = useState("student");
  const [age, setAge] = useState("");
  const [countryCode, setCountryCode] = useState("SA");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const country = useMemo(() => getCountryByCode(countryCode)!, [countryCode]);
  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (fullName.trim().length < 2) {
      setError("يرجى إدخال الاسم الكامل بشكل صحيح");
      return;
    }
    const ageNum = parseInt(age, 10);
    if (!age || isNaN(ageNum) || ageNum < 5 || ageNum > 100) {
      setError("الرجاء إدخال سن صحيح بين 5 و 100");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 6 || cleanPhone.length > 15) {
      setError("الرجاء إدخال رقم جوال صحيح");
      return;
    }

    const fullPhone = `${country.dialCode}${cleanPhone.replace(/^0+/, "")}`;
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;

    setLoading(true);

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          user_type: userType,
          age,
          phone: fullPhone,
          country: country.code,
        },
        emailRedirectTo: origin,
      },
    });

    if (signUpError) {
      setError(translateAuthError(signUpError.message));
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setLoading(true);
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/login` },
    });

    if (oauthError) {
      setError(translateAuthError(oauthError.message));
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="w-full max-w-md text-center bg-card rounded-3xl border border-border p-8 shadow-elegant">
          <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mb-4">
            <CheckCircle2 className="h-9 w-9 text-emerald-500" />
          </div>
          <h2 className="text-xl font-extrabold text-foreground mb-2">تم إنشاء الحساب بنجاح!</h2>
          <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
            تم إرسال رابط تأكيد إلى بريدك الإلكتروني (<span dir="ltr" className="font-medium text-foreground">{email}</span>). افتح الرابط لتفعيل حسابك.
          </p>
          <Link to="/login" search={{ redirect: undefined }}>
            <Button variant="hero" size="lg" className="w-full rounded-xl">
              الانتقال لتسجيل الدخول
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AuthLayout title="إنشاء حساب جديد" subtitle="انضم إلى منصة معلوم مجاناً وابدأ رحلتك التعليمية">
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl p-3.5 mb-5 text-center font-medium">
          {error}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full gap-3 rounded-xl h-11 font-semibold"
        disabled={loading}
        onClick={handleGoogleSignIn}
      >
        <GoogleIcon />
        التسجيل السريع باستخدام Google
      </Button>

      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-card px-3 text-muted-foreground">أو أدخل بياناتك</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Account Type Cards */}
        <div className="space-y-2">
          <Label>نوع الحساب</Label>
          <div className="grid grid-cols-3 gap-2">
            {accountTypes.map(({ value, label, icon: TypeIcon }) => {
              const selected = userType === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setUserType(value)}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs sm:text-sm font-semibold transition-all ${
                    selected
                      ? "border-primary bg-primary/10 text-primary shadow-sm"
                      : "border-border bg-background/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  <TypeIcon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="fullName">الاسم الكامل</Label>
          <div className="relative">
            <UserIcon className="h-4 w-4 text-muted-foreground absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="fullName"
              type="text"
              placeholder="أدخل اسمك الكامل"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              maxLength={100}
              className="ps-10 h-11 rounded-xl"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="country">الدولة</Label>
            <Select value={countryCode} onValueChange={setCountryCode}>
              <SelectTrigger id="country" className="h-11 rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {ARAB_COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    <span className="flex items-center gap-2">
                      <span>{c.flag}</span>
                      <span>{c.name}</span>
                      <span className="text-muted-foreground text-xs" dir="ltr">({c.dialCode})</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="age">السن</Label>
            <Input
              id="age"
              type="number"
              placeholder="مثال: 16"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              required
              min={5}
              max={100}
              className="h-11 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">رقم الجوال (واتساب)</Label>
          <div className="flex gap-2" dir="ltr">
            <div className="flex items-center justify-center px-3 rounded-xl border border-input bg-muted text-sm font-semibold whitespace-nowrap">
              {country.dialCode}
            </div>
            <Input
              id="phone"
              type="tel"
              placeholder="5xxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              dir="ltr"
              className="text-left flex-1 h-11 rounded-xl"
              maxLength={15}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">البريد الإلكتروني</Label>
          <div className="relative">
            <Mail className="h-4 w-4 text-muted-foreground absolute end-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="email"
              type="email"
              placeholder="example@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
              className="text-left ps-3.5 pe-10 h-11 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">كلمة المرور</Label>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            <Lock className="h-4 w-4 text-muted-foreground absolute end-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="6 أحرف على الأقل"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              dir="ltr"
              className="text-left ps-10 pe-10 h-11 rounded-xl"
              minLength={6}
            />
          </div>
          {password && (
            <div className="flex items-center gap-2 pt-1">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      strength.score >= step ? strength.color : "bg-muted"
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                قوة كلمة المرور: {strength.label}
              </span>
            </div>
          )}
        </div>

        <Button type="submit" variant="hero" size="lg" className="w-full h-11 rounded-xl gap-2" disabled={loading}>
          <UserPlus className="h-4 w-4" />
          {loading ? "جاري إنشاء الحساب..." : "إنشاء الحساب"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground mt-6">
        لديك حساب بالفعل؟{" "}
        <Link to="/login" search={{ redirect: undefined }} className="text-primary font-bold hover:underline">
          سجّل دخولك
        </Link>
      </p>
    </AuthLayout>
  );
}
