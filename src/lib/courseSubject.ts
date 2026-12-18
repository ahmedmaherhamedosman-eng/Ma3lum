export type CourseSubjectKey =
  | "physics"
  | "chemistry"
  | "biology"
  | "math"
  | "english"
  | "chinese"
  | "digital"
  | "arabic"
  | "general";

export interface CourseSubjectTheme {
  key: CourseSubjectKey;
  coverUrl: string;
  badgeText: string;
  accentHex: string;
}

const SUBJECT_RULES: Array<{
  key: CourseSubjectKey;
  keywords: RegExp;
  badgeText: string;
  accentHex: string;
}> = [
  {
    key: "physics",
    keywords: /فيزياء|physics|ميكانيكا|كهرباء|مغناطيس|طاقة|موجات/i,
    badgeText: "فيزياء",
    accentHex: "#0B3B91",
  },
  {
    key: "chemistry",
    keywords: /كيمياء|chemistry|عضوية|تحليلية|تفاعلات|جزيئات/i,
    badgeText: "كيمياء",
    accentHex: "#0E7490",
  },
  {
    key: "biology",
    keywords: /أحياء|احياء|بيئة|biology|ecology|dna|خلايا|وراثة/i,
    badgeText: "أحياء",
    accentHex: "#15803D",
  },
  {
    key: "math",
    keywords: /رياضيات|جبر|هندسة|تفاضل|تكامل|إحصاء|احصاء|math|algebra|calculus|geometry/i,
    badgeText: "رياضيات",
    accentHex: "#1D4ED8",
  },
  {
    key: "english",
    keywords: /إنجليزي|انجليزي|إنجليزية|انجليزية|professional english|english from zero|ielts|toefl|grammar/i,
    badgeText: "English",
    accentHex: "#1E40AF",
  },
  {
    key: "digital",
    keywords: /تحول رقمي|الذكاء الاصطناعي|digital|رقمي/i,
    badgeText: "التحول الرقمي",
    accentHex: "#0369A1",
  },
  {
    key: "arabic",
    keywords: /نور البيان|لغة عربية|اللغة العربية/i,
    badgeText: "اللغة العربية",
    accentHex: "#92400E",
  },
  {
    key: "chinese",
    keywords: /صيني|صينية|chinese|mandarin|hsk/i,
    badgeText: "الصينية",
    accentHex: "#B45309",
  },
];

export function getCourseSubjectTheme(title: string, category?: string): CourseSubjectTheme {
  const haystack = `${title} ${category || ""}`.trim();
  for (const rule of SUBJECT_RULES) {
    if (rule.keywords.test(haystack)) {
      return {
        key: rule.key,
        coverUrl: `/covers/${rule.key}.webp`,
        badgeText: rule.badgeText,
        accentHex: rule.accentHex,
      };
    }
  }
  return {
    key: "general",
    coverUrl: "/covers/general.webp",
    badgeText: "عام",
    accentHex: "#0B3B91",
  };
}

export function resolveCourseCoverUrl(
  title: string,
  category?: string,
  imageUrl?: string | null
): string {
  const trimmed = (imageUrl || "").trim();
  if (trimmed && trimmed !== "/placeholder.svg") {
    return trimmed.replace(/([?&]sz=)w\d+/, "$1w640");
  }
  return getCourseSubjectTheme(title, category).coverUrl;
}

/** Canonical taxonomy: ONE source of truth for category/subject/language/level
 * across /courses filters, homepage, /categories and similar courses. */
export interface CourseTaxonomyInput {
  title: string;
  category?: string | null;
  level?: string | null;
  language?: string | null;
}
export interface CourseTaxonomy {
  subjectKey: CourseSubjectKey;
  subject: string;
  category: string;
  categorySlug: string;
  language: string;
  level: string;
}
export const CATEGORY_SLUGS: Record<string, string> = {
  "علوم": "science",
  "رياضيات": "math",
  "لغات": "languages",
  "لغة عربية": "arabic",
  "تطوير ذاتي": "self-development",
};
export const SLUG_CATEGORIES: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_SLUGS).map(([name, slug]) => [slug, name]),
);
export function getCourseTaxonomy(c: CourseTaxonomyInput): CourseTaxonomy {
  const theme = getCourseSubjectTheme(c.title, c.category || undefined);
  const category =
    theme.key === "physics" || theme.key === "chemistry" || theme.key === "biology"
      ? "علوم"
      : theme.key === "math"
        ? "رياضيات"
        : theme.key === "english" || theme.key === "chinese"
          ? "لغات"
          : theme.key === "arabic"
            ? "لغة عربية"
            : theme.key === "digital"
              ? "تطوير ذاتي"
              : (c.category || "عام");
  const rawLang = (c.language || "").trim();
  const language = rawLang
    ? /english|en/i.test(rawLang) ? "English" : "العربية"
    : /saat|english/i.test(c.title) ? "English" : "العربية";
  const level = (c.level || "").trim() || "جميع المستويات";
  return {
    subjectKey: theme.key,
    subject: theme.badgeText,
    category,
    categorySlug: CATEGORY_SLUGS[category] || "general",
    language,
    level,
  };
}
export function normalizeSearchText(v: string): string {
  return v
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/ـ/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .trim();
}
const SUBJECT_SYNONYMS: Record<string, string> = {
  physics: "فيزياء physics",
  chemistry: "كيمياء chemistry",
  biology: "أحياء biology علم بيئة ecology",
  math: "رياضيات math mathematics جبر هندسة",
  english: "إنجليزي english لغة إنجليزية",
  digital: "تحول رقمي digital ذكاء اصطناعي",
  arabic: "لغة عربية نور البيان arabic noor albayan al-bayan",
  chinese: "صيني chinese",
  general: "",
};
export function courseSearchHaystack(c: CourseTaxonomyInput & { description?: string | null; instructor?: string | null }): string {
  const tax = getCourseTaxonomy(c);
  const isTahsili = /تحصيلي|saat/i.test(c.title);
  return normalizeSearchText([
    c.title, c.description || "", c.instructor || "", c.category || "",
    tax.category, tax.subject, tax.language, tax.level,
    SUBJECT_SYNONYMS[tax.subjectKey] || "",
    isTahsili ? "تحصيلي saat" : "",
  ].join(" "));
}
export function matchesCourseSearch(c: CourseTaxonomyInput & { description?: string | null; instructor?: string | null }, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const hay = courseSearchHaystack(c);
  return q.split(/\s+/).every((w) => hay.includes(w));
}
