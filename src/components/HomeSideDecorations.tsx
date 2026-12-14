/**
 * Subtle decorative side-margin shapes in Ma3lum's brand colors (Royal Blue, Sky Blue, Warm Orange)
 * displayed on wide screens (xl+) where side margins are visible.
 */
export function HomeSideDecorations() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-y-0 inset-x-0 z-10 hidden overflow-hidden select-none transform-gpu xl:block"
    >
      {/* RIGHT SIDE MARGIN DECORATIONS */}
      <div className="absolute right-3 top-28 flex flex-col items-center gap-24 2xl:right-6">
        {/* Dot Grid 1 (Royal Blue & Amber) */}
        <svg width="72" height="96" viewBox="0 0 72 96" fill="none" className="opacity-45 dark:opacity-30">
          {[0, 18, 36, 54].map((x, xi) =>
            [0, 18, 36, 54, 72].map((y, yi) => (
              <circle
                key={`r1-${xi}-${yi}`}
                cx={x + 9}
                cy={y + 9}
                r={(xi + yi) % 3 === 0 ? 3.2 : 2.2}
                fill={(xi + yi) % 4 === 0 ? "#F59E0B" : xi % 2 === 0 ? "#0B3B91" : "#38BDF8"}
              />
            ))
          )}
        </svg>

        {/* Orbital Ring + Spark */}
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none" className="opacity-40 dark:opacity-30">
          <circle cx="32" cy="32" r="24" stroke="#0B3B91" strokeWidth="2" strokeDasharray="6 6" />
          <circle cx="32" cy="32" r="13" stroke="#F59E0B" strokeWidth="2" strokeOpacity="0.8" />
          <circle cx="52" cy="18" r="4" fill="#38BDF8" />
          <circle cx="14" cy="48" r="3" fill="#F59E0B" />
        </svg>

        {/* Rising Brand Arcs (inspired by Ma3lum logo) */}
        <svg width="68" height="84" viewBox="0 0 68 84" fill="none" className="opacity-35 dark:opacity-25">
          <path d="M10 68 C22 40, 42 28, 58 14" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M46 12 L60 12 L58 26" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 78 C28 54, 44 44, 58 34" stroke="#0B3B91" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 6" />
        </svg>

        {/* Dot Cluster 2 */}
        <svg width="56" height="72" viewBox="0 0 56 72" fill="none" className="opacity-40 dark:opacity-25">
          {[0, 16, 32].map((x, xi) =>
            [0, 16, 32, 48].map((y, yi) => (
              <circle
                key={`r2-${xi}-${yi}`}
                cx={x + 8}
                cy={y + 8}
                r={2.5}
                fill={(xi + yi) % 2 === 0 ? "#38BDF8" : "#F59E0B"}
              />
            ))
          )}
        </svg>
      </div>

      {/* LEFT SIDE MARGIN DECORATIONS */}
      <div className="absolute left-3 top-36 flex flex-col items-center gap-24 2xl:left-6">
        {/* Soft Ring + Dots */}
        <svg width="68" height="68" viewBox="0 0 68 68" fill="none" className="opacity-40 dark:opacity-30">
          <circle cx="34" cy="34" r="22" stroke="#38BDF8" strokeWidth="2.2" />
          <circle cx="34" cy="34" r="9" fill="#0B3B91" fillOpacity="0.22" />
          <circle cx="14" cy="18" r="4" fill="#F59E0B" />
          <circle cx="54" cy="50" r="3" fill="#0B3B91" />
        </svg>

        {/* Dot Grid Left (Sky Blue & Orange) */}
        <svg width="72" height="96" viewBox="0 0 72 96" fill="none" className="opacity-45 dark:opacity-30">
          {[0, 18, 36, 54].map((x, xi) =>
            [0, 18, 36, 54, 72].map((y, yi) => (
              <circle
                key={`l1-${xi}-${yi}`}
                cx={x + 9}
                cy={y + 9}
                r={(xi + yi) % 3 === 0 ? 3.2 : 2.2}
                fill={(xi + yi) % 5 === 0 ? "#F59E0B" : (xi + yi) % 2 === 0 ? "#0B3B91" : "#38BDF8"}
              />
            ))
          )}
        </svg>

        {/* Minimal Sparkle + Geometric Diamond */}
        <svg width="58" height="68" viewBox="0 0 58 68" fill="none" className="opacity-40 dark:opacity-30">
          <path
            d="M29 6 L33 20 L47 24 L33 28 L29 42 L25 28 L11 24 L25 20 Z"
            fill="#F59E0B"
            fillOpacity="0.65"
          />
          <rect
            x="22"
            y="46"
            width="14"
            height="14"
            rx="3"
            transform="rotate(45 29 53)"
            stroke="#0B3B91"
            strokeWidth="2.2"
          />
        </svg>

        {/* Curved Wave Accent */}
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none" className="opacity-35 dark:opacity-25">
          <path d="M8 46 Q24 18 56 26" stroke="#0B3B91" strokeWidth="3" strokeLinecap="round" />
          <path d="M12 56 Q28 32 54 38" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
