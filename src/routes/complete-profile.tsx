import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo, type FormEvent } from "react";
import { toast } from "sonner";
import { Check, GraduationCap, Presentation, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ARAB_COUNTRIES, getCountryByCode } from "@/lib/arab-countries";
import {
  TeacherApplicationFields,
  initialTeacherApplicationForm,
  emptyTeacherApplicationFiles,
  validateTeacherApplication,
  submitTeacherApplication,
  type TeacherApplicationForm,
  type TeacherApplicationFiles,
  type TeacherApplicationFileUrls,
} from "@/components/TeacherApplicationFields";
import {
  loadTeacherApplicationDraft,
  clearTeacherApplicationDraft,
} from "@/lib/teacher-application-draft";

import { BrandLogo } from "@/components/BrandLogo";

export const Route = createFileRoute("/complete-profile")({
  head: () => ({
    meta: [
      { title: "استكمال البيانات — معلوم" },
      { name: "description", content: "أكمل بيانات حسابك للاستفادة الكاملة من المنصة" },
    ],
  }),
  component: CompleteProfilePage,
});

const accountTypes = [
  { value: "student", label: "طالب", icon: GraduationCap },
  { value: "teacher", label: "معلم", icon: Presentation },
  { value: "parent", label: "ولي أمر", icon: Users },
] as const;

function CompleteProfilePage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [fullName, setFullName] = useState("");
  const [userType, setUserType] = useState("student");
  const [age, setAge] = useState("");
  const [countryCode, setCountryCode] = useState("SA");
  const [phone, setPhone] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [teacherForm, setTeacherForm] = useState<TeacherApplicationForm>(initialTeacherApplicationForm);
  const [teacherFiles, setTeacherFiles] = useState<TeacherApplicationFiles>(emptyTeacherApplicationFiles);
  const [existingApplicationStatus, setExistingApplicationStatus] = useState<string | null>(null);
  const [draftNotice, setDraftNotice] = useState("");
  const [draftFileUrls, setDraftFileUrls] = useState<TeacherApplicationFileUrls | null>(null);

  const country = useMemo(() => getCountryByCode(countryCode)!, [countryCode]);
  const isTeacher = userType === "teacher";

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate({ to: "/login", search: { redirect: "/complete-profile" } });
        return;
      }
      setUserEmail(user.email ?? "");
      let profileComplete = false;
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, user_type, age, phone, country")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profile) {
        // Pre-fill from existing data + Google metadata
        const metaName = (user.user_metadata?.full_name as string) || (user.user_metadata?.name as string) || "";
        setFullName(profile.full_name || metaName);
        setUserType(profile.user_type || "student");
        if (profile.age) setAge(String(profile.age));
        if (profile.country) setCountryCode(profile.country);
        if (profile.phone) {
          // Strip dial code prefix if present
          const c = getCountryByCode(profile.country || "SA");
          if (c && profile.phone.startsWith(c.dialCode)) {
            setPhone(profile.phone.slice(c.dialCode.length));
          } else {
            setPhone(profile.phone);
          }
        }

        profileComplete = !!(profile.full_name && profile.age && profile.phone && profile.country);
      }

      // Avoid duplicate teacher applications for the same account email.
      let existingStatus: string | null = null;
      if (user.email) {
        const { data: existing } = await supabase
          .from("teacher_applications")
          .select("status")
          .eq("email", user.email)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (existing) {
          existingStatus = existing.status;
          setExistingApplicationStatus(existing.status);
        }
      }

      // Teacher application drafted during signup (no session until email
      // confirmation): submit it now that the user is signed in.
      const draft = loadTeacherApplicationDraft(user.email);
      if (draft && existingStatus) {
        clearTeacherApplicationDraft();
      } else if (draft) {
        setUserType("teacher");
        setTeacherForm(draft.form);
        setDraftFileUrls(draft.fileUrls);
        if (profileComplete && draft.missingFileNames.length === 0) {
          try {
            await submitTeacherApplication(
              draft.form,
              emptyTeacherApplicationFiles,
              draft.identity,
              draft.fileUrls,
            );
            clearTeacherApplicationDraft();
            toast.success("تم إرسال طلبك كمعلم بنجاح، وسيتم مراجعته من فريق معلوم");
            navigate({ to: "/profile" });
            return;
          } catch {
            setDraftNotice(
              "وجدنا طلب التقديم كمعلم الذي عبّأته عند إنشاء الحساب، لكن تعذّر إرساله تلقائيًا. إجاباتك معبّأة بالأسفل، اضغط «حفظ البيانات وإرسال طلب المعلم» لإرساله الآن.",
            );
          }
        } else {
          setDraftNotice(
            draft.missingFileNames.length > 0
              ? `وجدنا طلب التقديم كمعلم الذي عبّأته عند إنشاء الحساب وعبّأنا إجاباتك بالأسفل. يرجى إعادة إرفاق الملفات التالية ثم الضغط على «حفظ البيانات وإرسال طلب المعلم»: ${draft.missingFileNames.join("، ")}`
              : "وجدنا طلب التقديم كمعلم الذي عبّأته عند إنشاء الحساب وعبّأنا إجاباتك وملفاتك بالأسفل. أكمل بيانات حسابك واضغط «حفظ البيانات وإرسال طلب المعلم» لإرساله.",
          );
        }
        setChecking(false);
        return;
      }

      if (profileComplete) {
        navigate({ to: "/profile" });
        return;
      }
      setChecking(false);
    })();
  }, [navigate]);

  const onTeacherChange = (key: keyof TeacherApplicationForm, value: string | boolean) => {
    setTeacherForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (fullName.trim().length < 2) {
      setError("الاسم قصير جداً");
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
    const identity = {
      fullName: fullName.trim(),
      email: userEmail,
      phone: fullPhone,
      country: country.name,
    };

    const needsApplication = isTeacher && !existingApplicationStatus;
    if (needsApplication) {
      const validationError = validateTeacherApplication(teacherForm, identity);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      navigate({ to: "/login", search: {} });
      return;
    }

    const { error: upErr } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        user_type: userType,
        age: ageNum,
        phone: fullPhone,
        country: country.code,
      })
      .eq("user_id", user.id);

    if (upErr) {
      setError("تعذّر حفظ بياناتك، يرجى المحاولة مرة أخرى");
      setLoading(false);
      return;
    }

    if (needsApplication) {
      try {
        await submitTeacherApplication(teacherForm, teacherFiles, identity, draftFileUrls ?? undefined);
        clearTeacherApplicationDraft();
        toast.success("تم إرسال طلبك كمعلم بنجاح، وسيتم مراجعته من فريق معلوم");
      } catch {
        setLoading(false);
        setError(
          "تم حفظ بيانات حسابك، لكن تعذّر إرسال طلب التقديم كمعلم. يرجى المحاولة مرة أخرى الآن، أو إرسال الطلب من صفحة «قدم كمعلم» بعد تسجيل الدخول.",
        );
        return;
      }
    } else if (isTeacher && existingApplicationStatus) {
      toast.info("طلب التقديم كمعلم مسجل لدينا بالفعل، ولا حاجة لإرساله مرة أخرى");
    }

    setLoading(false);
    navigate({ to: "/profile" });
  };

  if (checking) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-muted-foreground">جاري التحميل...</div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-8">
      <div className={`w-full transition-[max-width] duration-300 ${isTeacher ? "max-w-3xl" : "max-w-md"}`}>
        <div className="bg-card rounded-2xl border border-border p-5 sm:p-8 shadow-sm">
          <div className="text-center mb-6">
            <div className="flex justify-center mb-4">
              <BrandLogo size="lg" showText={false} />
            </div>
            <h1 className="text-2xl font-bold text-foreground">استكمال البيانات</h1>
            <p className="text-sm text-muted-foreground mt-1">
              أكمل بياناتك للاستفادة الكاملة من المنصة
            </p>
          </div>

          {error && (
            <div className="bg-destructive/10 text-destructive text-sm rounded-lg p-3 mb-4 text-center leading-6">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="fullName">الاسم الكامل</Label>
              <Input
                id="fullName"
                type="text"
                placeholder="أدخل اسمك الكامل"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                maxLength={100}
              />
            </div>

            <div className="space-y-2">
              <Label>نوع الحساب</Label>
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {accountTypes.map(({ value, label, icon: TypeIcon }) => {
                  const selected = userType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setUserType(value)}
                      className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-xs sm:text-sm font-bold transition-all ${
                        selected
                          ? "border-transparent bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white ring-2 ring-[#F28A13] ring-offset-2 ring-offset-background shadow-md"
                          : "border-border bg-background/60 text-muted-foreground hover:border-[#087BC0]/50"
                      }`}
                    >
                      {selected && (
                        <span className="absolute -top-2 -start-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#F28A13] text-white shadow">
                          <Check className="h-3 w-3" strokeWidth={3.5} />
                        </span>
                      )}
                      <TypeIcon className="h-5 w-5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {isTeacher && (
              <section className="rounded-2xl border border-[#087BC0]/25 bg-[#087BC0]/[0.04] p-4 sm:p-6 space-y-5">
                <div>
                  <h2 className="text-lg font-extrabold text-foreground">بيانات التقديم كمعلم</h2>
                  <p className="text-sm text-muted-foreground mt-1 leading-6">
                    أجب عن أسئلة «قدم كمعلم» التالية، وسيصل طلبك لفريق معلوم للمراجعة. لن تحصل على صلاحيات التدريس قبل اعتماد الطلب.
                  </p>
                </div>
                {draftNotice && !existingApplicationStatus && (
                  <div className="rounded-xl border border-[#087BC0]/40 bg-[#087BC0]/[0.07] p-4 text-sm leading-6 text-foreground">
                    {draftNotice}
                  </div>
                )}
                {existingApplicationStatus ? (
                  <div className="rounded-xl border border-[#F28A13]/40 bg-[#F28A13]/10 p-4 text-sm leading-6 text-foreground">
                    لديك طلب تقديم كمعلم مسجل لدينا بالفعل
                    {existingApplicationStatus === "pending" ? " وهو قيد المراجعة حاليًا" : ""}،
                    فلا حاجة لتعبئة الأسئلة مرة أخرى. أكمل بيانات حسابك بالأسفل للمتابعة.
                  </div>
                ) : (
                  <TeacherApplicationFields
                    form={teacherForm}
                    onChange={onTeacherChange}
                    files={teacherFiles}
                    onFilesChange={setTeacherFiles}
                    showIdentityFields={false}
                    idPrefix="complete-profile-teacher"
                  />
                )}
              </section>
            )}

            <div className="space-y-2">
              <Label htmlFor="country">الدولة</Label>
              <Select value={countryCode} onValueChange={setCountryCode}>
                <SelectTrigger id="country">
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

            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="age">السن</Label>
                <Input
                  id="age"
                  type="number"
                  placeholder="مثال: 18"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  required
                  min={5}
                  max={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">رقم الجوال</Label>
                <div className="flex gap-2" dir="ltr">
                  <div className="flex items-center justify-center px-3 rounded-md border border-input bg-muted text-sm font-medium whitespace-nowrap shrink-0">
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
                    className="text-left flex-1 min-w-0"
                    maxLength={15}
                  />
                </div>
              </div>
            </div>

            <Button type="submit" variant="hero" size="lg" className="w-full" disabled={loading}>
              {loading
                ? "جاري الحفظ..."
                : isTeacher && !existingApplicationStatus
                  ? "حفظ البيانات وإرسال طلب المعلم"
                  : "حفظ ومتابعة"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
