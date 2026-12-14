import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, Link2, RefreshCw, UserPlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ARAB_COUNTRIES } from "@/lib/arab-countries";

export interface ApprovedTeacherOption {
  id: string;
  full_name: string;
  specialization: string;
  teaching_subject: string;
}

interface AddStudentModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
  approvedTeachers: ApprovedTeacherOption[];
}

function generatePassword(length = 8): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function AddStudentModal({ open, onClose, onCreated, approvedTeachers }: AddStudentModalProps) {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(true);
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [country, setCountry] = useState("SA");
  const [teacherId, setTeacherId] = useState("");
  const [subject, setSubject] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const resetForm = () => {
    setFullName("");
    setUsername("");
    setPassword("");
    setPhone("");
    setAge("");
    setEducationLevel("");
    setCountry("SA");
    setTeacherId("");
    setSubject("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (fullName.trim().length < 2) {
      toast.error("أدخل الاسم الكامل للطالب");
      return;
    }
    if (username.trim().length < 3) {
      toast.error("اسم المستخدم يجب أن يكون 3 أحرف على الأقل");
      return;
    }
    if (password.length < 6) {
      toast.error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
      return;
    }

    setSaving(true);
    // Refresh an expired admin session first so the function does not 401.
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) await supabase.auth.refreshSession().catch(() => null);
    const { data, error } = await supabase.functions.invoke("admin-create-student", {
      body: {
        full_name: fullName.trim(),
        username: username.trim(),
        password,
        phone: phone.trim() || null,
        age: age ? Number(age) : null,
        education_level: educationLevel.trim() || null,
        country,
        teacher_id: teacherId || null,
        subject: subject.trim() || null,
      },
    });

    if (error || !data?.success) {
      // supabase-js hides the function body behind a generic non-2xx message;
      // read the real Arabic reason from error.context.
      let reason = data?.error as string | undefined;
      if (!reason && error && "context" in error) {
        try {
          const body = await (error as { context: Response }).context.clone().json();
          reason = body?.error;
        } catch { /* keep fallback */ }
      }
      toast.error("تعذّر إنشاء حساب الطالب", {
        description: reason || "تحقق من البيانات وحاول مرة أخرى",
      });
      setSaving(false);
      return;
    }

    toast.success(`تم إنشاء حساب الطالب "${fullName.trim()}" بنجاح`, {
      description: `اسم المستخدم: ${data.username} | كلمة المرور: ${password}`,
    });

    resetForm();
    await onCreated();
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-2xl rounded-2xl border border-border bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">إضافة طالب جديد</h2>
              <p className="text-xs text-muted-foreground">إنشاء حساب دخول للطالب وتعبئة بياناته وربطه بمعلم</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Section 1: Login Credentials */}
          <div className="rounded-2xl border border-border bg-slate-50 dark:bg-slate-800/80 p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-border/60 pb-2">
              <KeyRound className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">بيانات تسجيل الدخول</h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">اسم المستخدم (Username) *</Label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="مثال: ahmed2026"
                  dir="ltr"
                  required
                />
                <p className="text-[11px] text-muted-foreground">يُستخدم مباشرة لتسجيل الدخول في المنصة</p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">كلمة المرور *</Label>
                  <button
                    type="button"
                    onClick={() => setPassword(generatePassword())}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    توليد تلقائي
                  </button>
                </div>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 أحرف على الأقل"
                    dir="ltr"
                    minLength={6}
                    required
                    className="pl-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Personal & Academic Info */}
          <div className="rounded-2xl border border-border bg-slate-50 dark:bg-slate-800/80 p-4 space-y-3">
            <h3 className="text-sm font-bold text-foreground border-b border-border/60 pb-2">
              البيانات الشخصية والدراسية
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label className="text-xs font-semibold">الاسم الكامل *</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="الاسم الثلاثي للطالب"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">المرحلة الدراسية</Label>
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">اختر المرحلة</option>
                  <option value="ابتدائي">ابتدائي</option>
                  <option value="إعدادي">إعدادي / متوسط</option>
                  <option value="ثانوي">ثانوي</option>
                  <option value="جامعة">جامعة</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">رقم الجوال</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+9665..."
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">السن</Label>
                <Input
                  type="number"
                  min={5}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="مثال: 16"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">الدولة</Label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {ARAB_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Teacher Link */}
          <div className="rounded-2xl border border-border bg-slate-50 dark:bg-slate-800/80 p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-border/60 pb-2">
              <Link2 className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">ربط بمعلم (اختياري)</h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">اختر المعلم</Label>
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">— بدون ربط الآن —</option>
                  {approvedTeachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.teaching_subject || t.specialization})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">المادة / المسار</Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="مثال: رياضيات"
                  disabled={!teacherId}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              إلغاء
            </Button>
            <Button type="submit" variant="hero" disabled={saving}>
              <UserPlus className="h-4 w-4 ms-1" />
              {saving ? "جاري الإنشاء..." : "إنشاء حساب الطالب"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
