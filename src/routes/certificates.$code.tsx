import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CERTIFICATE_THEMES,
  downloadCertificatePDF,
  generateQRDataUrl,
  type CourseCertificateConfig,
} from "@/lib/certificate";
import { toast } from "sonner";

export const Route = createFileRoute("/certificates/$code")({
  head: ({ params }) => ({
    meta: [
      { title: "التحقق من الشهادة — معلوم" },
      {
        name: "description",
        content: `تحقق من صحة الشهادة برقم ${params.code} الصادرة عن منصة معلوم التعليمية`,
      },
      { property: "og:title", content: "شهادة معتمدة — منصة معلوم" },
      {
        property: "og:description",
        content: "شهادة إتمام كورس معتمدة من منصة معلوم التعليمية",
      },
    ],
  }),
  component: VerifyCertificate,
});

interface CertInfo {
  id: string;
  user_id: string;
  course_id: string;
  issued_at: string;
  verification_code: string;
  quiz_score: number | null;
  studentName: string;
  courseTitle: string;
  instructor: string;
  level: string;
  config?: CourseCertificateConfig | null;
}

function VerifyCertificate() {
  const { code } = Route.useParams();
  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<CertInfo | null>(null);
  const [qrUrl, setQrUrl] = useState<string>("");

  useEffect(() => {
    const load = async () => {
      const { data: cert } = await supabase
        .from("certificates")
        .select("*")
        .eq("verification_code", code.trim().toUpperCase())
        .maybeSingle();
      if (!cert) {
        setLoading(false);
        return;
      }
      const [{ data: profile }, { data: course }, qr] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name")
          .eq("user_id", cert.user_id)
          .maybeSingle(),
        supabase
          .from("courses")
          .select("title, instructor, level, certificate_config")
          .eq("id", cert.course_id)
          .maybeSingle(),
        generateQRDataUrl(code).catch(() => ""),
      ]);
      setInfo({
        ...cert,
        studentName: profile?.full_name || "طالب",
        courseTitle: course?.title || "كورس",
        instructor: course?.instructor || "—",
        level: course?.level || "",
        config: (course?.certificate_config as CourseCertificateConfig | null) ?? null,
      });
      setQrUrl(qr);
      setLoading(false);
    };
    load();
  }, [code]);

  const handleDownload = async () => {
    if (!info) return;
    try {
      await downloadCertificatePDF({
        studentName: info.studentName,
        courseTitle: info.courseTitle,
        instructor: info.instructor,
        issuedAt: info.issued_at,
        verificationCode: info.verification_code,
        quizScore: info.quiz_score,
        level: info.level,
        config: info.config,
      });
    } catch {
      toast.error("تعذّر إنشاء ملف PDF");
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(window.location.href);
    toast.success("تم نسخ رابط الشهادة");
  };

  if (loading) {
    return (
      <div className="container py-12 max-w-2xl">
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (!info) {
    return (
      <div className="container py-20 text-center max-w-xl">
        <div className="text-6xl mb-4">❌</div>
        <h1 className="text-3xl font-bold mb-3">شهادة غير صالحة</h1>
        <p className="text-muted-foreground mb-2">
          الرقم <code className="bg-muted px-2 py-1 rounded font-mono text-sm">{code}</code>
        </p>
        <p className="text-muted-foreground mb-6">
          غير موجود في سجلاتنا. تأكد من نسخ الكود بالكامل.
        </p>
        <Button asChild variant="hero">
          <Link to="/">العودة للرئيسية</Link>
        </Button>
      </div>
    );
  }

  const cfg = info.config ?? {};
  const theme = CERTIFICATE_THEMES[cfg.theme || "royal_blue"] ?? CERTIFICATE_THEMES.royal_blue;
  const certTitle = cfg.title?.trim() || "شهادة إتمام كورس";
  const certSubtitle = cfg.subtitle?.trim() || "CERTIFICATE OF COMPLETION";
  const certBody = cfg.body_text?.trim() || "تُمنح هذه الشهادة تقديراً لإتمامه بنجاح متطلبات كورس";
  const sigName = cfg.signature_name?.trim() || info.instructor;
  const sigTitle = cfg.signature_title?.trim() || "مدرّب الكورس";
  const showScore = cfg.show_score !== false;

  return (
    <div className="container py-8 md:py-12 max-w-3xl">
      {/* Verified banner */}
      <div className="rounded-2xl border-2 border-emerald-500/40 bg-white dark:bg-slate-900 p-5 md:p-6 mb-6 text-center shadow-sm">
        <div className="text-4xl mb-2">✅</div>
        <h1 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mb-1">
          شهادة صالحة ومُعتمَدة
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          تم إصدارها من قِبل منصة معلوم التعليمية
        </p>
      </div>

      {/* Certificate preview card */}
      <div
        className="rounded-3xl bg-white dark:bg-slate-900 overflow-hidden shadow-2xl border-4 p-2 sm:p-3"
        style={{ borderColor: theme.primary }}
      >
        <div
          className="rounded-2xl border-2 p-6 md:p-10 relative"
          style={{
            borderColor: theme.accent,
            background: `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgBottom} 100%)`,
          }}
        >
          {/* Logo & Title */}
          <div className="text-center mb-6">
            <img
              src="/certificate-logo.jpg"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo.png";
              }}
              alt="شعار منصة معلوم"
              className="w-20 h-20 mx-auto mb-3 rounded-2xl object-cover border-2 bg-white shadow-sm"
              style={{ borderColor: theme.accent }}
            />
            <p
              className="text-[11px] uppercase tracking-[0.2em] font-bold mb-1"
              style={{ color: theme.accent }}
            >
              {certSubtitle}
            </p>
            <h2
              className="text-2xl md:text-4xl font-bold"
              style={{ color: theme.primary, fontFamily: "'Amiri', 'Cairo', serif" }}
            >
              {certTitle}
            </h2>
            <div className="h-0.5 w-32 mx-auto mt-3" style={{ backgroundColor: theme.accent }} />
          </div>

          {/* Student name */}
          <div className="text-center mb-6">
            <p className="text-sm text-slate-600 mb-2">تُمنح هذه الشهادة إلى الطالب / الطالبة</p>
            <h3
              className="text-3xl md:text-5xl font-bold mb-2"
              style={{ color: theme.primary, fontFamily: "'Amiri', 'Cairo', serif" }}
            >
              {info.studentName}
            </h3>
            <div className="h-0.5 w-48 mx-auto mt-2" style={{ backgroundColor: theme.accent }} />
          </div>

          {/* Course */}
          <div className="text-center mb-6">
            <p className="text-sm text-slate-600 mb-2">{certBody}</p>
            <h4 className="text-xl md:text-2xl font-extrabold text-slate-900">
              « {info.courseTitle} »
            </h4>
          </div>

          {/* Meta grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
            <MetaCell label={sigTitle} value={sigName} icon="👨‍🏫" />
            <MetaCell
              label="تاريخ الإصدار"
              value={new Date(info.issued_at).toLocaleDateString("ar-EG", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
              icon="📅"
            />
            {info.level && (
              <MetaCell label="المستوى" value={info.level} icon="🎯" />
            )}
            {showScore && info.quiz_score !== null && (
              <MetaCell
                label="درجة الاختبار"
                value={`${info.quiz_score}%`}
                icon="📊"
                highlight
              />
            )}
          </div>

          {/* QR + verification */}
          <div className="flex flex-col md:flex-row gap-4 items-center bg-white/90 rounded-xl border border-slate-200 p-4">
            {qrUrl && (
              <img
                src={qrUrl}
                alt="QR Code للتحقق"
                className="w-24 h-24 rounded-lg border border-slate-200 bg-white p-1"
              />
            )}
            <div className="flex-1 text-center md:text-start">
              <p className="text-xs text-slate-500 mb-1">رقم الشهادة التأكيدي</p>
              <p className="font-mono text-sm font-bold text-slate-900 break-all mb-2">
                {info.verification_code}
              </p>
              <p className="text-xs text-slate-500">
                امسح رمز QR أو شارك رابط هذه الصفحة للتحقق من صحة الشهادة
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-6">
        <Button variant="hero" size="lg" onClick={handleDownload}>
          📄 تحميل الشهادة PDF
        </Button>
        <Button variant="outline" size="lg" onClick={handleCopy}>
          🔗 نسخ رابط التحقق
        </Button>
      </div>

      <div className="text-center mt-6">
        <Link
          to="/"
          className="text-sm text-muted-foreground hover:text-primary"
        >
          ← العودة للرئيسية
        </Link>
      </div>
    </div>
  );
}

function MetaCell({
  label,
  value,
  icon,
  highlight,
}: {
  label: string;
  value: string;
  icon: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl p-3 border ${
        highlight
          ? "border-success/30 bg-success/10"
          : "border-border bg-muted/30"
      }`}
    >
      <div className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
        <span>{icon}</span>
        <span>{label}</span>
      </div>
      <p
        className={`font-bold text-sm ${
          highlight ? "text-success" : "text-foreground"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
