import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { UploadCloud, Sparkles, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  TeacherApplicationFields,
  initialTeacherApplicationForm,
  emptyTeacherApplicationFiles,
  validateTeacherApplication,
  submitTeacherApplication,
  type TeacherApplicationForm,
  type TeacherApplicationFiles,
} from "@/components/TeacherApplicationFields";

export const Route = createFileRoute("/teach-with-us")({
  head: () => ({
    meta: [
      { title: "قدم كمعلم — معلوم" },
      { name: "description", content: "قدّم الآن للانضمام إلى نخبة معلمي منصة معلوم" },
    ],
  }),
  component: TeachWithUsPage,
});

function TeachWithUsPage() {
  const [form, setForm] = useState<TeacherApplicationForm>(initialTeacherApplicationForm);
  const [files, setFiles] = useState<TeacherApplicationFiles>(emptyTeacherApplicationFiles);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      setIsAuthenticated(Boolean(session));
      setAuthLoading(false);
      if (session?.user?.email) {
        setForm((prev) => (prev.email ? prev : { ...prev, email: session.user.email! }));
      }
    });
    return () => { mounted = false; };
  }, []);

  const onChange = (key: keyof TeacherApplicationForm, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const validationError = validateTeacherApplication(form);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error("يجب تسجيل الدخول أولًا لتقديم طلب الانضمام كمعلم");
      setIsAuthenticated(false);
      return;
    }

    setIsSubmitting(true);
    try {
      await submitTeacherApplication(form, files);
      setSubmitted(true);
      setForm(initialTeacherApplicationForm);
      setFiles(emptyTeacherApplicationFiles);
      toast.success("تم إرسال طلبك بنجاح. سنقوم بمراجعته قريباً.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذّر إرسال الطلب";
      toast.error("تعذّر إرسال الطلب", { description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="py-12 lg:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="relative overflow-hidden rounded-3xl gradient-hero p-8 md:p-12 text-primary-foreground mb-10"
        >
          <div className="absolute -top-16 -start-12 w-56 h-56 rounded-full bg-warm/20 blur-3xl" />
          <div className="absolute -bottom-12 -end-10 w-56 h-56 rounded-full bg-primary-foreground/10 blur-3xl" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 mb-5">
              <Sparkles className="h-4 w-4" />
              <span className="text-sm font-semibold">مسار توظيف المعلمين</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-extrabold mb-4">قدّم للانضمام إلى نخبة معلمي معلوم</h1>
            <p className="text-primary-foreground/85 text-lg max-w-3xl">
              نبحث عن معلمين محترفين يمتلكون الشغف والخبرة. املأ النموذج التالي وسيتواصل فريقنا معك خلال أقرب وقت.
            </p>
          </div>
        </motion.section>

        {authLoading ? (
          <div className="rounded-3xl border border-border glass p-10 text-center text-muted-foreground">جارٍ التحقق من تسجيل الدخول...</div>
        ) : !isAuthenticated ? (
          <section className="rounded-3xl border border-primary/15 bg-card p-8 md:p-12 text-center shadow-elegant">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl gradient-hero text-3xl text-primary-foreground">👨‍🏫</div>
            <h2 className="text-2xl font-extrabold text-foreground mb-3">سجّل دخولك أولًا</h2>
            <p className="mx-auto max-w-lg text-muted-foreground leading-7 mb-7">
              يلزم إنشاء حساب أو تسجيل الدخول إلى منصة معلوم قبل تقديم طلب الانضمام كمعلم.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/login" search={{ redirect: "/teach-with-us" }}>
                <Button variant="hero" size="lg">تسجيل الدخول</Button>
              </Link>
              <Link to="/signup">
                <Button variant="outline" size="lg">إنشاء حساب جديد</Button>
              </Link>
            </div>
          </section>
        ) : (
        <form onSubmit={handleSubmit} className="rounded-3xl border border-border glass p-6 md:p-8 space-y-8">
          <TeacherApplicationFields
            form={form}
            onChange={onChange}
            files={files}
            onFilesChange={setFiles}
            showIdentityFields
            idPrefix="teach"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground inline-flex items-center gap-2">
              <UploadCloud className="h-4 w-4" />
              يدعم النموذج رفع الملفات وإرسال الروابط مباشرة.
            </p>
            <Button type="submit" size="lg" variant="hero" disabled={isSubmitting}>
              {isSubmitting ? "جاري الإرسال..." : "إرسال الطلب"}
            </Button>
          </div>

          {submitted && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-success/30 bg-success/10 p-4 text-success inline-flex items-center gap-2"
            >
              <CheckCircle2 className="h-5 w-5" />
              تم إرسال طلبك بنجاح. سيتم التواصل معك بعد المراجعة.
            </motion.div>
          )}
        </form>
        )}
      </div>
    </div>
  );
}

