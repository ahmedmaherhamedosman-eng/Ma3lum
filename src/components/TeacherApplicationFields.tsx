import { useRef, type ReactNode } from "react";
import { Check, Upload, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";

/**
 * Shared «قدم كمعلم» question set.
 * Used by /teach-with-us (full form incl. identity fields), /signup and
 * /complete-profile when the account type is «معلم» (identity fields are
 * reused from the account data instead of being asked twice).
 */

export type TeachingType = "live" | "recorded" | "both";

export interface TeacherApplicationForm {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  educationLevel: string;
  university: string;
  graduationYear: string;
  specialization: string;
  teachingSubject: string;
  gradeLevels: string;
  yearsExperience: string;
  bioShort: string;
  bioFull: string;
  introVideoUrl: string;
  linkedinUrl: string;
  youtubeUrl: string;
  availability: string;
  teachingType: TeachingType;
  termsAccepted: boolean;
}

export const initialTeacherApplicationForm: TeacherApplicationForm = {
  fullName: "",
  email: "",
  phone: "",
  country: "",
  city: "",
  educationLevel: "",
  university: "",
  graduationYear: "",
  specialization: "",
  teachingSubject: "",
  gradeLevels: "",
  yearsExperience: "",
  bioShort: "",
  bioFull: "",
  introVideoUrl: "",
  linkedinUrl: "",
  youtubeUrl: "",
  availability: "",
  teachingType: "both",
  termsAccepted: false,
};

export interface TeacherApplicationFiles {
  profileImage: File | null;
  resumeFile: File | null;
  certificates: File[];
}

export const emptyTeacherApplicationFiles: TeacherApplicationFiles = {
  profileImage: null,
  resumeFile: null,
  certificates: [],
};

/** Returns an Arabic validation message, or null when the form is valid. */
export function validateTeacherApplication(
  form: TeacherApplicationForm,
  identity?: { fullName: string; email: string; phone: string; country: string },
): string | null {
  const required: Array<[string, string]> = [
    [identity?.fullName ?? form.fullName, "الاسم الكامل"],
    [identity?.email ?? form.email, "البريد الإلكتروني"],
    [identity?.phone ?? form.phone, "رقم الجوال"],
    [identity?.country ?? form.country, "الدولة"],
    [form.city, "المدينة"],
    [form.educationLevel, "المرحلة التعليمية"],
    [form.university, "الجامعة"],
    [form.specialization, "التخصص العلمي"],
    [form.teachingSubject, "المادة التي تريد تدريسها"],
    [form.gradeLevels, "المراحل المستهدفة"],
    [form.yearsExperience, "سنوات الخبرة"],
  ];
  const missing = required.filter(([v]) => !v.trim()).map(([, label]) => label);
  if (missing.length > 0) {
    return `يرجى تعبئة حقول التقديم كمعلم الأساسية: ${missing.join("، ")}`;
  }
  if (form.graduationYear && !/^\d{4}$/.test(form.graduationYear.trim())) {
    return "يرجى إدخال سنة التخرج بأربعة أرقام، مثال: 2020";
  }
  const years = Number(form.yearsExperience);
  if (isNaN(years) || years < 0 || years > 60) {
    return "يرجى إدخال سنوات خبرة صحيحة";
  }
  if (!form.termsAccepted) {
    return "يجب الموافقة على الشروط والأحكام لإرسال طلب التقديم كمعلم";
  }
  return null;
}

function safeFileName(fileName: string) {
  return fileName.replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase();
}

async function uploadSingleFile(file: File, folder: string) {
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeFileName(file.name)}`;
  const { error } = await supabase.storage.from("teacher-applications").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("teacher-applications").getPublicUrl(path);
  return data.publicUrl;
}

export interface TeacherApplicationFileUrls {
  profileImageUrl: string | null;
  resumeUrl: string | null;
  certificatesUrls: string[];
}

export const emptyTeacherApplicationFileUrls: TeacherApplicationFileUrls = {
  profileImageUrl: null,
  resumeUrl: null,
  certificatesUrls: [],
};

/**
 * Uploads attachments to the teacher-applications bucket (anon uploads are
 * allowed, so this also works during signup before email confirmation).
 * Throws on failure.
 */
export async function uploadTeacherApplicationFiles(
  files: TeacherApplicationFiles,
): Promise<TeacherApplicationFileUrls> {
  const { profileImage, resumeFile, certificates } = files;
  const uploads: Promise<string>[] = [];
  if (profileImage) uploads.push(uploadSingleFile(profileImage, "profile-images"));
  if (resumeFile) uploads.push(uploadSingleFile(resumeFile, "resumes"));
  const certUploads = certificates.map((file) => uploadSingleFile(file, "certificates"));

  const uploaded = await Promise.all([...uploads, ...certUploads]);

  return {
    profileImageUrl: profileImage ? uploaded[0] : null,
    resumeUrl: resumeFile ? uploaded[profileImage ? 1 : 0] : null,
    certificatesUrls: uploaded.slice((profileImage ? 1 : 0) + (resumeFile ? 1 : 0)),
  };
}

/**
 * Uploads any new attachments and inserts the application as `pending`
 * (no teaching permissions before admin approval). `preuploaded` carries
 * URLs of files already uploaded earlier (e.g. during signup); newly
 * attached files take precedence. Throws on failure.
 */
export async function submitTeacherApplication(
  form: TeacherApplicationForm,
  files: TeacherApplicationFiles,
  identity?: { fullName: string; email: string; phone: string; country: string },
  preuploaded?: TeacherApplicationFileUrls,
) {
  const uploaded = await uploadTeacherApplicationFiles(files);
  const profileImageUrl = uploaded.profileImageUrl ?? preuploaded?.profileImageUrl ?? null;
  const resumeUrl = uploaded.resumeUrl ?? preuploaded?.resumeUrl ?? null;
  const certificatesUrls =
    uploaded.certificatesUrls.length > 0
      ? uploaded.certificatesUrls
      : (preuploaded?.certificatesUrls ?? []);

  const { error } = await supabase.from("teacher_applications").insert({
    full_name: identity?.fullName ?? form.fullName,
    email: identity?.email ?? form.email,
    phone: identity?.phone ?? form.phone,
    country: identity?.country ?? form.country,
    city: form.city,
    education_level: form.educationLevel,
    university: form.university,
    graduation_year: form.graduationYear ? Number(form.graduationYear) : null,
    specialization: form.specialization,
    teaching_subject: form.teachingSubject,
    grade_levels: form.gradeLevels.split(",").map((x) => x.trim()).filter(Boolean),
    years_experience: Number(form.yearsExperience) || 0,
    bio_short: form.bioShort || null,
    bio_full: form.bioFull || null,
    profile_image_url: profileImageUrl,
    resume_url: resumeUrl,
    certificates_urls: certificatesUrls,
    intro_video_url: form.introVideoUrl || null,
    social_links: {
      linkedin: form.linkedinUrl || null,
      youtube: form.youtubeUrl || null,
    },
    linkedin_url: form.linkedinUrl || null,
    youtube_url: form.youtubeUrl || null,
    availability: form.availability || null,
    teaching_type: form.teachingType,
    terms_accepted: form.termsAccepted,
    status: "pending",
  });

  if (error) throw error;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2 min-w-0">
      <Label className="text-sm font-semibold text-foreground">{label}</Label>
      {children}
    </div>
  );
}

export function ChoiceCard({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
        active
          ? "border-transparent bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white ring-2 ring-[#F28A13] ring-offset-2 ring-offset-background shadow-md"
          : "border-border bg-card text-foreground hover:border-[#087BC0]/50"
      }`}
    >
      {active && (
        <span className="absolute -top-2 -start-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#F28A13] text-white shadow">
          <Check className="h-3 w-3" strokeWidth={3.5} />
        </span>
      )}
      {label}
    </button>
  );
}

/**
 * Arabic upload control replacing the browser-native English
 * «Choose File / No file chosen» appearance. The real file input stays in
 * the DOM (screen-reader only) so keyboard/screen-reader access, accept
 * types and validation behave exactly as before.
 */
function FileUploadField({
  id,
  label,
  buttonLabel,
  accept,
  multiple = false,
  selected,
  onSelect,
}: {
  id: string;
  label: string;
  buttonLabel: string;
  accept: string;
  multiple?: boolean;
  selected: File[];
  onSelect: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const clearInput = () => {
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeAt = (index: number) => {
    onSelect(selected.filter((_, i) => i !== index));
    clearInput();
  };

  return (
    <div className="space-y-2 min-w-0">
      <Label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
      </Label>
      <div className="min-w-0">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          className="peer sr-only"
          onChange={(e) => {
            onSelect(Array.from(e.target.files || []));
            clearInput();
          }}
        />
        <label
          htmlFor={id}
          className="flex w-full min-w-0 cursor-pointer flex-col items-stretch gap-2 rounded-xl border border-dashed border-[#087BC0]/50 bg-[#087BC0]/5 px-3 py-3 text-center text-sm transition hover:border-[#087BC0] hover:bg-[#087BC0]/10 peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-[#F28A13] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background"
        >
          <span className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] px-3 py-2 font-semibold text-white shadow-sm">
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            {buttonLabel}
          </span>
          <span className="min-w-0 leading-6 text-muted-foreground [overflow-wrap:anywhere]" aria-live="polite">
            {selected.length === 0
              ? "لم يتم اختيار ملف بعد"
              : multiple
                ? `تم اختيار ${selected.length} ${selected.length === 1 ? "ملف" : "ملفات"}`
                : "تم اختيار الملف"}
          </span>
        </label>
      </div>
      {selected.length > 0 && (
        <ul className="space-y-1.5">
          {selected.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-[#087BC0]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate" dir="auto" title={file.name}>
                {file.name}
              </span>
              <button
                type="button"
                onClick={() => removeAt(index)}
                aria-label={`إزالة الملف ${file.name}`}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A13]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TeacherApplicationFields({
  form,
  onChange,
  files,
  onFilesChange,
  showIdentityFields,
  idPrefix = "teacher",
}: {
  form: TeacherApplicationForm;
  onChange: (key: keyof TeacherApplicationForm, value: string | boolean) => void;
  files: TeacherApplicationFiles;
  onFilesChange: (files: TeacherApplicationFiles) => void;
  /** When false, name/email/phone/country are reused from elsewhere. */
  showIdentityFields: boolean;
  idPrefix?: string;
}) {
  return (
    <div className="space-y-6">
      <section className="grid sm:grid-cols-2 gap-4">
        {showIdentityFields && (
          <>
            <Field label="الاسم الكامل*">
              <Input value={form.fullName} onChange={(e) => onChange("fullName", e.target.value)} placeholder="مثال: أحمد محمد" />
            </Field>
            <Field label="البريد الإلكتروني*">
              <Input type="email" value={form.email} onChange={(e) => onChange("email", e.target.value)} dir="ltr" className="text-left" placeholder="name@example.com" />
            </Field>
            <Field label="رقم الجوال*">
              <Input value={form.phone} onChange={(e) => onChange("phone", e.target.value)} dir="ltr" className="text-left" placeholder="+9665xxxxxxx" />
            </Field>
            <Field label="الدولة*">
              <Input value={form.country} onChange={(e) => onChange("country", e.target.value)} placeholder="السعودية" />
            </Field>
          </>
        )}
        <Field label="المدينة*">
          <Input value={form.city} onChange={(e) => onChange("city", e.target.value)} placeholder="الرياض" />
        </Field>
        <Field label="المرحلة التعليمية*">
          <Input value={form.educationLevel} onChange={(e) => onChange("educationLevel", e.target.value)} placeholder="بكالوريوس / ماجستير ..." />
        </Field>
        <Field label="الجامعة*">
          <Input value={form.university} onChange={(e) => onChange("university", e.target.value)} placeholder="اسم الجامعة" />
        </Field>
        <Field label="سنة التخرج">
          <Input value={form.graduationYear} onChange={(e) => onChange("graduationYear", e.target.value)} dir="ltr" className="text-left" inputMode="numeric" placeholder="2020" />
        </Field>
        <Field label="التخصص العلمي*">
          <Input value={form.specialization} onChange={(e) => onChange("specialization", e.target.value)} placeholder="رياضيات، لغة عربية، فيزياء..." />
        </Field>
        <Field label="المادة التي تريد تدريسها*">
          <Input value={form.teachingSubject} onChange={(e) => onChange("teachingSubject", e.target.value)} placeholder="رياضيات للمرحلة الثانوية" />
        </Field>
        <Field label="المراحل المستهدفة*">
          <Input value={form.gradeLevels} onChange={(e) => onChange("gradeLevels", e.target.value)} placeholder="ابتدائي, متوسط, ثانوي" />
        </Field>
        <Field label="سنوات الخبرة*">
          <Input value={form.yearsExperience} onChange={(e) => onChange("yearsExperience", e.target.value)} dir="ltr" className="text-left" inputMode="numeric" placeholder="5" />
        </Field>
      </section>

      <section className="grid gap-4">
        <Field label="نبذة قصيرة">
          <Textarea value={form.bioShort} onChange={(e) => onChange("bioShort", e.target.value)} rows={3} placeholder="نبذة تعريفية مختصرة عن خبرتك" />
        </Field>
        <Field label="نبذة تفصيلية">
          <Textarea value={form.bioFull} onChange={(e) => onChange("bioFull", e.target.value)} rows={5} placeholder="اكتب تفاصيل خبراتك وأساليبك التدريسية" />
        </Field>
      </section>

      <section className="grid sm:grid-cols-2 gap-4">
        <Field label="رابط فيديو تعريفي (اختياري)">
          <Input value={form.introVideoUrl} onChange={(e) => onChange("introVideoUrl", e.target.value)} dir="ltr" className="text-left" placeholder="https://..." />
        </Field>
        <Field label="رابط LinkedIn (اختياري)">
          <Input value={form.linkedinUrl} onChange={(e) => onChange("linkedinUrl", e.target.value)} dir="ltr" className="text-left" placeholder="https://linkedin.com/..." />
        </Field>
        <Field label="رابط YouTube (اختياري)">
          <Input value={form.youtubeUrl} onChange={(e) => onChange("youtubeUrl", e.target.value)} dir="ltr" className="text-left" placeholder="https://youtube.com/..." />
        </Field>
        <Field label="الأوقات المتاحة">
          <Input value={form.availability} onChange={(e) => onChange("availability", e.target.value)} placeholder="مثال: الأحد إلى الخميس من 6 إلى 10 مساءً" />
        </Field>
      </section>

      <section>
        <p className="text-sm font-semibold text-foreground mb-3">نمط التدريس المفضل*</p>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 pt-1">
          <ChoiceCard active={form.teachingType === "live"} label="حصص مباشرة" onClick={() => onChange("teachingType", "live")} />
          <ChoiceCard active={form.teachingType === "recorded"} label="محتوى مسجل" onClick={() => onChange("teachingType", "recorded")} />
          <ChoiceCard active={form.teachingType === "both"} label="الاثنان معاً" onClick={() => onChange("teachingType", "both")} />
        </div>
      </section>

      <section className="grid sm:grid-cols-3 gap-4">
        <FileUploadField
          id={`${idPrefix}-profile-image`}
          label="صورة شخصية"
          buttonLabel="اختر صورة"
          accept="image/*"
          selected={files.profileImage ? [files.profileImage] : []}
          onSelect={(selected) =>
            onFilesChange({ ...files, profileImage: selected[0] || null })
          }
        />
        <FileUploadField
          id={`${idPrefix}-resume`}
          label="السيرة الذاتية (PDF)"
          buttonLabel="اختر ملفًا"
          accept=".pdf,.doc,.docx"
          selected={files.resumeFile ? [files.resumeFile] : []}
          onSelect={(selected) =>
            onFilesChange({ ...files, resumeFile: selected[0] || null })
          }
        />
        <FileUploadField
          id={`${idPrefix}-certificates`}
          label="الشهادات (متعدد)"
          buttonLabel="اختر ملفات"
          accept=".pdf,image/*"
          multiple
          selected={files.certificates}
          onSelect={(selected) => onFilesChange({ ...files, certificates: selected })}
        />
      </section>

      <section className="rounded-2xl border border-border bg-muted/30 p-4">
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${idPrefix}-terms`}
            className="mt-1 shrink-0"
            checked={form.termsAccepted}
            onCheckedChange={(v) => onChange("termsAccepted", Boolean(v))}
          />
          <Label htmlFor={`${idPrefix}-terms`} className="leading-7 text-sm text-foreground">
            أقر بأن جميع البيانات صحيحة، وأوافق على مراجعتها من فريق منصة معلوم، وأتحمل مسؤولية المحتوى المقدم.
          </Label>
        </div>
      </section>
    </div>
  );
}
