import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

interface InstallAppButtonProps {
  variant?: "compact" | "full";
  className?: string;
}

export function InstallAppButton({ variant = "compact", className = "" }: InstallAppButtonProps) {
  const { t } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || Boolean(nav.standalone);
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent || "";
    setIsIos(/iPhone|iPad|iPod/i.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowHelpModal(false);
      toast.success("تم تثبيت تطبيق معلوم بنجاح!");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }

    setShowHelpModal(true);
  };

  return (
    <>
      {variant === "full" ? (
        <Button
          type="button"
          onClick={() => void handleInstallClick()}
          className={`w-full justify-center gap-2 rounded-xl bg-[linear-gradient(120deg,#102F78_0%,#087BC0_45%,#13B9CE_75%,#F28A13_115%)] text-white shadow-md shadow-[#087BC0]/30 hover:brightness-110 border-0 font-bold ${className}`}
        >
          <Smartphone className="h-4 w-4" />
          <span>{t("install.full")}</span>
        </Button>
      ) : (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          title={t("install.full")}
          aria-label={t("install.full")}
          className={`inline-flex items-center gap-1.5 rounded-xl bg-[linear-gradient(120deg,#102F78_0%,#087BC0_45%,#13B9CE_75%,#F28A13_115%)] px-3 h-9 text-xs font-bold text-white shadow-md shadow-[#087BC0]/30 hover:brightness-110 active:scale-95 transition-all ${className}`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">{t("install.compact")}</span>
          <span className="sm:hidden">{t("install.short")}</span>
        </button>
      )}

      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-sm">تثبيت تطبيق معلوم</h3>
                  <p className="text-xs text-muted-foreground">وصول سريع من شاشة الجوال الرئيسية</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2.5 rounded-xl bg-muted/50 p-3.5 text-xs text-foreground/90 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    1
                  </span>
                  <span>
                    اضغط على أيقونة <strong>المشاركة</strong> <Share className="inline h-3.5 w-3.5 mx-0.5 text-primary" /> في شريط المتصفح بالأسفل.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    2
                  </span>
                  <span>
                    مرّر للأسفل واختر <strong>«إضافة إلى الشاشة الرئيسية»</strong> (Add to Home Screen).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    3
                  </span>
                  <span>اضغط <strong>«إضافة»</strong> وسيظهر التطبيق على شاشة جوالك.</span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 rounded-xl bg-muted/50 p-3.5 text-xs text-foreground/90 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    1
                  </span>
                  <span>افتح قائمة المتصفح (<strong>⋮</strong>) في أعلى الشاشة.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    2
                  </span>
                  <span>
                    اختر <strong>«تثبيت التطبيق»</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.
                  </span>
                </li>
              </ol>
            )}

            <Button type="button" variant="hero" className="w-full rounded-xl" onClick={() => setShowHelpModal(false)}>
              حسناً، فهمت
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
