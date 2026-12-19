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


// Adopted certificate design (Ahmed, 2026-12-19): navy/cyan/orange
// geometric triangles, double frame, seal, academic supervisor signature,
// serial number top corner + QR verification.
const NAVY = "#082d78", BLUE = "#0878c9", CYAN = "#12b9ce", OR = "#f07812";

function triangles(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flipX: boolean, flipY: boolean) {
  const polys: [string, number[][]][] = [
    [NAVY, [[100,0],[100,52],[48,0]]], [BLUE, [[48,0],[100,52],[70,60]]],
    [CYAN, [[48,0],[70,60],[24,0]]], [OR, [[100,52],[100,80],[70,60]]],
    ["#f9a23a", [[70,60],[100,80],[82,90]]],
  ];
  ctx.save(); ctx.translate(x, y); ctx.scale((flipX?-1:1)*s/100, (flipY?-1:1)*s/100);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
  for (const [fill, pts] of polys) {
    ctx.beginPath(); pts.forEach(([px,py],i)=> i?ctx.lineTo(px,py):ctx.moveTo(px,py));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export async function generateCertificatePDF(data: CertificateData): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  if (typeof document !== "undefined" && "fonts" in document) {
    try { await document.fonts.ready; } catch { /* continue */ }
  }
  const CW = 2480, CH = 1754;
  const canvas = document.createElement("canvas");
  canvas.width = CW; canvas.height = CH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return doc;

  const bg = ctx.createRadialGradient(CW/2, CH*0.45, 200, CW/2, CH*0.45, CW*0.75);
  bg.addColorStop(0, "#ffffff"); bg.addColorStop(1, "#f3f8ff");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, CW, CH);
  ctx.strokeStyle = NAVY; ctx.lineWidth = 7; ctx.strokeRect(45, 45, CW-90, CH-90);
  ctx.strokeStyle = OR; ctx.lineWidth = 2.5; ctx.strokeRect(65, 65, CW-130, CH-130);
  triangles(ctx, CW-45, 45, 590, true, false);
  triangles(ctx, 45, CH-45, 590, false, true);

  // Serial (verification number)
  ctx.direction = "rtl"; ctx.textAlign = "right";
  ctx.fillStyle = "#61728d"; ctx.font = "600 30px 'Cairo', sans-serif";
  ctx.fillText("رقم الشهادة", CW-160, 140);
  ctx.direction = "ltr"; ctx.fillStyle = NAVY; ctx.font = "800 34px 'Cairo', sans-serif";
  ctx.fillText(data.verificationCode, CW-160, 185);

  const logo = (await loadImage("/logo.png")) || (await loadImage("/certificate-logo.jpg"));
  if (logo) ctx.drawImage(logo, CW/2-150, 105, 300, 300);

  ctx.textAlign = "center"; ctx.direction = "rtl";
  ctx.fillStyle = OR; ctx.font = "700 32px 'Cairo', sans-serif";
  ctx.fillText("تقديراً للتميز والإنجاز العلمي", CW/2, 460);
  ctx.fillStyle = NAVY; ctx.font = "700 150px 'Amiri', 'Cairo', serif";
  ctx.fillText("شهادة إتمام", CW/2, 620);
  ctx.strokeStyle = CYAN; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(CW/2-420, 665); ctx.lineTo(CW/2-40, 665);
  ctx.moveTo(CW/2+40, 665); ctx.lineTo(CW/2+420, 665); ctx.stroke();
  ctx.save(); ctx.translate(CW/2, 665); ctx.rotate(Math.PI/4);
  ctx.fillStyle = OR; ctx.fillRect(-14,-14,28,28); ctx.restore();

  ctx.fillStyle = "#61728d"; ctx.font = "500 42px 'Cairo', sans-serif";
  ctx.fillText("تشهد منصة معلوم بأن", CW/2, 745);
  ctx.fillStyle = NAVY; ctx.font = "700 120px 'Amiri', 'Cairo', serif";
  ctx.fillText(data.studentName || "طالب معلوم", CW/2, 885);
  const grad = ctx.createLinearGradient(CW/2-700, 0, CW/2+700, 0);
  grad.addColorStop(0, "transparent"); grad.addColorStop(.5, OR); grad.addColorStop(1, "transparent");
  ctx.strokeStyle = grad; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(CW/2-700, 925); ctx.lineTo(CW/2+700, 925); ctx.stroke();

  ctx.fillStyle = "#3a4f73"; ctx.font = "500 38px 'Cairo', sans-serif";
  ctx.fillText("قد أتمّ بنجاح متطلبات البرنامج التدريبي، وأظهر التزاماً ومشاركة فاعلة", CW/2, 1000);
  ctx.fillText("ورغبة جادة في اكتساب المعرفة وتطوير المهارات", CW/2, 1055);
  ctx.fillStyle = BLUE; ctx.font = "700 76px 'Amiri', 'Cairo', serif";
  const lines = wrapArabicText(ctx, data.courseTitle, CW-700).slice(0,2);
  lines.forEach((l,i)=> ctx.fillText(`◆ ${l} ◆`, CW/2, 1165+i*85));

  const y0 = lines.length>1 ? 1330 : 1250;
  const cells: [string,string,string][] = [
    ["مدة البرنامج", data.durationMinutes ? `${Math.round(data.durationMinutes/60*10)/10} ساعة تدريبية` : "—— ساعة تدريبية", CYAN],
    ["تاريخ الإصدار", formatArabicDate(data.issuedAt), OR],
    ["التقدير", typeof data.quizScore === "number" ? `اجتياز بنجاح ${data.quizScore}%` : "اجتياز بنجاح", NAVY],
  ];
  cells.forEach(([label, value, color], i) => {
    const x = CW/2 + (1-i)*470 - 215;
    ctx.fillStyle = "#f6faff"; ctx.strokeStyle = "#d7e2f2"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y0, 430, 120, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color; ctx.fillRect(x, y0, 430, 8);
    ctx.fillStyle = "#61728d"; ctx.font = "600 30px 'Cairo', sans-serif";
    ctx.fillText(label, x+215, y0+48);
    ctx.fillStyle = NAVY; ctx.font = "800 36px 'Cairo', sans-serif";
    ctx.fillText(value, x+215, y0+95);
  });

  // Signature (left, as design)
  ctx.fillStyle = OR; ctx.font = "700 34px 'Cairo', sans-serif";
  ctx.fillText("المشرف الأكاديمي", 430, CH-215);
  ctx.fillStyle = NAVY; ctx.font = "700 64px 'Amiri', 'Cairo', serif";
  ctx.fillText("أحمد ماهر عثمان", 430, CH-140);
  ctx.strokeStyle = "#8a9bb8"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(200, CH-115); ctx.lineTo(660, CH-115); ctx.stroke();

  // Seal (center)
  const sx = CW/2, sy = CH-185;
  ctx.beginPath(); ctx.arc(sx, sy, 125, 0, Math.PI*2); ctx.fillStyle = BLUE; ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy, 108, 0, Math.PI*2); ctx.fillStyle = "#fff"; ctx.fill();
  ctx.strokeStyle = OR; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = NAVY; ctx.font = "800 30px 'Cairo', sans-serif";
  ctx.fillText("منصة معلوم", sx, sy-28);
  ctx.fillStyle = OR; ctx.font = "700 26px 'Cairo', sans-serif";
  ctx.fillText("اكتشف • طوّر • تواصل", sx, sy+18);
  ctx.fillStyle = NAVY; ctx.font = "700 24px 'Cairo', sans-serif";
  ctx.fillText("شهادة معتمدة", sx, sy+58);

  // QR verification (right)
  try {
    const { default: QRCode } = await import("qrcode");
    const url = await QRCode.toDataURL(verifyUrl(data.verificationCode), { width: 220, margin: 1, color: { dark: NAVY, light: "#ffffff" } });
    const img = await loadImage(url);
    if (img) {
      // White backing card so the QR stays clearly visible/scannable
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#d7e2f2"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(CW-415, CH-405, 300, 300, 18); ctx.fill(); ctx.stroke();
      ctx.drawImage(img, CW-390, CH-380, 250, 250);
    }
  } catch { /* silent */ }
  ctx.fillStyle = NAVY; ctx.font = "800 28px 'Cairo', sans-serif";
  ctx.fillText("امسح للتحقق من الشهادة", CW-265, CH-72);
  ctx.direction = "ltr"; ctx.fillStyle = "#61728d"; ctx.font = "600 22px 'Cairo', sans-serif";
  ctx.fillText(data.verificationCode, CW-265, CH-42);

  doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, W, H);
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
