import { Link, useLocation } from "@tanstack/react-router";
import { BookOpen, Calendar, FileCheck2, GraduationCap, Home, LayoutDashboard, User, Video } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useInstructor } from "@/hooks/useInstructor";
import { useAdmin } from "@/hooks/useAdmin";
import { useTranslation } from "@/lib/i18n";

export function MobileBottomNav() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { isInstructor } = useInstructor();
  const { isAdmin } = useAdmin();
  const { t } = useTranslation();

  // Hide on admin routes (which have their own mobile nav) and lesson viewer
  if (
    location.pathname.startsWith("/admin") ||
    location.pathname.includes("/lessons/")
  ) {
    return null;
  }

  const items =
    isInstructor && !isAdmin
      ? [
          { to: "/", label: t("nav.home"), icon: Home, exact: true, iconClass: "text-blue-600 dark:text-blue-400", pillClass: "bg-blue-500/15" },
          { to: "/instructor/students", label: "طلابي", icon: GraduationCap, exact: false, iconClass: "text-emerald-600 dark:text-emerald-400", pillClass: "bg-emerald-500/15" },
          { to: "/instructor/live", label: "حصصي", icon: Video, exact: false, iconClass: "text-rose-600 dark:text-rose-400", pillClass: "bg-rose-500/15" },
          { to: "/instructor/private-lessons", label: "الجدول", icon: Calendar, exact: false, iconClass: "text-amber-600 dark:text-amber-400", pillClass: "bg-amber-500/15" },
          { to: "/profile", label: "حسابي", icon: User, exact: false, iconClass: "text-sky-600 dark:text-sky-400", pillClass: "bg-sky-500/15" },
        ]
      : [
          { to: "/", label: t("nav.home"), icon: Home, exact: true, iconClass: "text-blue-600 dark:text-blue-400", pillClass: "bg-blue-500/15" },
          { to: "/courses", label: t("nav.courses"), icon: BookOpen, exact: false, iconClass: "text-indigo-600 dark:text-indigo-400", pillClass: "bg-indigo-500/15" },
          { to: "/quizzes", label: t("nav.quizzes"), icon: FileCheck2, exact: false, iconClass: "text-emerald-600 dark:text-emerald-400", pillClass: "bg-emerald-500/15" },
          {
            to: isAuthenticated ? "/dashboard" : "/login",
            label: isAuthenticated ? t("nav.dashboard") : t("nav.enter"),
            icon: LayoutDashboard,
            exact: false,
            iconClass: "text-violet-600 dark:text-violet-400",
            pillClass: "bg-violet-500/15",
          },
          {
            to: isAuthenticated ? "/my-results" : "/signup",
            label: isAuthenticated ? t("nav.myResults") : t("nav.newAccount"),
            icon: User,
            exact: false,
            iconClass: "text-sky-600 dark:text-sky-400",
            pillClass: "bg-sky-500/15",
          },
        ];

  return (
    <nav
      aria-label="التنقل السريع للجوال"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/80 bg-white/95 dark:bg-slate-900/95 sm:bg-white/90 sm:dark:bg-slate-900/90 sm:backdrop-blur-xl px-1.5 pt-1 pb-[max(env(safe-area-inset-bottom),0.35rem)] shadow-[0_-8px_28px_rgb(15_23_42_/_0.08)]"
    >
      <div className="grid grid-cols-5 h-[3.75rem] items-center">
        {items.map(({ to, label, icon: Icon, exact, iconClass, pillClass }) => {
          const active = exact
            ? location.pathname === to
            : location.pathname.startsWith(to);

          return (
            <Link
              key={to}
              to={to}
              preload="viewport"
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-1 rounded-xl transition-all active:scale-95 ${
                active ? "text-[#102F78] dark:text-white font-extrabold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-all duration-200 ${
                  active ? "bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white shadow-md shadow-[#087BC0]/30 ring-2 ring-[#F28A13]/70 scale-105" : "opacity-80"
                }`}
              >
                <Icon className={`h-[18px] w-[18px] ${active ? "text-white" : iconClass}`}  strokeWidth={active ? 2.4 : 2} />
              </span>
              <span className="text-[10.5px] leading-none truncate max-w-[64px]">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
