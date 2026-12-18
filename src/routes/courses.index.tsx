import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BookOpen } from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { CoursesSearchAndFilters, type CourseSort, type PriceFilter } from "@/components/CoursesSearchAndFilters";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { readCache, writeCache } from "@/lib/swr-cache";
import { getCourseTaxonomy, matchesCourseSearch } from "@/lib/courseSubject";

interface CourseCardRow {
  id: string;
  title: string;
  description: string | null;
  instructor: string;
  category: string;
  level: string;
  students_count: number;
  lessons_count: number;
  is_free: boolean;
  price: number;
  currency: string | null;
  image_url: string | null;
  rating_avg: number | null;
  rating_count: number | null;
  language: string | null;
}

export const Route = createFileRoute("/courses/")({
  validateSearch: (search: Record<string, unknown>): {
    q?: string; all?: boolean; price?: "free" | "paid"; category?: string;
    subject?: string; level?: string; language?: string; sort?: "price-asc" | "lessons-desc";
  } => {
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    return {
      q: str(search.q),
      all: search.all === true || search.all === "true" ? true : undefined,
      price: (["free", "paid"].includes(String(search.price)) ? search.price : undefined) as "free" | "paid" | undefined,
      category: str(search.category),
      subject: str(search.subject),
      level: str(search.level),
      language: str(search.language),
      sort: (["price-asc", "lessons-desc"].includes(String(search.sort)) ? search.sort : undefined) as "price-asc" | "lessons-desc" | undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "كورسات التحصيلي وSAAT — معلوم التعليمية" },
      {
        name: "description",
        content:
          "كورسات التحصيلي وSAAT في الأحياء والكيمياء والفيزياء والرياضيات على منصة معلوم التعليمية، شرح من الصفر مع اختبارات وتدريبات.",
      },
      { property: "og:title", content: "كورسات التحصيلي وSAAT — معلوم التعليمية" },
      {
        property: "og:description",
        content:
          "كورسات التحصيلي وSAAT في الأحياء والكيمياء والفيزياء والرياضيات، شرح من الصفر مع اختبارات وتدريبات.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://ma3lum.vercel.app/courses" },
    ],
    links: [{ rel: "canonical", href: "https://ma3lum.vercel.app/courses" }],
  }),
  component: CoursesIndexPage,
});

function CoursesIndexPage() {
  const { t } = useTranslation();
  const searchParams = Route.useSearch();
  const { q: initialQuery, all: showAll } = searchParams;
  const navigate = useNavigate();
  const cachedCourses = readCache<CourseCardRow[]>("courses-page");
  const [courses, setCourses] = useState<CourseCardRow[]>(() => (Array.isArray(cachedCourses) ? cachedCourses : []));
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(() => !(Array.isArray(cachedCourses) && cachedCourses.length > 0));
  const [loadError, setLoadError] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialQuery || "");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>(searchParams.price || "all");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.category || "all");
  const [selectedSubject, setSelectedSubject] = useState(searchParams.subject || "all");
  const [selectedLevel, setSelectedLevel] = useState(searchParams.level || "all");
  const [selectedLanguage, setSelectedLanguage] = useState(searchParams.language || "all");
  const [sort, setSort] = useState<CourseSort>(searchParams.sort || "newest");

  // Reflect filters in the URL so a filtered view is shareable/restorable.
  useEffect(() => {
    const next: Record<string, string> = {};
    if (searchQuery.trim()) next.q = searchQuery.trim();
    if (priceFilter !== "all") next.price = priceFilter;
    if (selectedCategory !== "all") next.category = selectedCategory;
    if (selectedSubject !== "all") next.subject = selectedSubject;
    if (selectedLevel !== "all") next.level = selectedLevel;
    if (selectedLanguage !== "all") next.language = selectedLanguage;
    if (sort !== "newest") next.sort = sort;
    const cur = new URLSearchParams(window.location.search);
    const same = Object.keys(next).length === [...cur.keys()].filter((k) => k !== "all").length &&
      Object.entries(next).every(([k, v]) => cur.get(k) === v);
    if (!same) {
      navigate({ to: "/courses", search: next as never, replace: true, resetScroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, priceFilter, selectedCategory, selectedSubject, selectedLevel, selectedLanguage, sort]);

  useEffect(() => {
    // "View all" (and plain /courses) must show every published course:
    // clear any search inherited from the header/URL instead of keeping
    // a stale query in state when the q param disappears.
    setSearchQuery(showAll ? "" : initialQuery || "");
    if (showAll) {
      setPriceFilter("all");
      setSelectedCategory("all");
      setSelectedSubject("all");
      setSelectedLevel("all");
      setSelectedLanguage("all");
      setSort("newest");
    }
  }, [initialQuery, showAll]);

  const enriched = useMemo(
    () => courses.map((c) => ({ ...c, tax: getCourseTaxonomy(c) })),
    [courses],
  );
  type Enriched = (typeof enriched)[number];
  const matches = (c: Enriched, except?: string) => {
    const isFreeCourse = c.is_free || c.price === 0;
    return (
      (except === "q" || matchesCourseSearch(c, searchQuery)) &&
      (except === "price" || priceFilter === "all" || (priceFilter === "free" ? isFreeCourse : !isFreeCourse)) &&
      (except === "category" || selectedCategory === "all" || c.tax.category === selectedCategory) &&
      (except === "subject" || selectedSubject === "all" || c.tax.subject === selectedSubject) &&
      (except === "level" || selectedLevel === "all" || c.tax.level === selectedLevel) &&
      (except === "language" || selectedLanguage === "all" || c.tax.language === selectedLanguage)
    );
  };
  // Faceted counts: each group's counts respect every OTHER active filter,
  // so a displayed count can never lead to zero results.
  const facet = (except: string, fn: (c: Enriched) => string) => {
    const m = new Map<string, number>();
    enriched.forEach((c) => { if (matches(c, except)) { const k = fn(c); if (k) m.set(k, (m.get(k) || 0) + 1); } });
    return Array.from(m, ([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
  };
  const categories = useMemo(() => facet("category", (c) => c.tax.category),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enriched, searchQuery, priceFilter, selectedSubject, selectedLevel, selectedLanguage]);
  const subjects = useMemo(() => facet("subject", (c) => c.tax.subject),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enriched, searchQuery, priceFilter, selectedCategory, selectedLevel, selectedLanguage]);
  const levels = useMemo(() => facet("level", (c) => c.tax.level),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enriched, searchQuery, priceFilter, selectedCategory, selectedSubject, selectedLanguage]);
  const languages = useMemo(() => facet("language", (c) => c.tax.language),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enriched, searchQuery, priceFilter, selectedCategory, selectedSubject, selectedLevel]);
  const priceCounts = useMemo(() => {
    const base = enriched.filter((c) => matches(c, "price"));
    const free = base.filter((c) => c.is_free || c.price === 0).length;
    return { all: base.length, free, paid: base.length - free };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enriched, searchQuery, selectedCategory, selectedSubject, selectedLevel, selectedLanguage]);

  const filteredCourses = useMemo(() => {
    const list = enriched.filter((c) => matches(c));
    if (sort === "price-asc") return [...list].sort((a, b) => a.price - b.price);
    if (sort === "lessons-desc") return [...list].sort((a, b) => b.lessons_count - a.lessons_count);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enriched, searchQuery, priceFilter, selectedCategory, selectedSubject, selectedLevel, selectedLanguage, sort]);

  const resetFilters = () => {
    setSearchQuery("");
    setPriceFilter("all");
    setSelectedCategory("all"); setSelectedSubject("all"); setSelectedLevel("all"); setSelectedLanguage("all"); setSort("newest");
  };

  useEffect(() => {
    let mounted = true;

    const loadCourses = async () => {
      try {
        // NOTE: the courses table has NO `language` column. Selecting it made
        // PostgREST reject the whole query (400), the error was ignored, and
        // the page rendered 0 courses while the homepage (which never
        // selected `language`) showed all 8. Language is derived from the
        // title below instead.
        const baseCols = "id,title,description,instructor,category,level,students_count,lessons_count,is_free,price,currency,image_url,rating_avg,rating_count";
        const fetchCourses = async () => {
          // Prefer the real `language` column once the taxonomy migration is
          // applied; until then PostgREST rejects it, so fall back cleanly.
          const withLang = await supabase.from("courses").select(`${baseCols},language`)
            .eq("is_published", true).order("created_at", { ascending: false });
          if (!withLang.error) return withLang;
          return supabase.from("courses").select(baseCols)
            .eq("is_published", true).order("created_at", { ascending: false });
        };
        const [coursesRes, sessionRes] = await Promise.all([fetchCourses(), supabase.auth.getSession()]);

        if (!mounted) return;

        if (coursesRes.error) {
          console.error("Failed to load courses", coursesRes.error);
          setLoadError(true);
        } else if (coursesRes.data) {
          const rows = (coursesRes.data as CourseCardRow[]).map((c) => ({
            ...c,
            language: getCourseTaxonomy(c).language,
          }));
          setCourses(rows);
          setLoadError(false);
          writeCache("courses-page", rows);
        }
        // Show courses immediately; enrollment marks can arrive after.
        setLoading(false);

        const session = sessionRes.data.session;
        if (session) {
          const { data: enrollments } = await supabase
            .from("enrollments")
            .select("course_id")
            .eq("user_id", session.user.id);

          if (!mounted) return;

          setEnrolledIds(new Set(((enrollments as { course_id: string }[] | null) || []).map((e) => e.course_id)));
        }
      } catch (error) {
        console.error("Failed to load courses page", error);
        if (mounted) setLoadError(true);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadCourses();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="min-h-[80vh] bg-background">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-md">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-extrabold text-foreground md:text-4xl">{t("courses.title")}</h1>
          <p className="mt-3 text-muted-foreground">{t("courses.subtitle")}</p>
        </div>

        {loading ? (
          <>
          <div className="mb-6 flex h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"><Skeleton className="h-9 flex-1 rounded-xl" /><Skeleton className="hidden h-9 w-28 rounded-xl sm:block" /><Skeleton className="hidden h-9 w-28 rounded-xl md:block" /></div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true" aria-label="جارٍ تحميل الكورسات">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
              <div key={item} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-slate-800 dark:bg-slate-900">
                <Skeleton className="h-44 w-full rounded-none" />
                <div className="space-y-3 p-4">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-5 w-11/12" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <div className="flex items-center justify-between pt-2">
                    <Skeleton className="h-9 w-24 rounded-xl" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                </div>
              </div>
            ))}
          </div>
          </>
        ) : courses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white dark:bg-slate-900 p-12 text-center">
            <p className="text-lg text-muted-foreground">
              {loadError ? "حدث خطأ أثناء تحميل الكورسات، حاول مرة أخرى." : t("courses.noResults")}
            </p>
            {loadError ? (
              <Button variant="hero" className="mt-6" onClick={() => window.location.reload()}>
                إعادة المحاولة
              </Button>
            ) : (
              <Link to="/" className="mt-6 inline-block">
                <Button variant="hero">{t("nav.home")}</Button>
              </Link>
            )}
          </div>
        ) : (
          <>
            <CoursesSearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              priceFilter={priceFilter}
              onPriceFilterChange={setPriceFilter}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              categories={categories}
              subjects={subjects} selectedSubject={selectedSubject} onSubjectChange={setSelectedSubject}
              levels={levels} selectedLevel={selectedLevel} onLevelChange={setSelectedLevel}
              languages={languages} selectedLanguage={selectedLanguage} onLanguageChange={setSelectedLanguage}
              totalCount={courses.length}
              filteredCount={filteredCourses.length}
              onReset={resetFilters}
              sort={sort}
              onSortChange={setSort}
              priceCounts={priceCounts}
            />

            {filteredCourses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-white dark:bg-slate-900 p-12 text-center space-y-3">
                <p className="text-base font-semibold text-muted-foreground">
                  لا توجد كورسات مطابقة لبحثك أو الفلاتر المحددة.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-7">
                {filteredCourses.map((course, idx) => (
                  <CourseCard
                    key={course.id}
                    courseId={course.id}
                    title={course.title}
                    description={course.description || ""}
                    instructor={course.instructor}
                    category={course.tax.category}
                    level={course.tax.level}
                    students={course.students_count}
                    lessons={course.lessons_count}
                    price={course.is_free || course.price === 0 ? "مجاني" : course.price}
                    currency={course.currency ?? undefined}
                    image={course.image_url || ""}
                    rating={Number(course.rating_avg) || 0}
                    ratingCount={course.rating_count || 0}
                    isEnrolled={enrolledIds.has(course.id)}
                    priority={idx === 0}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
