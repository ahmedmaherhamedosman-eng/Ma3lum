type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  variant?: "default" | "onDark";
  showText?: boolean;
  subtitle?: string;
  className?: string;
};

const sizeMap = {
  sm: {
    box: "h-10 w-10 rounded-xl p-1.5",
    title: "text-lg",
    subtitle: "text-[11px]",
  },
  md: {
    box: "h-11 w-11 rounded-2xl p-1.5",
    title: "text-xl",
    subtitle: "text-xs",
  },
  lg: {
    box: "h-14 w-14 rounded-2xl p-2",
    title: "text-2xl",
    subtitle: "text-xs",
  },
} as const;

export function BrandLogo({
  size = "md",
  variant = "default",
  showText = true,
  subtitle,
  className = "",
}: BrandLogoProps) {
  const s = sizeMap[size];
  const isDark = variant === "onDark";

  return (
    <span className={`inline-flex items-center gap-3 group ${className}`}>
      <span
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-white transition-transform duration-300 group-hover:scale-105 ${s.box} ${
          isDark
            ? "shadow-lg shadow-black/20 ring-1 ring-white/30"
            : "shadow-sm ring-1 ring-primary/15"
        }`}
      >
        <img
          src="https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w128"
          alt="شعار منصة معلوم"
          width={128}
          height={128}
          decoding="async"
          className="h-full w-full object-contain"
        />
      </span>

      {showText && (
        <span className="flex flex-col leading-tight">
          <span
            className={`font-extrabold tracking-tight ${s.title} ${
              isDark ? "text-white" : "text-foreground"
            }`}
          >
            معلوم
          </span>
          {subtitle && (
            <span
              className={`font-medium mt-0.5 ${s.subtitle} ${
                isDark ? "text-white/75" : "text-muted-foreground"
              }`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
