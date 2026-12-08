import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, Save, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ARAB_COUNTRIES } from "@/lib/arab-countries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface EditableUser {
  user_id: string;
  full_name: string;
  education_level: string | null;
  age: number | null;
  phone: string | null;
  country: string | null;
  user_type?: string;
  teacher_application_id?: string | null;
  specialization?: string | null;
}

interface EditUserModalProps {
  user: EditableUser | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

async function getFunctionErrorMessage(error: unknown): Promise<string> {
  const fallback = error instanceof Error ? error.message : String(error);
  if (!error || typeof error !== "object" || !("context" in error) || !(error.context instanceof Response)) {
    return fallback;
  }

  try {
    const body: unknown = await error.context.clone().json();
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
      return body.error;
    }
  } catch {
    return fallback;
  }

  return fallback;
}

export function EditUserModal({ user, onClose, onSaved }: EditUserModalProps) {
  const [fullName, setFullName] = useState("");
  const [educationLevel, setEducationLevel] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("SA");
  const [username, setUsername] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [hasAccount, setHasAccount] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;

    setFullName(user.full_name);
    setEducationLevel(user.education_level || "");
    setSpecialization(user.specialization || user.education_level || "");
    setAge(user.age === null ? "" : String(user.age));
    setPhone(user.phone || "");
    setCountry(user.country || "SA");
    setUsername("");
    setAccountEmail("");
    setHasAccount(null);
    setPassword("");
    setLoadingLogin(true);

    let active = true;
    void supabase.functions
      .invoke("admin-update-user", {
        body: {
          action: "get",
          targetUserId: user.user_id,
          teacherApplicationId: user.teacher_application_id || null,
        },
      })
      .then(async ({ data, error }) => {
        if (error || !data?.success) {
          toast.error("تعذّر تحميل اسم المستخدم", {
            description: data?.error || (error ? await getFunctionErrorMessage(error) : "خطأ غير معروف"),
          });
          return;
        }
        if (active) {
          setHasAccount(data.hasAccount !== false);
          setUsername(data.username || "");
          setAccountEmail(data.email || "");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error("تعذّر تحميل اسم المستخدم", {
            description: error instanceof Error ? error.message : String(error),
          });
        }
      })
      .finally(() => {
        if (active) setLoadingLogin(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (!user) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error("أدخل الاسم الكامل");
      return;
    }

    const trimmedUsername = username.trim();
    if (hasAccount === false && (trimmedUsername || password)) {
      if (trimmedUsername.length < 3) {
        toast.error("اسم المستخدم يجب أن يكون 3 أحرف على الأقل لإنشاء الحساب");
        return;
      }
      if (password.length < 6) {
        toast.error("كلمة المرور يجب أن تكون 6 أحرف على الأقل لإنشاء الحساب");
        return;
      }
    }

    const isTeacherUser = user.user_type === "instructor" || user.user_type === "teacher";

    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-update-user", {
        body: {
          action: "update",
          targetUserId: user.user_id,
          teacherApplicationId: user.teacher_application_id || null,
          user_type: user.user_type || null,
          full_name: fullName.trim(),
          education_level: isTeacherUser ? null : educationLevel || null,
          specialization: isTeacherUser ? specialization.trim() || null : null,
          age: age ? Number(age) : null,
          phone: phone.trim() || null,
          country,
          username: trimmedUsername,
          password,
        },
      });

      if (error || !data?.success) {
        toast.error("تعذّر حفظ بيانات المستخدم", {
          description:
            data?.error || (error ? await getFunctionErrorMessage(error) : "تحقق من البيانات وحاول مرة أخرى"),
        });
        return;
      }

      if (data.createdAccount) {
        toast.success("تم إنشاء الحساب وتحديث البيانات بنجاح", {
          description: `اسم المستخدم: ${trimmedUsername}`,
        });
      } else {
        toast.success("تم تحديث بيانات المستخدم");
      }
      await onSaved();
      onClose();
    } catch (error: unknown) {
      toast.error("تعذّر حفظ بيانات المستخدم", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-xl rounded-2xl border border-border bg-white p-6 text-slate-900 shadow-2xl dark:bg-slate-900 dark:text-slate-100"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">تعديل بيانات المستخدم</h2>
            <p className="mt-1 text-xs text-muted-foreground">{user.full_name}</p>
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
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-foreground">البيانات الشخصية</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-user-full-name">الاسم الكامل *</Label>
                <Input
                  id="edit-user-full-name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                {user.user_type === "instructor" || user.user_type === "teacher" ? (
                  <>
                    <Label htmlFor="edit-user-specialization">التخصص</Label>
                    <Input
                      id="edit-user-specialization"
                      value={specialization}
                      onChange={(event) => setSpecialization(event.target.value)}
                      placeholder="مثال: رياضيات، فيزياء، لغة عربية..."
                    />
                  </>
                ) : (
                  <>
                    <Label htmlFor="edit-user-education">المرحلة الدراسية</Label>
                    <select
                      id="edit-user-education"
                      value={educationLevel}
                      onChange={(event) => setEducationLevel(event.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">غير محددة</option>
                      <option value="إعدادي">إعدادي</option>
                      <option value="ثانوي">ثانوي</option>
                      <option value="جامعة">جامعة</option>
                    </select>
                  </>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-user-age">العمر</Label>
                <Input
                  id="edit-user-age"
                  type="number"
                  min={5}
                  max={100}
                  value={age}
                  onChange={(event) => setAge(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-user-phone">رقم الجوال</Label>
                <Input
                  id="edit-user-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-user-country">الدولة</Label>
                <select
                  id="edit-user-country"
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {ARAB_COUNTRIES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">بيانات تسجيل الدخول</h3>
              </div>
              {hasAccount === false && !loadingLogin && (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  بدون حساب دخول
                </span>
              )}
            </div>
            {hasAccount === false && !loadingLogin && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                لا يوجد حساب تسجيل دخول لهذا المستخدم حالياً. أدخل اسم مستخدم وكلمة مرور لإنشاء حساب له الآن، أو اتركهما
                فارغين لتعديل البيانات الشخصية فقط.
              </p>
            )}
            {hasAccount === true && accountEmail && !username && (
              <p className="text-xs text-muted-foreground" dir="ltr">
                البريد الحالي: {accountEmail}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="edit-user-username">اسم المستخدم</Label>
              <Input
                id="edit-user-username"
                value={username}
                onChange={(event) => setUsername(event.target.value.toLowerCase())}
                placeholder={
                  loadingLogin
                    ? "جارٍ التحميل..."
                    : hasAccount === false
                      ? "أدخل اسم مستخدم لإنشاء حساب (اختياري)"
                      : "اتركه فارغًا للاحتفاظ بالبريد الحالي"
                }
                dir="ltr"
                disabled={loadingLogin}
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">
                {hasAccount === false
                  ? "سيتم إنشاء حساب دخول بالصيغة username@students.ma3lum.app عند إدخال اسم المستخدم وكلمة المرور."
                  : "تغيير اسم المستخدم يحوّل بريد الدخول إلى username@students.ma3lum.app، ولن يعود البريد الحالي صالحًا لتسجيل الدخول."}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-user-password">
                {hasAccount === false ? "كلمة المرور (مطلوبة عند إنشاء حساب)" : "كلمة مرور جديدة (اختياري)"}
              </Label>
              <div className="relative">
                <Input
                  id="edit-user-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={hasAccount === false ? "أدخل كلمة مرور (6 أحرف على الأقل)" : "اتركها فارغة دون تغيير"}
                  minLength={6}
                  dir="ltr"
                  autoComplete="new-password"
                  className="pl-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              إلغاء
            </Button>
            <Button type="submit" variant="hero" disabled={saving || loadingLogin}>
              <Save className="ms-1 h-4 w-4" />
              {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
