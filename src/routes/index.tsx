import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { CourseCard } from "@/components/CourseCard";
import { EliteTeachersSection } from "@/components/EliteTeachersSection";
import PrivateLessonsSection from "@/components/PrivateLessonsSection";
import { supabase } from "@/integrations/supabase/client";
import { type TeacherProfileRow } from "@/lib/teachers";
import { useTranslation } from "@/lib/i18n";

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
  { icon: "▶", titleKey: "home.feat1Title", descKey: "home.feat1Desc" },
  { icon: "✓", titleKey: "home.feat2Title", descKey: "home.feat2Desc" },
  { icon: "🏅", titleKey: "home.feat3Title", descKey: "home.feat3Desc" },
  { icon: "👥", titleKey: "home.feat4Title", descKey: "home.feat4Desc" },
  { icon: "📱", titleKey: "home.feat5Title", descKey: "home.feat5Desc" },
  { icon: "🎯", titleKey: "home.feat6Title", descKey: "home.feat6Desc" },
] as const;

function HomePage() {
  const { t, lang } = useTranslation();
  const locale = lang === "ar" ? "ar-EG" : lang === "fr" ? "fr-FR" : "en-US";
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveRow[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyRow[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfileRow[]>([]);
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const [coursesRes, postsRes, liveRes, specRes, teachersRes] = await Promise.all([
        supabase.from("courses").select("id,title,description,instructor,category,level,students_count,lessons_count,price,currency,image_url")
          .eq("is_published", true).order("created_at", { ascending: false }).limit(4),
        supabase.from("posts").select("id,title,excerpt,image_url,published_at")
          .eq("status", "published").order("published_at", { ascending: false }).limit(3),
        supabase.from("live_sessions").select("id,title,description,scheduled_at,duration_minutes,platform,meeting_link")
          .gte("scheduled_at", new Date().toISOString()).order("scheduled_at", { ascending: true }).limit(3),
        supabase.from("tutoring_specialties").select("id,name,slug,description,icon,price_per_hour")
          .eq("is_active", true).order("sort_order").limit(6),
        supabase
          .from("teacher_applications")
          .select("id,full_name,specialization,teaching_subject,years_experience,bio_short,profile_image_url,badge,students_count,courses_count,rating_avg,rating_count,is_home_visible,display_order,status,city,country,availability,teaching_type,linkedin_url,youtube_url,intro_video_url,bio_full")
          .eq("status", "accepted")
          .eq("is_home_visible", true)
          .order("display_order", { ascending: true }),
      ]);

      setCourses(coursesRes.data || []);
      setPosts(postsRes.data || []);
      setLiveSessions(liveRes.data || []);
      setSpecialties(specRes.data || []);
      setTeachers((teachersRes.data as TeacherProfileRow[] | null) || []);

      // Fetch current user's enrollments to mark cards correctly
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: enr } = await supabase
          .from("enrollments")
          .select("course_id")
          .eq("user_id", session.user.id);
        setEnrolledIds(new Set((enr || []).map((e) => e.course_id)));
      }
    })();
  }, []);

  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div className="hero-reference relative min-h-[500px] sm:min-h-[620px] lg:min-h-[720px] flex items-center">
          {/* Decorative background blobs */}
          <div className="absolute top-0 -start-20 w-96 h-96 bg-warm/15 rounded-full blur-3xl pointer-events-none animate-pulse" />
          <div className="absolute bottom-0 -end-20 w-[34rem] h-[34rem] bg-primary/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute inset-0 opacity-40 bg-dots brand-flight-lines pointer-events-none" />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-24 lg:py-32 w-full">
            <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 xl:gap-20 items-center">
              <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }}>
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
              </motion.div>

              <motion.div initial={{ opacity: 0, scale: 0.96, x: -16 }} animate={{ opacity: 1, scale: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.12, ease: "easeOut" }} className="relative hidden lg:block">
                <div className="absolute -top-6 -end-6 w-24 h-24 bg-warm/30 rounded-2xl blur-2xl" />
                <div className="absolute -bottom-6 -start-6 w-32 h-32 bg-primary/15 rounded-full blur-2xl" />
                <div className="relative hero-logo-frame rounded-[2.25rem] overflow-hidden shadow-2xl ring-1 ring-primary/15 bg-white/95 p-6 sm:p-8 backdrop-blur-sm">
                  <div className="rounded-3xl bg-gradient-to-br from-primary/5 via-transparent to-warm/5 p-4">
                    <img src="/logo.png" alt="شعار منصة معلوم التعليمية" width={768} height={768} className="w-full h-auto rounded-2xl object-contain drop-shadow-sm" />
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Live Sessions */}
      {liveSessions.length > 0 && (
        <section className="py-16 bg-gradient-to-b from-warm/5 to-transparent">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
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

      <PrivateLessonsSection />

      {/* Featured Courses */}
      <section className="py-20 lg:py-28 bg-gradient-to-b from-muted/40 via-muted/30 to-background">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-12 flex-wrap gap-4">
            <div>
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-1.5 mb-3">
                <span className="text-sm font-bold">{t("home.coursesBadge")}</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-foreground mb-3">{t("home.featuredCourses")}</h2>
              <p className="text-muted-foreground text-lg">{t("home.featuredSubtitle")}</p>
            </div>
            <Link to="/courses" className="hidden sm:block">
              <Button variant="outline" size="lg">{t("home.viewAll")}</Button>
            </Link>
          </div>

          {courses.length === 0 ? (
            <div className="bg-card rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
              {t("home.noCourses")}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {courses.map((course) => (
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
                  price={course.price === 0 ? "مجاني" : course.price}
                  currency={course.currency ?? undefined}
                  image={course.image_url || "/placeholder.svg"}
                  isEnrolled={enrolledIds.has(course.id)}
                />
              ))}
            </div>
          )}

          <div className="sm:hidden mt-8 text-center">
            <Link to="/courses">
              <Button variant="outline" size="lg" className="w-full">{t("home.viewAllCourses")}</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Latest Posts */}
      {posts.length > 0 && (
        <section className="py-20 lg:py-28 bg-background">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-12 flex-wrap gap-4">
              <div>
                <div className="inline-flex items-center gap-2 bg-accent/15 text-accent-foreground rounded-full px-4 py-1.5 mb-3">
                  <span className="text-sm font-bold">{t("home.blogBadge")}</span>
                </div>
                <h2 className="text-3xl md:text-4xl font-extrabold text-foreground mb-3">{t("home.latestPosts")}</h2>
                <p className="text-muted-foreground text-lg">{t("home.blogSubtitle")}</p>
              </div>
              <Link to="/blog" className="hidden sm:block">
                <Button variant="outline" size="lg">{t("home.allPosts")}</Button>
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map((p) => (
                <Link
                  key={p.id}
                  to="/blog/$postId"
                  params={{ postId: p.id }}
                  className="group bg-card rounded-2xl border border-border overflow-hidden card-hover block"
                >
                  {p.image_url && (
                    <div className="h-48 overflow-hidden bg-muted">
                      <img src={p.image_url} alt={p.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    </div>
                  )}
                  <div className="p-6">
                    <p className="text-xs text-muted-foreground mb-2 font-medium">
                      {p.published_at ? new Date(p.published_at).toLocaleDateString(locale) : ""}
                    </p>
                    <h3 className="font-bold text-card-foreground mb-2 line-clamp-2 group-hover:text-primary transition-colors">{p.title}</h3>
                    {p.excerpt && <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">{p.excerpt}</p>}
                    <span className="text-sm font-semibold text-primary mt-4 inline-flex items-center gap-1">
                      {t("home.readMore")}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="py-14 sm:py-20 lg:py-28 bg-gradient-to-b from-background to-muted/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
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

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featureKeys.map((feature) => (
              <div key={feature.titleKey} className="group relative bg-card rounded-2xl border border-border p-6 card-hover overflow-hidden">
                <div className="absolute top-0 end-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors" />
                <div className="relative w-14 h-14 rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center mb-4 text-primary text-2xl ring-1 ring-primary/10">
                  {feature.icon}
                </div>
                <h3 className="relative text-lg font-bold text-card-foreground mb-2">{t(feature.titleKey)}</h3>
                <p className="relative text-sm text-muted-foreground leading-relaxed">{t(feature.descKey)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <EliteTeachersSection teachers={teachers} />

      {/* CTA */}
      <section className="py-20 lg:py-28 bg-gradient-to-b from-background to-muted/30">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="relative gradient-hero rounded-3xl p-12 md:p-16 text-center overflow-hidden">
            {/* Decorative elements */}
            <div className="absolute top-0 -end-20 w-64 h-64 bg-warm/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 -start-20 w-64 h-64 bg-primary-foreground/10 rounded-full blur-3xl pointer-events-none" />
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
