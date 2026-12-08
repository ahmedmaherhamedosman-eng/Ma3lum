import { createFileRoute, Outlet, Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ExternalLink, GraduationCap, Presentation, User as UserIcon } from "lucide-react";
import { useInstructor } from "@/hooks/useInstructor";
import { useAdmin } from "@/hooks/useAdmin";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/instructor")({
  component: InstructorLayout,
});

const sidebarLinks = [
  { to: "/instructor/students", label: "طلابي المرتبطون", icon: "👨‍🎓" },
  { to: "/instructor/live", label: "حصصي المباشرة", icon: "🔴" },
  { to: "/instructor/private-lessons", label: "إدارة الحصص", icon: "🗓️" },
];

function InstructorLayout() {
  const { isInstructor, isLoading, userId } = useInstructor();
  const { isAdmin } = useAdmin();
  const location = useLocation();
  const [teacherInfo, setTeacherInfo] = useState<{
    fullName: string;
    avatarUrl: string | null;
    subject: string | null;
  } | null>(null);

  useEffect(() => {
    if (!userId || (!isInstructor && !isAdmin)) return;
    (async () => {
      const [{ data: profile }, { data: app }] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url").eq("user_id", userId).maybeSingle(),
        supabase
          .from("teacher_applications")
          .select("full_name, teaching_subject, specialization, profile_image_url")
          .eq("instructor_user_id", userId)
          .eq("status", "accepted")
          .limit(1)
          .maybeSingle(),
      ]);
      setTeacherInfo({
        fullName: app?.full_name || profile?.full_name || "معلم معتمد",
        avatarUrl: app?.profile_image_url || profile?.avatar_url || null,
        subject: app?.teaching_subject || app?.specialization || null,
      });
    })();
  }, [userId, isInstructor, isAdmin]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="space-y-4 w-full max-w-md">
          <Skeleton className="h-8 w-48 mx-auto" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!isInstructor && !isAdmin) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="text-center bg-card rounded-2xl border border-border p-8 max-w-md">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🔒</span>
          </div>
          <h1 className="text-xl font-bold text-foreground mb-2">صفحة المدرسين</h1>
          <p className="text-muted-foreground text-sm mb-6">
            يجب أن تكون مدرساً للوصول لهذه الصفحة. تواصل مع الإدارة لتفعيل حسابك كمدرس.
          </p>
          <Link to="/" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            الرئيسية
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex">
      <aside className="w-72 bg-white dark:bg-slate-900 border-e border-border p-4 hidden md:block shrink-0">
        <div className="mb-5 rounded-2xl gradient-hero p-4 text-primary-foreground shadow-elevated space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">لوحة المعلم</h2>
              <p className="text-xs text-primary-foreground/75">إدارة طلابك وحصصك</p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Presentation className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-white/15 backdrop-blur-sm px-2.5 py-2 border border-white/15">
            <div className="h-9 w-9 rounded-full bg-white/20 overflow-hidden flex items-center justify-center shrink-0 font-bold text-sm">
              {teacherInfo?.avatarUrl ? (
                <img src={teacherInfo.avatarUrl} alt={teacherInfo.fullName} className="h-full w-full object-cover" />
              ) : (
                <span>{teacherInfo?.fullName?.[0] || "م"}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate">{teacherInfo?.fullName || "معلم معتمد"}</p>
              <p className="text-[10px] text-sky-100 font-semibold flex items-center gap-1 truncate">
                <GraduationCap className="h-3 w-3 shrink-0" />
                {teacherInfo?.subject ? `معلم • ${teacherInfo.subject}` : "معلم معتمد • Instructor"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
            <Link
              to="/profile"
              className="flex items-center justify-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 py-1.5 transition"
            >
              <UserIcon className="h-3.5 w-3.5" />
              <span>ملفي</span>
            </Link>
            <Link
              to="/"
              className="flex items-center justify-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 py-1.5 transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>الموقع</span>
            </Link>
          </div>
        </div>

        <nav className="space-y-1.5">
          {sidebarLinks.map((link) => {
            const isActive = location.pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/80"
                }`}
              >
                <span className="text-base">{link.icon}</span>
                {link.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 min-w-0 bg-gradient-to-b from-background via-background to-primary/[0.025] p-4 sm:p-6 lg:p-8 overflow-auto">
        <div className="md:hidden mb-4 flex items-center gap-2 overflow-x-auto pb-2 border-b border-border">
          {sidebarLinks.map((link) => {
            const isActive = location.pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive ? "bg-primary text-primary-foreground shadow-sm" : "bg-card border border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{link.icon}</span>
                {link.label}
              </Link>
            );
          })}
        </div>
        <Outlet />
      </main>
    </div>
  );
}
