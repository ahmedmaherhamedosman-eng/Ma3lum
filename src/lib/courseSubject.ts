export type CourseSubjectKey =
  | "physics"
  | "chemistry"
  | "biology"
  | "math"
  | "english"
  | "chinese"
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
    keywords: /إنجليزي|انجليزي|إنجليزية|انجليزية|english|ielts|toefl|grammar/i,
    badgeText: "English",
    accentHex: "#1E40AF",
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
    badgeText: category || "معلوم",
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
