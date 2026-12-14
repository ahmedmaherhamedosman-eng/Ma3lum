// jspdf + qrcode are heavy and only needed on an explicit download click,
// so they are dynamically imported inside the functions below instead of
// shipping in every route chunk that references certificates.
import type { jsPDF } from "jspdf";

export type CertificateTheme = "royal_blue" | "emerald_gold" | "classic_gold";

export interface CourseCertificateConfig {
  title?: string;
  subtitle?: string;
  body_text?: string;
  signature_name?: string;
  signature_title?: string;
  theme?: CertificateTheme;
  show_score?: boolean;
}

export const CERTIFICATE_THEMES: Record<
  CertificateTheme,
  {
    label: string;
    primary: string;
    accent: string;
    bgTop: string;
    bgBottom: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  royal_blue: {
    label: "أزرق ملكي وذهبي",
    primary: "#0F37B8",
    accent: "#CA8A04",
    bgTop: "#FFFFFF",
    bgBottom: "#F8FAFC",
    badgeBg: "#EFF6FF",
    badgeText: "#1E3A8A",
  },
  emerald_gold: {
    label: "زمردي وذهبي",
    primary: "#065F46",
    accent: "#D97706",
    bgTop: "#FFFFFF",
    bgBottom: "#F0FDF4",
    badgeBg: "#ECFDF5",
    badgeText: "#065F46",
  },
  classic_gold: {
    label: "كلاسيكي ذهبي فاخر",
    primary: "#78350F",
    accent: "#B45309",
    bgTop: "#FFFDF7",
    bgBottom: "#FEF3C7",
    badgeBg: "#FEF3C7",
    badgeText: "#78350F",
  },
};

export interface CertificateData {
  studentName: string;
  courseTitle: string;
  instructor: string;
  issuedAt: string; // ISO
  verificationCode: string;
  quizScore?: number | null;
  durationMinutes?: number | null;
  level?: string | null;
  config?: CourseCertificateConfig | null;
}

const formatArabicDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
};

const getBaseUrl = () => {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }

  return import.meta.env.VITE_PUBLIC_SITE_URL || "http://localhost:5173";
};

const verifyUrl = (code: string) => `${getBaseUrl()}/certificates/${code}`;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapArabicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

export async function generateCertificatePDF(
  data: CertificateData
): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  const cfg = data.config ?? {};
  const theme = CERTIFICATE_THEMES[cfg.theme || "royal_blue"] ?? CERTIFICATE_THEMES.royal_blue;
  const titleText = cfg.title?.trim() || "شهادة إتمام كورس";
  const subtitleText = cfg.subtitle?.trim() || "CERTIFICATE OF COMPLETION";
  const bodyText = cfg.body_text?.trim() || "تُمنح هذه الشهادة تقديراً لإتمامه بنجاح متطلبات كورس";
  const sigName = cfg.signature_name?.trim() || data.instructor || "منصة معلوم";
  const sigTitle = cfg.signature_title?.trim() || "مدرّب الكورس";
  const showScore = cfg.show_score !== false;

  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font readiness check fails
    }
  }

  // High-resolution offscreen canvas (A4 landscape ~210 DPI)
  const CW = 2480;
  const CH = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = CW;
  canvas.height = CH;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return doc;
  }

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, CH);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CW, CH);

  // 2. Top & bottom luxury accent bars
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, CW, 24);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, CH - 24, CW, 24);

  // 3. Outer & inner decorative borders
  ctx.strokeStyle = theme.primary;
  ctx.lineWidth = 8;
  ctx.strokeRect(72, 72, CW - 144, CH - 144);

  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(94, 94, CW - 188, CH - 188);

  // Corner ornaments
  const corners = [
    [94, 94, 1, 1],
    [CW - 94, 94, -1, 1],
    [94, CH - 94, 1, -1],
    [CW - 94, CH - 94, -1, -1],
  ] as const;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 5;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 75);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 75, cy);
    ctx.stroke();
  }

  // 4. Logo (top center)
  const logoImg =
    (await loadImage("/certificate-logo.jpg")) || (await loadImage("/logo.png"));
  if (logoImg) {
    const logoSize = 210;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(CW / 2 - logoSize / 2, 130, logoSize, logoSize, 28);
    ctx.clip();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(CW / 2 - logoSize / 2, 130, logoSize, logoSize);
    ctx.drawImage(logoImg, CW / 2 - logoSize / 2, 130, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(CW / 2 - logoSize / 2, 130, logoSize, logoSize, 28);
    ctx.stroke();
  }

  // 5. Title & Subtitle
  ctx.textAlign = "center";
  ctx.direction = "ltr";
  ctx.fillStyle = theme.accent;
  ctx.font = "700 28px 'Cairo', sans-serif";
  ctx.fillText(subtitleText.toUpperCase(), CW / 2, 395);

  ctx.direction = "rtl";
  ctx.fillStyle = theme.primary;
  ctx.font = "700 84px 'Amiri', 'Cairo', serif";
  ctx.fillText(titleText, CW / 2, 490);

  // Golden divider
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CW / 2 - 220, 528);
  ctx.lineTo(CW / 2 + 220, 528);
  ctx.stroke();

  // 6. Presenter line
  ctx.fillStyle = "#475569";
  ctx.font = "500 38px 'Cairo', sans-serif";
  ctx.fillText("تُمنح هذه الشهادة إلى الطالب / الطالبة", CW / 2, 610);

  // 7. Student Name (distinct calligraphic/serif bold)
  ctx.fillStyle = theme.primary;
  ctx.font = "700 104px 'Amiri', 'Cairo', serif";
  ctx.fillText(data.studentName || "طالب معلوم", CW / 2, 745);

  // Name underline
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CW / 2 - 420, 785);
  ctx.lineTo(CW / 2 + 420, 785);
  ctx.stroke();

  // 8. Body text & Course Title
  ctx.fillStyle = "#334155";
  ctx.font = "500 38px 'Cairo', sans-serif";
  ctx.fillText(bodyText, CW / 2, 875);

  ctx.fillStyle = "#0F172A";
  ctx.font = "800 58px 'Cairo', sans-serif";
  const courseLines = wrapArabicText(ctx, `« ${data.courseTitle} »`, CW - 480);
  courseLines.slice(0, 2).forEach((line, idx) => {
    ctx.fillText(line, CW / 2, 975 + idx * 74);
  });

  // 9. Meta pills (Level, Duration, Score)
  const metaItems: string[] = [];
  if (data.level) metaItems.push(`المستوى: ${data.level}`);
  if (data.durationMinutes && data.durationMinutes > 0) {
    const hrs = Math.round((data.durationMinutes / 60) * 10) / 10;
    metaItems.push(`المدة: ${hrs} ساعة`);
  }
  if (showScore && typeof data.quizScore === "number") {
    metaItems.push(`الدرجة: ${data.quizScore}%`);
  }

  if (metaItems.length > 0) {
    const metaStr = metaItems.join("   •   ");
    ctx.font = "700 30px 'Cairo', sans-serif";
    const textW = ctx.measureText(metaStr).width + 90;
    const pillY = courseLines.length > 1 ? 1095 : 1040;
    ctx.fillStyle = theme.badgeBg;
    ctx.beginPath();
    ctx.roundRect(CW / 2 - textW / 2, pillY, textW, 64, 32);
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.fillText(metaStr, CW / 2, pillY + 43);
  }

  // 10. Footer: Signature (Right), Seal (Center), QR + Date (Left)
  const footerLineY = 1440;

  // Right block: Instructor / Signatory
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(CW - 680, footerLineY);
  ctx.lineTo(CW - 220, footerLineY);
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = "700 38px 'Amiri', 'Cairo', serif";
  ctx.fillText(sigName, CW - 450, footerLineY - 26);

  ctx.fillStyle = "#64748B";
  ctx.font = "600 28px 'Cairo', sans-serif";
  ctx.fillText(sigTitle, CW - 450, footerLineY + 48);

  // Center block: Official Gold Seal
  ctx.save();
  ctx.beginPath();
  ctx.arc(CW / 2, footerLineY - 20, 96, 0, Math.PI * 2);
  ctx.fillStyle = theme.badgeBg;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = theme.accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(CW / 2, footerLineY - 20, 78, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.primary;
  ctx.stroke();

  ctx.fillStyle = theme.primary;
  ctx.font = "800 32px 'Cairo', sans-serif";
  ctx.fillText("شهادة معتمدة", CW / 2, footerLineY - 24);
  ctx.fillStyle = theme.accent;
  ctx.font = "700 24px 'Cairo', sans-serif";
  ctx.fillText("منصة مَعلوم", CW / 2, footerLineY + 14);
  ctx.restore();

  // Left block: Issue Date + QR Code
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(220, footerLineY);
  ctx.lineTo(680, footerLineY);
  ctx.stroke();

  ctx.fillStyle = "#0F172A";
  ctx.font = "700 34px 'Cairo', sans-serif";
  ctx.fillText(formatArabicDate(data.issuedAt), 450, footerLineY - 26);

  ctx.fillStyle = "#64748B";
  ctx.font = "600 28px 'Cairo', sans-serif";
  ctx.fillText("تاريخ الإصدار", 450, footerLineY + 48);

  try {
    const { default: QRCode } = await import("qrcode");
    const qrDataUrl = await QRCode.toDataURL(verifyUrl(data.verificationCode), {
      width: 220,
      margin: 1,
      color: { dark: theme.primary, light: "#ffffff" },
    });
    const qrImg = await loadImage(qrDataUrl);
    if (qrImg) {
      ctx.drawImage(qrImg, 180, 1210, 175, 175);
    }
  } catch {
    // QR generation failed — silent fallback
  }

  // Verification code footer
  ctx.direction = "ltr";
  ctx.fillStyle = "#64748B";
  ctx.font = "600 24px 'Cairo', sans-serif";
  ctx.fillText(
    `Verification Code: ${data.verificationCode}`,
    CW / 2,
    CH - 64
  );

  const imgData = canvas.toDataURL("image/png");
  doc.addImage(imgData, "PNG", 0, 0, W, H);
  return doc;
}

export async function downloadCertificatePDF(data: CertificateData) {
  const doc = await generateCertificatePDF(data);
  const safeTitle = data.courseTitle
    .replace(/[^a-zA-Z0-9\u0600-\u06FF]+/g, "_")
    .slice(0, 40);
  doc.save(`Certificate_${safeTitle}_${data.verificationCode.slice(0, 8)}.pdf`);
}

export async function generateQRDataUrl(code: string): Promise<string> {
  const { default: QRCode } = await import("qrcode");
  return QRCode.toDataURL(verifyUrl(code), {
    width: 220,
    margin: 1,
    color: { dark: "#1e3a8a", light: "#ffffff" },
  });
}

export const getVerifyUrl = verifyUrl;
