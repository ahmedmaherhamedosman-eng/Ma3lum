import { useLocation } from "@tanstack/react-router";
import { WhatsAppIcon } from "@/components/SocialIcons";

const WHATSAPP_NUMBER = "201060990370";

export function WhatsAppButton() {
  const location = useLocation();

  // Hide inside lesson player or quiz runner so it never covers video/quiz controls on mobile
  if (
    location.pathname.includes("/lessons/") ||
    location.pathname.startsWith("/quizzes/")
  ) {
    return null;
  }

  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل معنا عبر واتساب"
      title="تواصل معنا عبر واتساب"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6 left-4 lg:left-6 z-40 flex h-12 w-12 lg:h-14 lg:w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_14px_34px_-8px_rgba(37,211,102,0.55)] transition-all duration-300 active:scale-95 hover:scale-110 hover:bg-[#20BD5A] hover:shadow-[0_18px_40px_-8px_rgba(37,211,102,0.65)]"
    >
      <WhatsAppIcon className="h-7 w-7 lg:h-8 lg:w-8" />
    </a>
  );
}
