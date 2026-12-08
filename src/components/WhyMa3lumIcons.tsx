import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/** Realistic 3D-styled video player icon for educational videos. */
export function RealisticVideoIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="vid-bg" x1="6" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="vid-shine" x1="8" y1="8" x2="26" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="4" y="9" width="40" height="30" rx="8" fill="url(#vid-bg)" />
      <rect x="4" y="9" width="40" height="30" rx="8" fill="url(#vid-shine)" />
      <rect x="4.75" y="9.75" width="38.5" height="28.5" rx="7.25" stroke="#93C5FD" strokeOpacity="0.45" strokeWidth="1.5" />
      {/* Play triangle with subtle shadow */}
      <path d="M20.5 18.2C20.5 17.1 21.7 16.4 22.6 17L30.8 22.3C31.6 22.8 31.6 24 30.8 24.5L22.6 29.8C21.7 30.4 20.5 29.7 20.5 28.6V18.2Z" fill="#0F172A" fillOpacity="0.2" transform="translate(0,1.2)" />
      <path d="M20.5 18.2C20.5 17.1 21.7 16.4 22.6 17L30.8 22.3C31.6 22.8 31.6 24 30.8 24.5L22.6 29.8C21.7 30.4 20.5 29.7 20.5 28.6V18.2Z" fill="#FFFFFF" />
      {/* Progress bar */}
      <rect x="10" y="33" width="28" height="2.4" rx="1.2" fill="#FFFFFF" fillOpacity="0.28" />
      <rect x="10" y="33" width="15" height="2.4" rx="1.2" fill="#FBBF24" />
      <circle cx="25" cy="34.2" r="2" fill="#FFFFFF" />
    </svg>
  );
}

/** Realistic clipboard & emerald checkmark icon for interactive quizzes. */
export function RealisticQuizIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="quiz-board" x1="10" y1="8" x2="36" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id="quiz-clip" x1="17" y1="4" x2="31" y2="11" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id="quiz-badge" x1="25" y1="25" x2="43" y2="43" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="9" y="8" width="28" height="34" rx="5" fill="url(#quiz-board)" stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="17" y="5" width="12" height="5.5" rx="2.5" fill="url(#quiz-clip)" />
      <circle cx="23" cy="7.5" r="1.2" fill="#E2E8F0" />
      {/* Quiz lines */}
      <rect x="14" y="16" width="14" height="2.8" rx="1.4" fill="#94A3B8" />
      <rect x="14" y="22.5" width="18" height="2.8" rx="1.4" fill="#94A3B8" />
      <rect x="14" y="29" width="10" height="2.8" rx="1.4" fill="#CBD5E1" />
      {/* 3D Emerald Check Badge */}
      <circle cx="34" cy="34" r="9.5" fill="#064E3B" fillOpacity="0.18" transform="translate(0,1)" />
      <circle cx="34" cy="34" r="9.5" fill="url(#quiz-badge)" stroke="#FFFFFF" strokeWidth="1.8" />
      <path d="M29.8 34.2L32.6 37L38.4 31.2" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Realistic golden medal & ribbon icon for certificates. */
export function RealisticCertificateIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="cert-ribbon-l" x1="15" y1="26" x2="21" y2="43" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E40AF" />
        </linearGradient>
        <linearGradient id="cert-ribbon-r" x1="27" y1="26" x2="33" y2="43" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="cert-gold" x1="13" y1="7" x2="35" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      {/* Ribbons */}
      <path d="M17 26L14 42L20 38.5L24 42V27H17Z" fill="url(#cert-ribbon-l)" />
      <path d="M31 26L34 42L28 38.5L24 42V27H31Z" fill="url(#cert-ribbon-r)" />
      {/* Medal outer */}
      <circle cx="24" cy="19" r="13" fill="#B45309" fillOpacity="0.22" transform="translate(0,1.2)" />
      <circle cx="24" cy="19" r="13" fill="url(#cert-gold)" stroke="#FEF08A" strokeWidth="1.5" />
      <circle cx="24" cy="19" r="9.5" stroke="#B45309" strokeOpacity="0.35" strokeWidth="1.2" fill="#FFFBEB" fillOpacity="0.18" />
      {/* Star */}
      <path d="M24 12.2L26.1 16.4L30.7 17.1L27.3 20.3L28.1 24.9L24 22.7L19.9 24.9L20.7 20.3L17.3 17.1L21.9 16.4L24 12.2Z" fill="#FFFFFF" />
    </svg>
  );
}

/** Realistic layered avatars icon for learning community. */
export function RealisticCommunityIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="comm-back" x1="28" y1="12" x2="40" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="comm-front" x1="10" y1="10" x2="28" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
      </defs>
      {/* Secondary user */}
      <circle cx="32.5" cy="16.5" r="5" fill="url(#comm-back)" />
      <path d="M24.5 34.5C24.5 29.8 28.1 26 32.5 26C36.9 26 40.5 29.8 40.5 34.5V36.5C40.5 37.6 39.6 38.5 38.5 38.5H26.5C25.4 38.5 24.5 37.6 24.5 36.5V34.5Z" fill="url(#comm-back)" />
      {/* Primary user */}
      <circle cx="19" cy="15.5" r="6.2" fill="url(#comm-front)" stroke="#FFFFFF" strokeWidth="1.6" />
      <path d="M7.5 36.5C7.5 30.5 12.6 25.5 19 25.5C25.4 25.5 30.5 30.5 30.5 36.5V38.5C30.5 39.6 29.6 40.5 28.5 40.5H9.5C8.4 40.5 7.5 39.6 7.5 38.5V36.5Z" fill="url(#comm-front)" stroke="#FFFFFF" strokeWidth="1.6" />
      {/* Chat accent dot */}
      <circle cx="37" cy="11" r="4" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.4" />
    </svg>
  );
}

/** Realistic sleek smartphone icon for mobile compatibility. */
export function RealisticMobileIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="mob-body" x1="13" y1="5" x2="35" y2="43" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="mob-screen" x1="16" y1="9" x2="32" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect x="13" y="5" width="22" height="38" rx="5.5" fill="url(#mob-body)" stroke="#475569" strokeWidth="1.2" />
      <rect x="15.5" y="9" width="17" height="28.5" rx="3" fill="url(#mob-screen)" />
      {/* Dynamic island */}
      <rect x="20.5" y="6.6" width="7" height="1.4" rx="0.7" fill="#64748B" />
      {/* Mini lesson UI inside screen */}
      <rect x="17.5" y="13" width="13" height="8" rx="2" fill="#FFFFFF" fillOpacity="0.92" />
      <path d="M22.8 15.2L26.2 17L22.8 18.8V15.2Z" fill="#2563EB" />
      <rect x="17.5" y="23.5" width="10" height="2.2" rx="1.1" fill="#FFFFFF" fillOpacity="0.85" />
      <rect x="17.5" y="27.5" width="13" height="2" rx="1" fill="#FFFFFF" fillOpacity="0.45" />
      <rect x="17.5" y="31.5" width="8" height="2" rx="1" fill="#FBBF24" />
      {/* Home indicator */}
      <rect x="20" y="39.5" width="8" height="1.6" rx="0.8" fill="#64748B" />
    </svg>
  );
}

/** Realistic 3D target & dart icon for structured step-by-step learning. */
export function RealisticTargetIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="tgt-outer" x1="8" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <linearGradient id="tgt-gold" x1="28" y1="6" x2="42" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      {/* Concentric target rings */}
      <circle cx="22.5" cy="25.5" r="16.5" fill="#9F1239" fillOpacity="0.16" transform="translate(0,1)" />
      <circle cx="22.5" cy="25.5" r="16.5" fill="url(#tgt-outer)" />
      <circle cx="22.5" cy="25.5" r="11.5" fill="#FFFFFF" />
      <circle cx="22.5" cy="25.5" r="6.8" fill="url(#tgt-outer)" />
      <circle cx="22.5" cy="25.5" r="2.8" fill="#FFFFFF" />
      {/* Dart shaft & flights */}
      <path d="M23.5 24.5L37.5 10.5" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M35.5 12.5L36 6.5L40.5 7.5L39.5 12L42.5 12.5L37.5 14.5L35.5 12.5Z" fill="url(#tgt-gold)" />
    </svg>
  );
}
