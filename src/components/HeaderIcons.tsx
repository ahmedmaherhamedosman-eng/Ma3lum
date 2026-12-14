/**
 * Colorful, glossy "3D chip" header icons (chat / search / bell / cart / globe / admin).
 * Pure inline SVG + CSS gradients — no extra libraries. Each icon is a
 * rounded squircle with a Ma3lum-palette gradient, a top gloss highlight,
 * a soft colored shadow and a white filled glyph, so the set reads as one
 * realistic, dimensional family in both light and dark mode.
 */

type IconProps = { className?: string };

function Chip({
  id,
  from,
  to,
  shadow,
  className,
  children,
}: {
  id: string;
  from: string;
  to: string;
  shadow: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={className ?? "h-9 w-9"}
      aria-hidden="true"
      focusable="false"
      style={{ filter: `drop-shadow(0 3px 5px ${shadow})` }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
        <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="34" height="34" rx="11" fill={`url(#${id})`} />
      <rect x="1" y="1" width="34" height="34" rx="11" fill={`url(#${id}-gloss)`} />
      <rect
        x="1.75"
        y="1.75"
        width="32.5"
        height="32.5"
        rx="10.25"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      {children}
    </svg>
  );
}

const glyph = {
  fill: "#fff",
  stroke: "rgba(8,47,90,0.18)",
  strokeWidth: 0.6,
} as const;

/** Chat bubble with typing dots — cyan → Ma3lum blue. */
export function ChatIcon({ className }: IconProps) {
  return (
    <Chip id="hi-chat" from="#22d3ee" to="#087BC0" shadow="rgba(8,123,192,.45)" className={className}>
      <path
        {...glyph}
        d="M18 8.5c5.2 0 9.5 3.6 9.5 8.1 0 4.5-4.3 8.1-9.5 8.1-1 0-2-.14-2.9-.4L10 27.6l1.1-3.9C9.4 22.2 8.5 19.5 8.5 16.6 8.5 12.1 12.8 8.5 18 8.5Z"
      />
      <circle cx="13.2" cy="16.6" r="1.55" fill="#087BC0" />
      <circle cx="18" cy="16.6" r="1.55" fill="#0ea5c9" />
      <circle cx="22.8" cy="16.6" r="1.55" fill="#13B9CE" />
    </Chip>
  );
}

/** Magnifier — Ma3lum navy → blue with a glassy lens. */
export function SearchIcon({ className }: IconProps) {
  return (
    <Chip id="hi-search" from="#2f6fe4" to="#102F78" shadow="rgba(16,47,120,.45)" className={className}>
      <circle cx="16" cy="16" r="6.4" fill="#bfe9ff" fillOpacity="0.9" />
      <circle cx="16" cy="16" r="6.4" fill="none" stroke="#fff" strokeWidth="2.6" />
      <path d="M13.2 12.6a3.6 3.6 0 0 1 2.6-1.7" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      <path d="m20.9 20.9 5 5" stroke="#F28A13" strokeWidth="3.4" strokeLinecap="round" />
      <path d="m20.9 20.9 5 5" stroke="#ffb35c" strokeWidth="1.4" strokeLinecap="round" />
    </Chip>
  );
}

/** Golden bell — amber → Ma3lum orange. */
export function BellIcon({ className }: IconProps) {
  return (
    <Chip id="hi-bell" from="#fbbf24" to="#F28A13" shadow="rgba(242,138,19,.5)" className={className}>
      <path
        {...glyph}
        d="M18 7.2a1.9 1.9 0 0 1 1.9 1.9v.7c3.2 1 5.3 3.9 5.3 7.5 0 2.6.7 4.4 1.9 5.9.3.4 0 1-.5 1H9.4c-.5 0-.8-.6-.5-1 1.2-1.5 1.9-3.3 1.9-5.9 0-3.6 2.1-6.5 5.3-7.5v-.7A1.9 1.9 0 0 1 18 7.2Z"
      />
      <path d="M14.6 26.4a3.6 3.6 0 0 0 6.8 0Z" fill="#fff3d6" stroke="rgba(146,64,14,.25)" strokeWidth="0.6" />
      <path d="M13.4 13.2c.7-1.5 1.9-2.6 3.4-3.1" fill="none" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
    </Chip>
  );
}

/** Shopping cart — emerald → teal with orange wheels. */
export function CartIcon({ className }: IconProps) {
  return (
    <Chip id="hi-cart" from="#34d399" to="#0d9488" shadow="rgba(13,148,136,.45)" className={className}>
      <path
        {...glyph}
        d="M7.6 8.6h2.5l.7 3h16.4c.6 0 1 .6.8 1.2l-1.9 7.4a2.4 2.4 0 0 1-2.3 1.8H13a2.4 2.4 0 0 1-2.3-1.8L8.6 11.4H7.6a1.4 1.4 0 1 1 0-2.8Z"
      />
      <path d="M12.4 14.2h13.2M13.4 17.8h11.4" stroke="#0d9488" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="14" cy="26.6" r="2.1" fill="#F28A13" stroke="#fff" strokeWidth="1" />
      <circle cx="23.6" cy="26.6" r="2.1" fill="#F28A13" stroke="#fff" strokeWidth="1" />
    </Chip>
  );
}

/** Globe — violet → cyan with green continents feel. */
export function GlobeIcon({ className }: IconProps) {
  return (
    <Chip id="hi-globe" from="#8b5cf6" to="#087BC0" shadow="rgba(99,102,241,.45)" className={className}>
      <circle cx="18" cy="18" r="9.6" fill="#38bdf8" />
      <path
        d="M11.5 13.2c1.8-1 4-.6 4.7.8.6 1.2-.4 2.2-1.7 2.4-1.5.2-3.4-.6-3.7-1.8-.1-.6.2-1.1.7-1.4Zm11.7 6.6c1.4.4 2.3 1.5 2.1 2.8-.2 1.5-1.7 2.4-3.1 1.9-1.3-.4-1.9-1.8-1.4-3 .5-1.3 1.5-2 2.4-1.7Zm-8.9 5.9c1.2-.3 2.4.5 2.5 1.6.1 1.1-1 1.9-2.1 1.7-1-.2-1.7-1.2-1.5-2.2.1-.6.5-1 1.1-1.1Z"
        fill="#34d399"
      />
      <ellipse cx="18" cy="18" rx="4.4" ry="9.6" fill="none" stroke="#e0f2fe" strokeWidth="1.3" />
      <path d="M8.6 14.6h18.8M8.6 21.4h18.8" stroke="#e0f2fe" strokeWidth="1.3" />
      <circle cx="18" cy="18" r="9.6" fill="none" stroke="#fff" strokeWidth="1.6" />
      <path d="M12.8 11.4a7.5 7.5 0 0 1 3-1.9" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </Chip>
  );
}

/** Admin shield — Ma3lum navy → cyan, white shield, orange check + crown dot. */
export function AdminIcon({ className }: IconProps) {
  return (
    <Chip id="hi-admin" from="#13B9CE" to="#102F78" shadow="rgba(16,47,120,.5)" className={className}>
      <path
        {...glyph}
        d="M18 6.2 26.6 9v7.2c0 5.6-3.6 9.9-8.6 12.3-5-2.4-8.6-6.7-8.6-12.3V9Z"
      />
      <path
        d="M18 8.7 24.4 10.8v5.4c0 4.3-2.6 7.7-6.4 9.6-3.8-1.9-6.4-5.3-6.4-9.6v-5.4Z"
        fill="#e8f6ff"
      />
      <path
        d="m14.2 17.6 2.7 2.7 5-5.4"
        fill="none"
        stroke="#F28A13"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m14.2 17.6 2.7 2.7 5-5.4"
        fill="none"
        stroke="#ffb35c"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="11.4" r="1.25" fill="#F28A13" stroke="#fff" strokeWidth="0.7" />
    </Chip>
  );
}
