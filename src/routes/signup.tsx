import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "@/lib/site-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ARAB_COUNTRIES, getCountryByCode } from "@/lib/arab-countries";
import { AuthChipIcon, AuthLayout, GoogleIcon, translateAuthError, type AuthChipTone } from "@/components/AuthLayout";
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
  Briefcase,
  CalendarDays,
  FileText,
  ImagePlus,
  Sparkles,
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
  { value: "student", label: "طالب", icon: GraduationCap, tone: "blue" as AuthChipTone },
  { value: "teacher", label: "معلم", icon: Presentation, tone: "orange" as AuthChipTone },
  { value: "parent", label: "ولي أمر", icon: Users, tone: "cyan" as AuthChipTone },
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
  const [teacher, setTeacher] = useState({ specialization:"", subjects:"", levels:"", experience:"", qualification:"", university:"", city:"", birthDate:"", bio:"", photoUrl:"", cvUrl:"", availability:"" });
  const [photoFile, setPhotoFile] = useState<File|null>(null);
  const [cvFile, setCvFile] = useState<File|null>(null);
  const setT=(k:string,v:string)=>setTeacher(t=>({...t,[k]:v}));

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

    if (userType==="teacher" && (!teacher.specialization.trim()||!teacher.subjects.trim()||!teacher.levels.trim()||!teacher.experience||!teacher.qualification.trim()||!teacher.university.trim()||!teacher.city.trim()||!teacher.birthDate||teacher.bio.trim().length<20)) { setError("أكمل بيانات المعلم الأساسية: التخصص والمواد والمراحل والخبرة والمؤهل والجامعة والمدينة وتاريخ الميلاد ونبذة لا تقل عن 20 حرفًا"); return; }
    const fullPhone = `${country.dialCode}${cleanPhone.replace(/^0+/, "")}`;
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;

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
          ...(userType==="teacher" ? { teacher_application: { ...teacher, country: country.name } } : {}),
        },
        emailRedirectTo: origin,
      },
    });

    if (signUpError) {
      setError(translateAuthError(signUpError.message));
      setLoading(false);
      return;
    }

    if (userType==="teacher" && signUpData.session) {
      try {
        const upload=async(file:File,folder:string)=>{ const path=`${folder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"-")}`; const {error}=await supabase.storage.from("teacher-applications").upload(path,file); if(error) throw error; return supabase.storage.from("teacher-applications").getPublicUrl(path).data.publicUrl; };
        const photoUrl=photoFile?await upload(photoFile,"profile-images"):teacher.photoUrl||null;
        const cvUrl=cvFile?await upload(cvFile,"resumes"):teacher.cvUrl||null;
        const { error: appError } = await supabase.from("teacher_applications").insert({ full_name:fullName, email, phone:fullPhone, country:country.name, city:teacher.city, education_level:teacher.qualification, university:teacher.university, specialization:teacher.specialization, teaching_subject:teacher.subjects, grade_levels:teacher.levels.split(",").map(x=>x.trim()).filter(Boolean), years_experience:Number(teacher.experience)||0, bio_short:teacher.bio, bio_full:teacher.bio, profile_image_url:photoUrl, resume_url:cvUrl, availability:teacher.availability||null, birth_date:teacher.birthDate, status:"pending", terms_accepted:true } as never);
        if(appError) throw appError;
      } catch { /* metadata retained; login sync retries submission */ }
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
            <AuthChipIcon icon={CheckCircle2} tone="emerald" className="h-12 w-12 rounded-2xl" iconClassName="h-7 w-7" />
          </div>
          <h2 className="text-xl font-extrabold text-foreground mb-2">تم إنشاء الحساب بنجاح!</h2>
          <p className="text-muted-foreground text-sm mb-6 leading-relaxed">
            {userType==="teacher" ? "تم استلام بياناتك كمعلم وستُرسل للمراجعة بعد تأكيد بريدك وتسجيل الدخول. " : ""}تم إرسال رابط تأكيد إلى بريدك الإلكتروني (<span dir="ltr" className="font-medium text-foreground">{email}</span>). افتح الرابط لتفعيل حسابك.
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
        className="h-12 w-full gap-3 rounded-2xl px-4 font-bold shadow-sm"
        disabled={loading}
        onClick={handleGoogleSignIn}
      >
        <GoogleIcon />
        التسجيل السريع باستخدام Google
      </Button>

      <div className="relative my-6" aria-hidden="true">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-card px-3 text-muted-foreground">أو أدخل بياناتك</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Account Type Cards */}
        <div className="space-y-2">
          <Label className="text-sm font-bold text-foreground">نوع الحساب</Label>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {accountTypes.map(({ value, label, icon: TypeIcon, tone }) => {
              const selected = userType === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setUserType(value)}
                  aria-pressed={selected}
                  className={`relative flex min-h-[104px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 px-2 py-3 text-xs font-extrabold transition-all sm:text-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#13B9CE]/40 ${
                    selected
                      ? "border-[#F28A13] bg-gradient-to-br from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white shadow-lg shadow-[#087BC0]/30 ring-2 ring-[#F28A13]/60"
                      : "border-border bg-background/60 text-muted-foreground hover:border-[#087BC0]/60 hover:bg-[#087BC0]/5 hover:text-[#102F78] dark:hover:text-white"
                  }`}
                >
                  {selected && <span className="absolute end-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#F28A13] text-white shadow-md ring-2 ring-white dark:ring-slate-900"><CheckCircle2 className="h-3.5 w-3.5" /></span>}
                  <AuthChipIcon icon={TypeIcon} tone={tone} className={`h-10 w-10 rounded-xl ${selected ? "ring-2 ring-white/80 scale-105" : ""}`} iconClassName="h-5 w-5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-sm font-bold text-foreground" htmlFor="fullName">الاسم الكامل</Label>
          <div className="relative">
            <AuthChipIcon icon={UserIcon} tone="violet" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            <Input
              id="fullName"
              type="text"
              placeholder="أدخل اسمك الكامل"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              maxLength={100}
              className="h-12 rounded-2xl pe-14 ps-4 text-base sm:text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label className="text-sm font-bold text-foreground" htmlFor="country">الدولة</Label>
            <Select value={countryCode} onValueChange={setCountryCode}>
              <SelectTrigger id="country" className="h-12 w-full min-w-0 rounded-2xl px-4">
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

          <div className="min-w-0 space-y-2">
            <Label className="text-sm font-bold text-foreground" htmlFor="age">السن</Label>
            <Input
              id="age"
              type="number"
              placeholder="مثال: 16"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              required
              min={5}
              max={100}
              className="h-12 rounded-2xl px-4 text-base sm:text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-sm font-bold text-foreground" htmlFor="phone">رقم الجوال (واتساب)</Label>
          <div className="flex gap-2" dir="ltr">
            <div className="flex h-12 shrink-0 items-center justify-center whitespace-nowrap rounded-2xl border border-input bg-muted px-3 text-sm font-bold">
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
              className="h-12 min-w-0 flex-1 rounded-2xl px-4 text-left text-base sm:text-sm"
              maxLength={15}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-sm font-bold text-foreground" htmlFor="email">البريد الإلكتروني</Label>
          <div className="relative">
            <AuthChipIcon icon={Mail} tone="blue" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            <Input
              id="email"
              type="email"
              placeholder="example@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              dir="ltr"
              className="h-12 rounded-2xl pl-4 pr-14 text-left text-base sm:text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-sm font-bold text-foreground" htmlFor="password">كلمة المرور</Label>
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
              placeholder="6 أحرف على الأقل"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              dir="ltr"
              className="h-12 rounded-2xl pl-14 pr-14 text-left text-base sm:text-sm"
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

        {userType==="teacher" && (
          <section className="min-w-0 space-y-5 overflow-hidden rounded-[1.75rem] border-2 border-[#13B9CE]/40 bg-gradient-to-b from-[#102F78]/5 via-[#087BC0]/5 to-[#F28A13]/10 p-4 sm:p-6">
            <div className="flex flex-wrap items-start gap-3"><AuthChipIcon icon={Briefcase} tone="blue" className="h-11 w-11 rounded-2xl" iconClassName="h-5 w-5" /><div className="min-w-0 flex-1 basis-48"><h2 className="font-extrabold text-[#102F78]">بيانات المعلم</h2><p className="text-xs leading-5 text-muted-foreground">تُحفظ كطلب انضمام قيد المراجعة، ولن تُفعّل صلاحيات التدريس قبل اعتماد الإدارة.</p></div><AuthChipIcon icon={Sparkles} tone="orange" className="h-9 w-9 shrink-0 rounded-xl" iconClassName="h-5 w-5" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[["specialization","التخصص العلمي *","مثال: فيزياء"],["subjects","المواد التي تدرّسها *","مثال: فيزياء تحصيلي وSAAT"],["levels","المراحل الدراسية *","ابتدائي, متوسط, ثانوي"],["experience","سنوات الخبرة *","5"],["qualification","المؤهل العلمي *","بكالوريوس / ماجستير"],["university","الجامعة *","اسم الجامعة"],["city","المدينة *","الرياض"]].map(([k,label,ph])=>(
                <div key={k} className="min-w-0 space-y-2"><Label className="text-sm font-bold text-foreground">{label}</Label><Input value={(teacher as Record<string,string>)[k]} onChange={e=>setT(k,e.target.value)} placeholder={ph} type={k==="experience"?"number":"text"} min={k==="experience"?0:undefined} className="h-12 min-w-0 rounded-2xl bg-background px-4 text-base sm:text-sm"/></div>
              ))}
              <div className="min-w-0 space-y-2"><Label className="flex items-center gap-2 text-sm font-bold text-foreground"><AuthChipIcon icon={CalendarDays} tone="cyan" className="h-7 w-7 rounded-lg" iconClassName="h-4 w-4" />تاريخ الميلاد *</Label><Input type="date" value={teacher.birthDate} onChange={e=>setT("birthDate",e.target.value)} className="h-12 min-w-0 rounded-2xl bg-background px-4 text-base sm:text-sm"/></div>
            </div>
            <div className="space-y-1.5"><Label className="text-sm font-bold text-foreground">نبذة مهنية *</Label><Textarea value={teacher.bio} onChange={e=>setT("bio",e.target.value)} rows={4} placeholder="خبرتك، أسلوبك في التدريس، وأهم إنجازاتك" className="min-h-28 resize-y rounded-2xl bg-background px-4 py-3 text-base leading-6 sm:text-sm"/></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-2"><Label className="flex items-center gap-2 text-sm font-bold text-foreground"><AuthChipIcon icon={ImagePlus} tone="violet" className="h-7 w-7 rounded-lg" iconClassName="h-4 w-4" />الصورة الشخصية</Label><Input type="file" accept="image/*" onChange={e=>setPhotoFile(e.target.files?.[0]||null)} className="h-12 min-w-0 overflow-hidden rounded-2xl bg-background px-3 py-2 text-xs file:me-2 file:rounded-lg file:border-0 file:bg-[#087BC0]/10 file:px-2 file:py-1 file:font-bold file:text-[#102F78]"/><Input value={teacher.photoUrl} onChange={e=>setT("photoUrl",e.target.value)} placeholder="أو رابط الصورة (Drive)" dir="ltr" className="h-11 min-w-0 rounded-2xl bg-background px-4 text-left text-sm"/></div>
              <div className="min-w-0 space-y-2"><Label className="flex items-center gap-2 text-sm font-bold text-foreground"><AuthChipIcon icon={FileText} tone="orange" className="h-7 w-7 rounded-lg" iconClassName="h-4 w-4" />السيرة الذاتية CV</Label><Input type="file" accept=".pdf,.doc,.docx" onChange={e=>setCvFile(e.target.files?.[0]||null)} className="h-12 min-w-0 overflow-hidden rounded-2xl bg-background px-3 py-2 text-xs file:me-2 file:rounded-lg file:border-0 file:bg-[#F28A13]/15 file:px-2 file:py-1 file:font-bold file:text-[#102F78]"/><Input value={teacher.cvUrl} onChange={e=>setT("cvUrl",e.target.value)} placeholder="أو رابط السيرة الذاتية (Drive)" dir="ltr" className="h-11 min-w-0 rounded-2xl bg-background px-4 text-left text-sm"/></div>
            </div>
            <div className="space-y-2"><Label className="text-sm font-bold text-foreground">الأوقات المتاحة للتدريس</Label><Input value={teacher.availability} onChange={e=>setT("availability",e.target.value)} placeholder="مثال: الأحد إلى الخميس من 6 إلى 10 مساءً" className="h-12 min-w-0 rounded-2xl bg-background px-4 text-base sm:text-sm"/></div>
          </section>
        )}

        <Button type="submit" variant="hero" size="lg" className="h-12 w-full gap-2 rounded-2xl text-base font-extrabold shadow-lg shadow-[#087BC0]/20" disabled={loading}>
          <AuthChipIcon icon={UserPlus} tone="orange" className="h-7 w-7 rounded-lg" iconClassName="h-4 w-4" />
          {loading ? "جاري إنشاء الحساب..." : userType==="teacher" ? "إنشاء الحساب وإرسال طلب المعلم" : "إنشاء حساب مجاني"}
        </Button>
      </form>

      <p className="mt-7 border-t border-border/70 pt-5 text-center text-sm leading-6 text-muted-foreground">
        لديك حساب بالفعل؟{" "}
        <Link to="/login" search={{ redirect: undefined }} className="text-primary font-bold hover:underline">
          سجّل دخولك
        </Link>
      </p>
    </AuthLayout>
  );
}
