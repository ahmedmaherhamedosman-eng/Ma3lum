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
  TeacherApplicationFields,
  initialTeacherApplicationForm,
  emptyTeacherApplicationFiles,
  emptyTeacherApplicationFileUrls,
  validateTeacherApplication,
  submitTeacherApplication,
  uploadTeacherApplicationFiles,
  type TeacherApplicationForm,
  type TeacherApplicationFiles,
} from "@/components/TeacherApplicationFields";
import {
  saveTeacherApplicationDraft,
  clearTeacherApplicationDraft,
} from "@/lib/teacher-application-draft";
import {
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  Phone,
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
  const [teacherForm, setTeacherForm] = useState<TeacherApplicationForm>(initialTeacherApplicationForm);
  const [teacherFiles, setTeacherFiles] = useState<TeacherApplicationFiles>(emptyTeacherApplicationFiles);
  // Teacher outcome shown on the success screen, so nothing is silently lost.
  const [teacherNotice, setTeacherNotice] = useState("");

  const isTeacher = userType === "teacher";
  const onTeacherChange = (key: keyof TeacherApplicationForm, value: string | boolean) => {
    setTeacherForm((prev) => ({ ...prev, [key]: value }));
  };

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
    const identity = {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: fullPhone,
      country: country.name,
    };

    if (isTeacher) {
      const validationError = validateTeacherApplication(teacherForm, identity);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setLoading(true);

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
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

    if (isTeacher) {
      if (signUpData.session) {
        // Active session: send the pending application right away.
        try {
          const { data: existing } = await supabase
            .from("teacher_applications")
            .select("status")
            .eq("email", identity.email)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (existing) {
            clearTeacherApplicationDraft();
            setTeacherNotice(
              "لديك طلب تقديم كمعلم مسجل لدينا بالفعل، فلم نرسل طلبًا مكررًا. سيصلك رد فريق معلوم بعد مراجعته.",
            );
          } else {
            await submitTeacherApplication(teacherForm, teacherFiles, identity);
            clearTeacherApplicationDraft();
            setTeacherNotice(
              "تم إرسال طلبك كمعلم بنجاح وهو الآن قيد مراجعة فريق معلوم. لن تحصل على صلاحيات التدريس قبل اعتماد الطلب.",
            );
          }
        } catch {
          // Account exists but the application failed: keep a draft so it is
          // submitted from /complete-profile instead of being lost.
          const saved = saveTeacherApplicationDraft({
            email: identity.email,
            identity,
            form: teacherForm,
            fileUrls: emptyTeacherApplicationFileUrls,
            missingFileNames: [
              teacherFiles.profileImage?.name,
              teacherFiles.resumeFile?.name,
              ...teacherFiles.certificates.map((f) => f.name),
            ].filter((n): n is string => Boolean(n)),
            savedAt: new Date().toISOString(),
          });
          setTeacherNotice(
            saved
              ? "تم إنشاء حسابك، لكن تعذّر إرسال طلب التقديم كمعلم الآن. حفظنا إجاباتك في هذا المتصفح، وسيُرسل الطلب تلقائيًا عند تسجيل دخولك وإكمال بياناتك، وقد تحتاج إعادة إرفاق الملفات."
              : "تم إنشاء حسابك، لكن تعذّر إرسال طلب التقديم كمعلم وحفظ إجاباتك في هذا المتصفح. يرجى إرسال الطلب من صفحة «قدم كمعلم» بعد تسجيل الدخول.",
          );
        }
      } else {
        // No session until email confirmation, and application inserts need
        // an authenticated user: upload attachments now (anon uploads are
        // allowed) and keep the answers as a draft in this browser, to be
        // submitted automatically after first login via /complete-profile.
        let fileUrls = emptyTeacherApplicationFileUrls;
        let missingFileNames: string[] = [];
        try {
          fileUrls = await uploadTeacherApplicationFiles(teacherFiles);
        } catch {
          missingFileNames = [
            teacherFiles.profileImage?.name,
            teacherFiles.resumeFile?.name,
            ...teacherFiles.certificates.map((f) => f.name),
          ].filter((n): n is string => Boolean(n));
        }
        const saved = saveTeacherApplicationDraft({
          email: identity.email,
          identity,
          form: teacherForm,
          fileUrls,
          missingFileNames,
          savedAt: new Date().toISOString(),
        });
        setTeacherNotice(
          saved
            ? `حفظنا إجابات طلب التقديم كمعلم في هذا المتصفح${missingFileNames.length > 0 ? `، لكن تعذّر رفع الملفات التالية وستحتاج إعادة إرفاقها: ${missingFileNames.join("، ")}` : " مع ملفاتك"}. أكّد بريدك الإلكتروني ثم سجّل دخولك من نفس المتصفح، وسيُرسل طلبك تلقائيًا لفريق معلوم للمراجعة.`
            : "تعذّر حفظ إجابات طلب التقديم كمعلم في هذا المتصفح. بعد تأكيد بريدك وتسجيل دخولك، يرجى إرسال الطلب من صفحة «قدم كمعلم».",
        );
      }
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
          {teacherNotice && (
            <div className="rounded-2xl border border-[#087BC0]/30 bg-[#087BC0]/[0.06] p-4 mb-6 text-start">
              <h3 className="text-sm font-extrabold text-foreground mb-1.5">طلب التقديم كمعلم</h3>
              <p className="text-sm text-muted-foreground leading-7">{teacherNotice}</p>
            </div>
          )}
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
    <AuthLayout
      title="إنشاء حساب جديد"
      subtitle="انضم إلى منصة معلوم مجاناً وابدأ رحلتك التعليمية"
      activeMode="signup"
      wide={isTeacher}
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
        <span>التسجيل السريع باستخدام Google</span>
      </Button>

      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200 dark:border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-white dark:bg-card px-3 text-slate-500 dark:text-muted-foreground font-medium">
            أو أدخل بياناتك
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Account Type Cards */}
        <div className="space-y-2">
          <Label className="text-[#17275B] dark:text-foreground font-semibold">نوع الحساب</Label>
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {accountTypes.map(({ value, label, icon: TypeIcon }) => {
              const selected = userType === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setUserType(value)}
                  aria-pressed={selected}
                  className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-xs sm:text-sm font-bold transition-all ${
                    selected
                      ? "border-transparent bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white ring-2 ring-[#F28A13] ring-offset-2 ring-offset-white dark:ring-offset-card shadow-md"
                      : "border-slate-200 dark:border-border bg-[#F5F7FB]/60 dark:bg-background/60 text-slate-600 dark:text-muted-foreground hover:border-[#087BC0]/50 hover:bg-white"
                  }`}
                >
                  {selected && (
                    <span className="absolute -top-2 -start-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#F28A13] text-white shadow">
                      <Check className="h-3 w-3" strokeWidth={3.5} />
                    </span>
                  )}
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                      selected
                        ? "bg-white/20 text-white"
                        : "bg-white dark:bg-muted text-[#2455B8] border border-slate-200/80 dark:border-border"
                    }`}
                  >
                    <TypeIcon className="h-4 w-4" />
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="fullName" className="text-[#17275B] dark:text-foreground font-semibold">
            الاسم الكامل
          </Label>
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-input bg-[#F5F7FB]/70 dark:bg-background transition-all focus-within:border-[#2455B8] focus-within:bg-white dark:focus-within:bg-background focus-within:ring-2 focus-within:ring-[#2455B8]/15">
            <span className="flex h-11 items-center justify-center ps-3.5 pe-2 text-slate-400 shrink-0">
              <UserIcon className="h-4 w-4" />
            </span>
            <Input
              id="fullName"
              type="text"
              placeholder="أدخل اسمك الكامل"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              maxLength={100}
              className="h-11 flex-1 min-w-0 border-0 bg-transparent px-2 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div className="space-y-2">
            <Label htmlFor="country" className="text-[#17275B] dark:text-foreground font-semibold">
              الدولة
            </Label>
            <Select value={countryCode} onValueChange={setCountryCode}>
              <SelectTrigger id="country" className="h-11 rounded-xl border-slate-200 bg-[#F5F7FB]/70 focus:bg-white">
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
            <Label htmlFor="age" className="text-[#17275B] dark:text-foreground font-semibold">
              السن
            </Label>
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-input bg-[#F5F7FB]/70 dark:bg-background transition-all focus-within:border-[#2455B8] focus-within:bg-white dark:focus-within:bg-background focus-within:ring-2 focus-within:ring-[#2455B8]/15">
              <span className="flex h-11 items-center justify-center ps-3.5 pe-2 text-slate-400 shrink-0">
                <Calendar className="h-4 w-4" />
              </span>
              <Input
                id="age"
                type="number"
                placeholder="مثال: 16"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                required
                min={5}
                max={100}
                className="h-11 flex-1 min-w-0 border-0 bg-transparent px-2 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone" className="text-[#17275B] dark:text-foreground font-semibold">
            رقم الجوال (واتساب)
          </Label>
          <div
            className="flex items-center rounded-xl border border-slate-200 dark:border-input bg-[#F5F7FB]/70 dark:bg-background overflow-hidden transition-all focus-within:border-[#2455B8] focus-within:bg-white dark:focus-within:bg-background focus-within:ring-2 focus-within:ring-[#2455B8]/15"
            dir="ltr"
          >
            <div className="flex h-11 items-center gap-1.5 px-3.5 border-e border-slate-200 dark:border-border bg-slate-100/80 dark:bg-muted text-sm font-bold text-[#17275B] dark:text-foreground whitespace-nowrap shrink-0">
              <Phone className="h-3.5 w-3.5 text-[#2455B8]" />
              <span>{country.dialCode}</span>
            </div>
            <Input
              id="phone"
              type="tel"
              placeholder="5xxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              dir="ltr"
              className="h-11 flex-1 min-w-0 border-0 bg-transparent px-3 text-left shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              maxLength={15}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-[#17275B] dark:text-foreground font-semibold">
            البريد الإلكتروني
          </Label>
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-input bg-[#F5F7FB]/70 dark:bg-background transition-all focus-within:border-[#2455B8] focus-within:bg-white dark:focus-within:bg-background focus-within:ring-2 focus-within:ring-[#2455B8]/15">
            <span className="flex h-11 items-center justify-center ps-3.5 pe-2 text-slate-400 shrink-0">
              <Mail className="h-4 w-4" />
            </span>
            <Input
              id="email"
              type="email"
              placeholder="example@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
              className="h-11 flex-1 min-w-0 border-0 bg-transparent px-2 text-left shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" className="text-[#17275B] dark:text-foreground font-semibold">
            كلمة المرور
          </Label>
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-input bg-[#F5F7FB]/70 dark:bg-background transition-all focus-within:border-[#2455B8] focus-within:bg-white dark:focus-within:bg-background focus-within:ring-2 focus-within:ring-[#2455B8]/15">
            <span className="flex h-11 items-center justify-center ps-3.5 pe-2 text-slate-400 shrink-0">
              <Lock className="h-4 w-4" />
            </span>
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="6 أحرف على الأقل"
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

        {isTeacher && (
          <section className="rounded-2xl border border-[#087BC0]/25 bg-[#087BC0]/[0.04] p-4 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-[#17275B] dark:text-foreground">بيانات التقديم كمعلم</h2>
              <p className="text-sm text-slate-500 dark:text-muted-foreground mt-1 leading-6">
                أجب عن أسئلة «قدم كمعلم» التالية لإكمال بياناتك، وسيصل طلبك لفريق معلوم للمراجعة. اسمك وبريدك وجوالك ودولتك بالأعلى ستُستخدم في الطلب، ولن تحصل على صلاحيات التدريس قبل اعتماد الطلب.
              </p>
            </div>
            <TeacherApplicationFields
              form={teacherForm}
              onChange={onTeacherChange}
              files={teacherFiles}
              onFilesChange={setTeacherFiles}
              showIdentityFields={false}
              idPrefix="signup-teacher"
            />
          </section>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full h-11 rounded-xl gap-2 bg-gradient-to-l from-[#17275B] to-[#2455B8] text-white font-bold shadow-md hover:opacity-95"
          disabled={loading}
        >
          <UserPlus className="h-4 w-4" />
          <span>
            {loading
              ? "جاري إنشاء الحساب..."
              : isTeacher
                ? "إنشاء الحساب وإرسال طلب المعلم"
                : "إنشاء الحساب"}
          </span>
        </Button>
      </form>

      <p className="text-center text-sm text-slate-500 dark:text-muted-foreground mt-6">
        لديك حساب بالفعل؟{" "}
        <Link to="/login" search={{ redirect: undefined }} className="text-[#2455B8] font-bold hover:underline">
          سجّل دخولك
        </Link>
      </p>
    </AuthLayout>
  );
}
