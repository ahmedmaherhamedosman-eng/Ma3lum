import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BookOpen } from "lucide-react";
import { CourseCard } from "@/components/CourseCard";
import { CoursesSearchAndFilters, type PriceFilter } from "@/components/CoursesSearchAndFilters";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { readCache, writeCache } from "@/lib/swr-cache";
import { getCourseSubjectTheme } from "@/lib/courseSubject";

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
  validateSearch: (search: Record<string, unknown>): { q?: string; all?: boolean } => ({
    q: typeof search.q === "string" ? search.q : undefined,
    all: search.all === true || search.all === "true" ? true : undefined,
  }),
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
  const { q: initialQuery, all: showAll } = Route.useSearch();
  const cachedCourses = readCache<CourseCardRow[]>("courses-page");
  const [courses, setCourses] = useState<CourseCardRow[]>(() => (Array.isArray(cachedCourses) ? cachedCourses : []));
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(() => !(Array.isArray(cachedCourses) && cachedCourses.length > 0));
  const [loadError, setLoadError] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialQuery || "");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedLevel, setSelectedLevel] = useState("all");
  const [selectedLanguage, setSelectedLanguage] = useState("all");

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
    }
  }, [initialQuery, showAll]);

  const countBy = (fn: (c: CourseCardRow) => string) => {
    const m = new Map<string, number>();
    courses.forEach((c) => { const k = fn(c); if (k) m.set(k, (m.get(k) || 0) + 1); });
    return Array.from(m, ([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count);
  };
  const categories = useMemo(() => countBy((c) => c.category), [courses]);
  const subjects = useMemo(() => countBy((c) => getCourseSubjectTheme(c.title, c.category).badgeText), [courses]);
  const levels = useMemo(() => countBy((c) => c.level), [courses]);
  const languages = useMemo(() => countBy((c) => c.language || ""), [courses]);

  const filteredCourses = useMemo(() => {
    const norm = (v: string) => v.toLowerCase().replace(/[ً-ٰٟ]/g, "").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim();
    const q = norm(searchQuery);
    return courses.filter((c) => {
      const hay = norm([c.title, c.description || "", c.instructor, c.category, c.level, c.language || "", getCourseSubjectTheme(c.title, c.category).badgeText].join(" "));
      const matchQuery = !q || q.split(/\s+/).every((w) => hay.includes(w));
      const isFreeCourse = c.is_free || c.price === 0;
      const matchPrice =
        priceFilter === "all" ||
        (priceFilter === "free" && isFreeCourse) ||
        (priceFilter === "paid" && !isFreeCourse);
      const matchCat = selectedCategory === "all" || c.category === selectedCategory;
      const matchSubject = selectedSubject === "all" || getCourseSubjectTheme(c.title, c.category).badgeText === selectedSubject;
      const matchLevel = selectedLevel === "all" || c.level === selectedLevel;
      const matchLang = selectedLanguage === "all" || (c.language || "") === selectedLanguage;
      return matchQuery && matchPrice && matchCat && matchSubject && matchLevel && matchLang;
    });
  }, [courses, searchQuery, priceFilter, selectedCategory, selectedSubject, selectedLevel, selectedLanguage]);

  const resetFilters = () => {
    setSearchQuery("");
    setPriceFilter("all");
    setSelectedCategory("all"); setSelectedSubject("all"); setSelectedLevel("all"); setSelectedLanguage("all");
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
        const [coursesRes, sessionRes] = await Promise.all([
          supabase
            .from("courses")
            .select("id,title,description,instructor,category,level,students_count,lessons_count,is_free,price,currency,image_url,rating_avg,rating_count")
            .eq("is_published", true)
            .order("created_at", { ascending: false }),
          supabase.auth.getSession(),
        ]);

        if (!mounted) return;

        if (coursesRes.error) {
          console.error("Failed to load courses", coursesRes.error);
          setLoadError(true);
        } else if (coursesRes.data) {
          const rows = (coursesRes.data as Omit<CourseCardRow, "language">[]).map((c) => ({
            ...c,
            language: /saat|english/i.test(c.title) ? "English" : "العربية",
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
            />

            {filteredCourses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-white dark:bg-slate-900 p-12 text-center space-y-3">
                <p className="text-base font-semibold text-muted-foreground">
                  لا توجد كورسات مطابقة لبحثك أو الفلاتر المحددة.
                </p>
                <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                  مسح الفلاتر
                </Button>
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
                    category={course.category}
                    level={course.level}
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
