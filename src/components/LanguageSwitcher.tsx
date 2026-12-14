import { Check } from "lucide-react";
import { GlobeIcon } from "@/components/HeaderIcons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useTranslation, type Language } from "@/lib/i18n";

const LANGUAGES: Array<{ code: Language; short: string; label: string; flag: string }> = [
  { code: "ar", short: "ع", label: "العربية", flag: "🇸🇦" },
  { code: "en", short: "EN", label: "English", flag: "🇬🇧" },
  { code: "fr", short: "FR", label: "Français", flag: "🇫🇷" },
];

export function LanguageSwitcher({ showLabel = false }: { showLabel?: boolean }) {
  const { lang, setLang, t } = useTranslation();
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={t("lang.select")}
          title={t("lang.select")}
          className="h-9 gap-1.5 rounded-[11px] border-violet-300/60 dark:border-violet-500/40 bg-gradient-to-b from-violet-50 to-sky-50 dark:from-violet-950/60 dark:to-sky-950/60 text-slate-700 dark:text-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-95 transition-all ps-1 pe-2.5 font-semibold"
        >
          <GlobeIcon className="h-7 w-7 shrink-0" />
          <span className="text-xs font-bold">{showLabel ? current.label : current.short}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-1"
      >
        {LANGUAGES.map((item) => {
          const active = item.code === lang;
          return (
            <DropdownMenuItem
              key={item.code}
              onClick={() => setLang(item.code)}
              className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 cursor-pointer text-sm ${
                active
                  ? "bg-primary/10 text-primary font-bold"
                  : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <span className="flex items-center gap-2">
                <span>{item.flag}</span>
                <span>{item.label}</span>
              </span>
              {active && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
