import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  RealisticCertificateIcon,
  RealisticCommunityIcon,
  RealisticMobileIcon,
  RealisticQuizIcon,
  RealisticTargetIcon,
  RealisticVideoIcon,
} from "@/components/WhyMa3lumIcons";
import { Button } from "@/components/ui/button";
import { Ma3lumCoursesCarousel } from "@/components/Ma3lumCoursesCarousel";

import { CoursesSearchAndFilters, type PriceFilter } from "@/components/CoursesSearchAndFilters";

import { HomeSideDecorations } from "@/components/HomeSideDecorations";
import { SectionDecor } from "@/components/HomeDecor";
import type { LibraryBook } from "@/components/Ma3lumLibrarySection";

const Ma3lumFeaturesCarousel = lazy(() => import("@/components/Ma3lumFeaturesCarousel").then(m => ({ default: m.Ma3lumFeaturesCarousel })));
const EliteTeachersSection = lazy(() => import("@/components/EliteTeachersSection").then(m => ({ default: m.EliteTeachersSection })));
const Ma3lumLibrarySection = lazy(() => import("@/components/Ma3lumLibrarySection").then(m => ({ default: m.Ma3lumLibrarySection })));
const Ma3lumBlogCarousel = lazy(() => import("@/components/Ma3lumBlogCarousel").then(m => ({ default: m.Ma3lumBlogCarousel })));
const PrivateLessonsSection = lazy(() => import("@/components/PrivateLessonsSection"));
import { supabase } from "@/integrations/supabase/client";
import { type TeacherProfileRow } from "@/lib/teachers";
import { useTranslation } from "@/lib/i18n";
import { Skeleton } from "@/components/ui/skeleton";
import { readCache, writeCache } from "@/lib/swr-cache";

/**
 * Below-fold sections (and their lazy chunks, incl. framer-motion via
 * EliteTeachersSection) only mount when scrolled near, instead of all
 * hydrating on first paint. Placeholder keeps layout height stable.
 */
function DeferredSection({
  minHeight,
  children,
}: {
  minHeight: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  return (
    <div ref={ref} style={visible ? undefined : { minHeight }}>
      {visible ? children : null}
    </div>
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "معلوم — منصة تعليمية عربية متكاملة" },
      { name: "description", content: "منصة معلوم التعليمية للطلاب العرب. كورسات في العلوم والرياضيات واللغات والبرمجة لطلاب المدارس والجامعات." },
      { property: "og:title", content: "معلوم — منصة تعليمية عربية متكاملة" },
      { property: "og:description", content: "تعلّم بسهولة مع أفضل المعلمين العرب. كورسات مجانية ومدفوعة لكل المراحل." },
      { property: "og:url", content: "https://ma3lum.vercel.app/" },
    ],
    links: [
      { rel: "canonical", href: "https://ma3lum.vercel.app/" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "EducationalOrganization",
          name: "معلوم",
          alternateName: "Ma3lum",
          url: "https://ma3lum.vercel.app/",
          logo: "https://ma3lum.vercel.app/logo.png",
          description: "منصة تعليمية عربية تقدم الكورسات والدروس والاختبارات التفاعلية للطلاب.",
          inLanguage: "ar",
        }),
      },
    ],
  }),
  component: HomePage,
});

interface CourseRow {
  id: string;
  title: string;
  description: string | null;
  instructor: string;
  category: string;
  level: string;
  students_count: number;
  lessons_count: number;
  price: number;
  currency: string | null;
  image_url: string | null;
  rating_avg?: number | null;
  rating_count?: number | null;
}

interface SpecialtyRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  price_per_hour: number;
}

interface PostRow {
  id: string;
  title: string;
  excerpt: string | null;
  image_url: string | null;
  published_at: string | null;
}

interface LiveRow {
  id: string;
  title: string;
  description: string | null;
  scheduled_at: string;
  duration_minutes: number | null;
  platform: string;
  meeting_link: string | null;
}

const platformInfo: Record<string, { label: string; icon: string; color: string }> = {
  zoom: { label: "Zoom", icon: "🎥", color: "bg-primary/10 text-primary" },
  teams: { label: "Microsoft Teams", icon: "💼", color: "bg-primary/10 text-primary" },
  google_meet: { label: "Google Meet", icon: "📹", color: "bg-success/10 text-success" },
};

const featureKeys = [
  {
    icon: RealisticVideoIcon,
    titleKey: "home.feat1Title",
    descKey: "home.feat1Desc",
    iconBox: "bg-blue-50/80 border-blue-200/70 dark:bg-blue-950/40 dark:border-blue-500/25",
    glow: "bg-blue-500/5 group-hover:bg-blue-500/10",
    hoverBorder: "hover:border-blue-500/35",
    accentBar: "bg-gradient-to-l from-[#17275B] to-[#2455B8]",
  },
  {
    icon: RealisticQuizIcon,
    titleKey: "home.feat2Title",
    descKey: "home.feat2Desc",
    iconBox: "bg-emerald-50/80 border-emerald-200/70 dark:bg-emerald-950/40 dark:border-emerald-500/25",
    glow: "bg-emerald-500/5 group-hover:bg-emerald-500/10",
    hoverBorder: "hover:border-emerald-500/35",
    accentBar: "bg-gradient-to-l from-emerald-500 to-teal-500",
  },
  {
    icon: RealisticCertificateIcon,
    titleKey: "home.feat3Title",
    descKey: "home.feat3Desc",
    iconBox: "bg-amber-50/80 border-amber-200/70 dark:bg-amber-950/40 dark:border-amber-500/25",
    glow: "bg-amber-500/5 group-hover:bg-amber-500/10",
    hoverBorder: "hover:border-amber-500/35",
    accentBar: "bg-gradient-to-l from-[#F28B19] to-amber-400",
  },
  {
    icon: RealisticCommunityIcon,
    titleKey: "home.feat4Title",
    descKey: "home.feat4Desc",
    iconBox: "bg-indigo-50/80 border-indigo-200/70 dark:bg-indigo-950/40 dark:border-indigo-500/25",
    glow: "bg-indigo-500/5 group-hover:bg-indigo-500/10",
    hoverBorder: "hover:border-indigo-500/35",
    accentBar: "bg-gradient-to-l from-indigo-600 to-[#2455B8]",
  },
  {
    icon: RealisticMobileIcon,
    titleKey: "home.feat5Title",
    descKey: "home.feat5Desc",
    iconBox: "bg-sky-50/80 border-sky-200/70 dark:bg-sky-950/40 dark:border-sky-500/25",
    glow: "bg-sky-500/5 group-hover:bg-sky-500/10",
    hoverBorder: "hover:border-sky-500/35",
    accentBar: "bg-gradient-to-l from-sky-500 to-blue-600",
  },
  {
    icon: RealisticTargetIcon,
    titleKey: "home.feat6Title",
    descKey: "home.feat6Desc",
    iconBox: "bg-rose-50/80 border-rose-200/70 dark:bg-rose-950/40 dark:border-rose-500/25",
    glow: "bg-rose-500/5 group-hover:bg-rose-500/10",
    hoverBorder: "hover:border-rose-500/35",
    accentBar: "bg-gradient-to-l from-rose-500 to-[#F28B19]",
  },
] as const;

function HomePage() {
  const { t, lang } = useTranslation();
  const locale = lang === "ar" ? "ar-EG" : lang === "fr" ? "fr-FR" : "en-US";
  const [courses, setCourses] = useState<CourseRow[]>(() => readCache<CourseRow[]>("home-courses") || []);
  const [posts, setPosts] = useState<PostRow[]>(() => readCache<PostRow[]>("home-posts") || []);
  const [loadingCourses, setLoadingCourses] = useState(() => !readCache("home-courses"));
  const [loadingPosts, setLoadingPosts] = useState(() => !readCache("home-posts"));
  const [liveSessions, setLiveSessions] = useState<LiveRow[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfileRow[]>([]);
  const [books, setBooks] = useState<LibraryBook[]>(() => readCache<LibraryBook[]>("home-books") || []);
  const [loadingBooks, setLoadingBooks] = useState(() => !readCache("home-books"));
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");
  const [selectedCategory, setSelectedCategory] = useState("all");

  const courseCategories = useMemo(
    () => Array.from(new Set(courses.map((c) => c.category).filter(Boolean))),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      const matchQuery =
        !q ||
        c.title.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q) ||
        c.instructor.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      const matchPrice =
        priceFilter === "all" ||
        (priceFilter === "free" && c.price === 0) ||
        (priceFilter === "paid" && c.price > 0);
      const matchCat = selectedCategory === "all" || c.category === selectedCategory;
      return matchQuery && matchPrice && matchCat;
    });
  }, [courses, searchQuery, priceFilter, selectedCategory]);

  const resetCourseFilters = () => {
    setSearchQuery("");
    setPriceFilter("all");
    setSelectedCategory("all");
  };

  useEffect(() => {
    let mounted = true;
    // Independent fetches: each section renders as soon as its own data
    // arrives instead of waiting for the slowest query (teachers/books).
    supabase.from("courses").select("id,title,description,instructor,category,level,students_count,lessons_count,price,currency,image_url,rating_avg,rating_count")
      .eq("is_published", true).order("created_at", { ascending: false }).limit(8)
      .then(({ data }) => {
        if (!mounted) return;
        setCourses(data || []);
        writeCache("home-courses", data || []);
        setLoadingCourses(false);
      });
    supabase.from("posts").select("id,title,excerpt,image_url,published_at")
      .eq("status", "published").order("published_at", { ascending: false }).limit(12)
      .then(({ data }) => {
        if (!mounted) return;
        setPosts(data || []);
        writeCache("home-posts", data || []);
        setLoadingPosts(false);
      });
    const idle = (fn: () => void) => { const ric = (window as any).requestIdleCallback as ((cb: () => void, o?: object) => void) | undefined; if (ric) ric(fn, { timeout: 1500 }); else setTimeout(fn, 600); };
    idle(() => { supabase.from("live_sessions").select("id,title,description,scheduled_at,duration_minutes,platform,meeting_link")
      .gte("scheduled_at", new Date().toISOString()).order("scheduled_at", { ascending: true }).limit(3)
      .then(({ data }) => { if (mounted) setLiveSessions(data || []); });
    supabase.from("tutoring_specialties").select("id,name,slug,description,icon,price_per_hour")
      .eq("is_active", true).order("sort_order").limit(6)
      .then(({ data }) => { if (mounted) setSpecialties(data || []); }); });
    supabase
      .from("teacher_applications")
      .select("id,full_name,specialization,teaching_subject,years_experience,bio_short,profile_image_url,badge,students_count,courses_count,rating_avg,rating_count,is_home_visible,display_order,status,city,country,availability,teaching_type,linkedin_url,youtube_url,intro_video_url,bio_full")
      .eq("status", "accepted")
      .eq("is_home_visible", true)
      .order("display_order", { ascending: true })
      .then(({ data }) => { if (mounted) setTeachers((data as TeacherProfileRow[] | null) || []); });
    supabase
      .from("books")
      .select("id,title,author,description,cover_url,price,currency,is_free,education_level")
      .eq("is_published", true)
      .order("sort_order")
      .order("created_at", { ascending: false })
      .limit(12)
      .then(({ data }) => {
        if (!mounted) return;
        setBooks((data as LibraryBook[] | null) || []);
        writeCache("home-books", data || []);
        setLoadingBooks(false);
      });
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session || !mounted) return;
      const { data: enr } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("user_id", session.user.id);
      if (mounted) setEnrolledIds(new Set((enr || []).map((e) => e.course_id)));
    });
    return () => { mounted = false; };
  }, []);

  return (
    <div className="relative overflow-hidden bg-[linear-gradient(180deg,#eef6ff_0%,#ffffff_22%,#fff7ec_48%,#eef9fb_72%,#ffffff_100%)] dark:bg-none">
      <HomeSideDecorations />
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div className="hero-reference relative min-h-[500px] sm:min-h-[620px] lg:min-h-[720px] flex items-center">
          {/* Decorative background blobs */}
          <div className="absolute top-0 -start-20 w-96 h-96 rounded-full bg-[radial-gradient(circle,rgba(242,139,25,0.16)_0%,transparent_70%)] pointer-events-none" />
          <div className="absolute bottom-0 -end-20 w-[34rem] h-[34rem] rounded-full bg-[radial-gradient(circle,rgba(36,85,184,0.12)_0%,transparent_70%)] pointer-events-none" />
          <div className="absolute inset-0 opacity-40 bg-dots brand-flight-lines pointer-events-none" />

          <div className="relative mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-32 w-full">
            <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 xl:gap-20 items-center">
              <div>
                <div className="inline-flex items-center gap-2 bg-primary/5 backdrop-blur-md border border-primary/15 rounded-full px-3.5 py-1.5 sm:px-4 sm:py-2 mb-5 sm:mb-6 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-warm animate-pulse" />
                  <span className="text-primary text-xs sm:text-sm font-bold">
                    {t("home.badge")}
                  </span>
                </div>

                <h1 className="text-4xl sm:text-6xl lg:text-7xl xl:text-8xl font-extrabold text-primary leading-[1.12] mb-5 sm:mb-7 tracking-tight">
                  {t("home.heroTitle")}
                  <br />
                  <span className="text-warm drop-shadow-lg">{t("home.heroHighlight")}</span>
                </h1>

                <p className="text-base sm:text-xl text-muted-foreground leading-7 sm:leading-8 mb-7 sm:mb-9 max-w-xl">
                  {t("home.heroSubtitle")}
                </p>

                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                  <Link to="/courses" className="w-full sm:w-auto">
                    <Button variant="warm" size="xl" className="w-full sm:w-auto shadow-xl shadow-warm/30 transition-all hover:-translate-y-0.5 hover:shadow-warm/50">{t("home.browseCourses")}</Button>
                  </Link>
                  <Link to="/signup" className="w-full sm:w-auto">
                    <Button variant="outline" size="xl" className="w-full sm:w-auto border-primary/25 bg-card/70 text-primary hover:bg-primary/5 backdrop-blur-sm">
                      {t("home.startFree")}
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="relative hidden lg:block">
                <div className="absolute -top-6 -end-6 w-24 h-24 bg-warm/30 rounded-2xl blur-2xl" />
                <div className="absolute -bottom-6 -start-6 w-32 h-32 bg-primary/15 rounded-full blur-2xl" />
                <div className="relative hero-logo-frame rounded-[2.25rem] overflow-hidden shadow-2xl ring-1 ring-primary/15 bg-white/95 p-6 sm:p-8 sm:backdrop-blur-sm">
                  <div className="rounded-3xl bg-gradient-to-br from-primary/5 via-transparent to-warm/5 p-4">
                    <img src="https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w512" srcSet="https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w256 256w, https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w512 512w" sizes="(min-width: 1024px) 512px, 256px" alt="شعار منصة معلوم التعليمية" width={768} height={768} fetchPriority="high" decoding="async" className="w-full h-auto rounded-2xl object-contain drop-shadow-sm" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Live Sessions */}
      {liveSessions.length > 0 && (
        <section className="py-16 bg-gradient-to-b from-warm/5 to-transparent [content-visibility:auto] [contain-intrinsic-size:auto_480px]">
          <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-8 flex-wrap gap-3">
              <div>
                <div className="inline-flex items-center gap-2 bg-warm/10 text-warm rounded-full px-3 py-1 mb-3">
                  <span className="w-2 h-2 rounded-full bg-warm animate-pulse" />
                  <span className="text-xs font-bold">{t("home.liveBadge")}</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-foreground">{t("home.liveTitle")}</h2>
                <p className="text-muted-foreground text-sm mt-1">{t("home.liveSubtitle")}</p>
              </div>
              <Link to="/live-classes">
                <Button variant="outline" size="lg">{t("home.liveViewAll")}</Button>
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {liveSessions.map((s) => {
                const date = new Date(s.scheduled_at);
                const platform = platformInfo[s.platform] || platformInfo.zoom;
                return (
                  <Link
                    key={s.id}
                    to="/live-classes"
                    className="bg-card rounded-2xl border border-border p-5 card-hover flex flex-col block"
                  >
                    <div className="flex items-start gap-4 mb-3">
                      <div className="flex-shrink-0 w-16 h-16 rounded-xl gradient-warm flex flex-col items-center justify-center text-warm-foreground">
                        <span className="text-xs font-medium">{date.toLocaleDateString(locale, { month: "short" })}</span>
                        <span className="text-xl font-extrabold leading-none">{date.getDate()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full mb-1.5 ${platform.color}`}>
                          <span>{platform.icon}</span>
                          <span>{platform.label}</span>
                        </div>
                        <h3 className="font-bold text-card-foreground mb-1 line-clamp-1">{s.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          🕐 {date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
                          {s.duration_minutes ? ` · ${s.duration_minutes} ${t("home.minute")}` : ""}
                        </p>
                      </div>
                    </div>
                    {s.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{s.description}</p>}
                    <div className="mt-auto inline-flex items-center justify-center w-full h-9 px-4 rounded-md bg-[linear-gradient(135deg,#0F3DDE,#1E6DFF)] text-white text-sm font-semibold">
                      {t("home.bookNow")} {platform.icon}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Online Tutoring Specialties removed per request */}

      <DeferredSection minHeight={420}><Suspense fallback={null}><PrivateLessonsSection /></Suspense></DeferredSection>

      {/* Featured Courses */}
      <section className="relative overflow-hidden py-16 lg:py-24 bg-gradient-to-b from-sky-100/80 via-cyan-50/50 to-background dark:from-slate-900/50 dark:via-background dark:to-background">
        <SectionDecor variant="dots" />
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
            <div className="border-s-4 border-[#0B3B91] ps-4">
              <div className="inline-flex items-center gap-2 bg-blue-50 text-[#0B3B91] dark:bg-blue-500/15 dark:text-sky-300 rounded-full px-3.5 py-1 mb-2">
                <span className="text-xs font-bold">{t("home.coursesBadge")}</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-foreground mb-2">{t("home.featuredCourses")}</h2>
              <p className="text-muted-foreground text-base sm:text-lg">{t("home.featuredSubtitle")}</p>
            </div>
            <Link to="/courses" search={{ all: true }} className="hidden sm:block">
              <Button variant="outline" size="lg" className="rounded-xl border-[#0B3B91]/25 text-[#0B3B91] hover:bg-blue-50 dark:text-sky-300 dark:border-sky-400/30">
                {t("home.viewAll")}
              </Button>
            </Link>
          </div>

          {loadingCourses ? (
            <div aria-busy="true" aria-label="جارٍ تحميل الكورسات">
              <div className="mb-6 flex h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <Skeleton className="h-9 flex-1 rounded-xl" />
                <Skeleton className="hidden h-9 w-28 rounded-xl sm:block" />
                <Skeleton className="hidden h-9 w-28 rounded-xl md:block" />
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-slate-800 dark:bg-slate-900">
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
            </div>
          ) : courses.length === 0 ? (
            <div className="bg-card rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
              {t("home.noCourses")}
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
                categories={courseCategories}
                totalCount={courses.length}
                filteredCount={filteredCourses.length}
                onReset={resetCourseFilters}
              />

              {filteredCourses.length === 0 ? (
                <div className="bg-card rounded-2xl border border-dashed border-border p-12 text-center space-y-3">
                  <p className="text-sm font-semibold text-muted-foreground">
                    لا توجد كورسات مطابقة لبحثك أو الفلاتر المحددة.
                  </p>
                  <Button type="button" variant="outline" size="sm" onClick={resetCourseFilters}>
                    مسح الفلاتر
                  </Button>
                </div>
              ) : (
                <Ma3lumCoursesCarousel courses={filteredCourses} enrolledIds={enrolledIds} />
              )}
            </>
          )}

          <div className="sm:hidden mt-8 text-center">
            <Link to="/courses" search={{ all: true }}>
              <Button variant="outline" size="lg" className="w-full">{t("home.viewAllCourses")}</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Ma3lum Library */}
      <DeferredSection minHeight={560}><Suspense fallback={null}><Ma3lumLibrarySection books={books} loading={loadingBooks} /></Suspense></DeferredSection>

      {/* Latest Posts */}
      {loadingPosts && posts.length === 0 ? (
        <section className="relative overflow-hidden py-16 sm:py-20 lg:py-24 bg-gradient-to-b from-background via-[#F5F7FB]/80 to-background dark:via-slate-900/40" aria-busy="true" aria-label="جارٍ تحميل المقالات">
          <div className="relative mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
            <div className="mb-10 space-y-3">
              <Skeleton className="h-7 w-40 rounded-full" />
              <Skeleton className="h-10 w-72 max-w-full" />
              <Skeleton className="h-5 w-96 max-w-full" />
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-slate-800 dark:bg-slate-900">
                  <Skeleton className="h-56 w-full rounded-none" />
                  <div className="space-y-3 p-4">
                    <Skeleton className="h-5 w-11/12" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
      <DeferredSection minHeight={560}><Suspense fallback={null}><Ma3lumBlogCarousel
        posts={posts}
        badgeText={t("home.blogBadge")}
        titleText={t("home.latestPosts")}
        subtitleText={t("home.blogSubtitle")}
        allPostsText={t("home.allPosts")}
        readMoreText={t("home.readMore")}
        locale={locale}
      /></Suspense></DeferredSection>
      )}

      {/* Features */}
      <section className="relative overflow-hidden py-14 sm:py-20 lg:py-28 bg-gradient-to-b from-orange-50/70 via-background to-cyan-50/60 dark:from-background dark:to-muted/30">
        <SectionDecor variant="rings" />
        <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10 sm:mb-16">
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-1.5 mb-4">
              <span className="text-sm font-bold">{t("home.featuresBadge")}</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-foreground mb-4">
              {t("home.whyPrefix")} <span className="text-gradient">{t("brand.name")}</span>{t("home.whySuffix")}
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              {t("home.featuresSubtitle")}
            </p>
          </div>

          <DeferredSection minHeight={360}><Suspense fallback={null}><Ma3lumFeaturesCarousel
            features={featureKeys.map((feature) => ({
              icon: feature.icon,
              title: t(feature.titleKey),
              description: t(feature.descKey),
              iconBox: feature.iconBox,
              glow: feature.glow,
              hoverBorder: feature.hoverBorder,
              accentBar: feature.accentBar,
            }))}
          /></Suspense></DeferredSection>
        </div>
      </section>

      <DeferredSection minHeight={480}><Suspense fallback={null}><EliteTeachersSection teachers={teachers} /></Suspense></DeferredSection>

      {/* CTA */}
      <section className="relative overflow-hidden py-20 lg:py-28 bg-gradient-to-b from-cyan-50/70 to-orange-50/60 dark:from-background dark:to-muted/30 [content-visibility:auto] [contain-intrinsic-size:auto_520px]">
        <SectionDecor variant="wave" />
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="relative gradient-hero rounded-3xl p-12 md:p-16 text-center overflow-hidden">
            {/* Decorative elements (lightweight radial gradients) */}
            <div className="absolute top-0 -end-20 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(242,139,25,0.22)_0%,transparent_70%)] pointer-events-none" />
            <div className="absolute bottom-0 -start-20 w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.12)_0%,transparent_70%)] pointer-events-none" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.05),transparent_70%)] pointer-events-none" />

            <div className="relative">
              <div className="inline-flex items-center gap-2 bg-primary-foreground/10 backdrop-blur-md border border-primary-foreground/20 rounded-full px-4 py-1.5 mb-6">
                <span className="w-2 h-2 rounded-full bg-warm animate-pulse" />
                <span className="text-primary-foreground/95 text-sm font-medium">{t("home.ctaBadge")}</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-extrabold text-primary-foreground mb-4">
                {t("home.ctaTitle")}
              </h2>
              <p className="text-primary-foreground/85 text-lg mb-8 max-w-lg mx-auto">
                {t("home.ctaSubtitle")}
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <Link to="/signup">
                  <Button variant="warm" size="xl" className="shadow-xl shadow-warm/30">{t("home.ctaButton")}</Button>
                </Link>
                <Link to="/courses">
                  <Button variant="outline" size="xl" className="border-primary-foreground/40 bg-primary-foreground/5 text-primary-foreground hover:bg-primary-foreground/15 backdrop-blur-sm">
                    {t("home.browseCourses")}
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
