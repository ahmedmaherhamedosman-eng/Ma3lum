/**
 * Static, lightweight decorative accents that fill the homepage's white
 * space in Ma3lum's identity (navy #102F78, blue #087BC0, cyan #13B9CE,
 * orange #F28A13). Pure SVG/CSS gradients — no animation, no images,
 * pointer-events-none, aria-hidden.
 */

export function SectionDecor({ variant = "dots" }: { variant?: "dots" | "rings" | "wave" }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* soft brand glows */}
      <div className="absolute -top-24 -start-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(19,185,206,0.14)_0%,transparent_70%)]" />
      <div className="absolute -bottom-28 -end-20 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(242,138,19,0.13)_0%,transparent_70%)]" />
      <div className="absolute top-1/3 end-1/4 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(8,123,192,0.10)_0%,transparent_70%)]" />

      {variant === "dots" && (
        <>
          <svg className="absolute top-8 start-6 opacity-50 dark:opacity-30" width="110" height="70" viewBox="0 0 110 70" fill="none">
            {[0, 22, 44, 66, 88].map((x, xi) =>
              [0, 22, 44].map((y, yi) => (
                <circle key={`${xi}-${yi}`} cx={x + 8} cy={y + 8} r={(xi + yi) % 3 === 0 ? 3.4 : 2.3}
                  fill={(xi + yi) % 4 === 0 ? "#F28A13" : xi % 2 ? "#13B9CE" : "#087BC0"} />
              )),
            )}
          </svg>
          <svg className="absolute bottom-10 end-8 opacity-45 dark:opacity-30" width="84" height="84" viewBox="0 0 84 84" fill="none">
            <circle cx="42" cy="42" r="30" stroke="#087BC0" strokeWidth="2" strokeDasharray="6 7" />
            <circle cx="42" cy="42" r="16" stroke="#F28A13" strokeWidth="2" />
            <circle cx="42" cy="42" r="5" fill="#13B9CE" />
            <circle cx="70" cy="20" r="4" fill="#F28A13" />
          </svg>
        </>
      )}

      {variant === "rings" && (
        <>
          <svg className="absolute -top-10 end-10 opacity-40 dark:opacity-25" width="150" height="150" viewBox="0 0 150 150" fill="none">
            <circle cx="75" cy="75" r="62" stroke="#13B9CE" strokeWidth="1.6" />
            <circle cx="75" cy="75" r="44" stroke="#087BC0" strokeWidth="1.6" strokeDasharray="5 7" />
            <circle cx="75" cy="75" r="26" stroke="#F28A13" strokeWidth="1.6" />
            <circle cx="75" cy="13" r="5" fill="#F28A13" />
            <circle cx="119" cy="106" r="4" fill="#087BC0" />
          </svg>
          <svg className="absolute bottom-8 start-8 opacity-50 dark:opacity-30" width="96" height="56" viewBox="0 0 96 56" fill="none">
            <path d="M6 44 Q30 10 58 24 T92 16" stroke="#087BC0" strokeWidth="3" strokeLinecap="round" />
            <path d="M6 54 Q34 24 62 34 T92 28" stroke="#F28A13" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 6" />
          </svg>
        </>
      )}

      {variant === "wave" && (
        <>
          <svg className="absolute top-0 inset-x-0 w-full opacity-60 dark:opacity-35" height="54" viewBox="0 0 1440 54" preserveAspectRatio="none" fill="none">
            <path d="M0 34 Q240 4 480 26 T960 22 T1440 30 V0 H0 Z" fill="rgba(19,185,206,0.10)" />
            <path d="M0 44 Q260 14 520 34 T1040 30 T1440 40" stroke="#F28A13" strokeOpacity="0.45" strokeWidth="2.4" fill="none" />
          </svg>
          <svg className="absolute bottom-10 start-10 opacity-45 dark:opacity-30" width="70" height="70" viewBox="0 0 70 70" fill="none">
            <path d="M35 6 L40 26 L60 35 L40 44 L35 64 L30 44 L10 35 L30 26 Z" fill="#F28A13" fillOpacity="0.55" />
            <circle cx="35" cy="35" r="6" fill="#087BC0" />
          </svg>
        </>
      )}

      {/* rising-arrow accent echoing the Ma3lum logo */}
      <svg className="absolute bottom-6 end-6 opacity-35 dark:opacity-25 hidden sm:block" width="76" height="76" viewBox="0 0 76 76" fill="none">
        <path d="M10 62 C26 38 44 26 62 12" stroke="#F28A13" strokeWidth="4" strokeLinecap="round" />
        <path d="M48 10 H64 V26" stroke="#F28A13" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 70 C28 52 42 42 56 34" stroke="#102F78" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="4 6" />
      </svg>
    </div>
  );
}
