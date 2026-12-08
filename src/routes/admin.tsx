import { createFileRoute, Outlet, Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Crown, ExternalLink, Grid2X2, User as UserIcon, X } from "lucide-react";
import { useAdmin } from "@/hooks/useAdmin";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminNotificationsBell } from "@/components/admin/AdminNotificationsBell";
import { useIsMobile } from "@/hooks/use-mobile";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

interface SidebarLink {
  to: string;
  label: string;
  icon: string;
  exact?: boolean;
}

interface SidebarGroup {
  title: string;
  links: SidebarLink[];
}

const sidebarGroups: SidebarGroup[] = [
  {
    title: "نظرة عامة",
    links: [{ to: "/admin", label: "الإحصائيات", icon: "📊", exact: true }],
  },
  {
    title: "المستخدمون",
    links: [
      { to: "/admin/students", label: "الطلاب", icon: "👨‍🎓" },
      { to: "/admin/teachers", label: "المعلمون", icon: "👨‍🏫" },
      { to: "/admin/quiz-results", label: "نتائج الطلاب", icon: "📊" },
      { to: "/admin/messages", label: "مراقبة المحادثات", icon: "💬" },
      { to: "/admin/reviews", label: "التقييمات", icon: "⭐" },
    ],
  },
  {
    title: "المحتوى التعليمي",
    links: [
      { to: "/admin/courses", label: "الكورسات", icon: "📚" },
      { to: "/admin/quizzes", label: "اختبارات MCQ", icon: "📝" },
      { to: "/admin/html-quizzes", label: "اختبارات HTML", icon: "🧩" },
      { to: "/admin/games", label: "الألعاب التعليمية", icon: "🎮" },
      { to: "/admin/books", label: "الكتب", icon: "📖" },
      { to: "/admin/categories", label: "التصنيفات", icon: "🏷️" },
      { to: "/admin/posts", label: "المدونة", icon: "📰" },
    ],
  },
  {
    title: "الحصص والعمليات",
    links: [
      { to: "/admin/private-lessons", label: "الحصص الخصوصية", icon: "🎯" },
      { to: "/admin/lesson-requests", label: "طلبات الحصص", icon: "📨" },
      { to: "/admin/live", label: "الحصص المباشرة", icon: "🔴" },
      { to: "/admin/payments", label: "المدفوعات", icon: "💳" },
      { to: "/admin/coupons", label: "الكوبونات", icon: "🎟️" },
      { to: "/admin/social-links", label: "منصات التواصل", icon: "🌐" },
    ],
  },
];

const mobileQuickLinks: SidebarLink[] = [
  { to: "/admin", label: "الإحصائيات", icon: "📊", exact: true },
  { to: "/admin/students", label: "الطلاب", icon: "👨‍🎓" },
  { to: "/admin/teachers", label: "المعلمون", icon: "👨‍🏫" },
  { to: "/admin/courses", label: "الكورسات", icon: "📚" },
];

function AdminLayout() {
  const { isAdmin, isLoading, userId } = useAdmin();
  const location = useLocation();
  const isMobile = useIsMobile();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminProfile, setAdminProfile] = useState<{ full_name: string; avatar_url: string | null } | null>(null);

  useEffect(() => {
    if (!userId || !isAdmin) return;
    supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setAdminProfile(data);
      });
  }, [userId, isAdmin]);

  // The admin login screen lives under this route so it can share the app shell,
  // but it must remain accessible before an admin session exists.
  if (location.pathname === "/admin/login") {
    return <Outlet />;
  }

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

  if (!isAdmin) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="text-center bg-card rounded-2xl border border-border p-8 max-w-md">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🔒</span>
          </div>
          <h1 className="text-xl font-bold text-foreground mb-2">غير مصرح لك</h1>
          <p className="text-muted-foreground text-sm mb-6">
            هذه الصفحة للمدير فقط. سجّل دخولك بحساب المدير.
          </p>
          <Link
            to="/admin/login"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            تسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex">
      {/* Desktop Sidebar */}
      <aside className="w-72 border-e border-border bg-white dark:bg-slate-900 p-4 hidden md:block shrink-0">
        <div className="mb-4 rounded-2xl gradient-hero p-4 text-primary-foreground shadow-elevated space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">لوحة التحكم</h2>
              <p className="text-xs text-primary-foreground/75">إدارة منصة معلوم</p>
            </div>
            {!isMobile && <AdminNotificationsBell />}
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-white/15 backdrop-blur-sm px-2.5 py-2 border border-white/15">
            <div className="h-9 w-9 rounded-full bg-white/20 overflow-hidden flex items-center justify-center shrink-0 font-bold text-sm">
              {adminProfile?.avatar_url ? (
                <img src={adminProfile.avatar_url} alt={adminProfile.full_name} className="h-full w-full object-cover" />
              ) : (
                <span>{adminProfile?.full_name?.[0] || "أ"}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate">{adminProfile?.full_name || "مدير المنصة"}</p>
              <p className="text-[10px] text-amber-200 font-semibold flex items-center gap-1">
                <Crown className="h-3 w-3 shrink-0" />
                مدير النظام • Admin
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

        <nav className="space-y-5">
          {sidebarGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.links.map((link) => {
                  const isActive = link.exact
                    ? location.pathname === link.to
                    : location.pathname.startsWith(link.to);
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                        isActive
                          ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/80 hover:translate-x-0.5"
                      }`}
                    >
                      <span className="text-base">{link.icon}</span>
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Mobile Bottom Nav */}
      <div className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-border z-40 px-2 pt-1 pb-[max(env(safe-area-inset-bottom),0.25rem)] shadow-[0_-10px_30px_rgb(15_23_42_/_0.08)]">
        <div className="flex justify-around items-center">
          {mobileQuickLinks.map((link) => {
            const isActive = link.exact
              ? location.pathname === link.to
              : location.pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`flex flex-col items-center gap-0.5 px-2 py-1.5 text-xs ${
                  isActive ? "text-primary font-semibold" : "text-muted-foreground"
                }`}
              >
                <span className="text-lg">{link.icon}</span>
                <span className="truncate max-w-[60px]">{link.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Grid2X2 className="h-5 w-5" />
            <span>المزيد</span>
          </button>
        </div>
      </div>

      {/* Mobile Full Sections Drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/50 flex items-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full max-h-[82vh] overflow-y-auto rounded-t-3xl bg-white dark:bg-slate-900 border-t border-border p-5 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-bold text-foreground">أقسام لوحة التحكم</h3>
                <p className="text-xs text-muted-foreground">اختر القسم المطلوب</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {sidebarGroups.map((group) => (
              <div key={group.title} className="space-y-2">
                <p className="text-xs font-bold text-muted-foreground">{group.title}</p>
                <div className="grid grid-cols-2 gap-2">
                  {group.links.map((link) => {
                    const isActive = link.exact
                      ? location.pathname === link.to
                      : location.pathname.startsWith(link.to);
                    return (
                      <Link
                        key={link.to}
                        to={link.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          isActive
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "border-border bg-background/60 text-foreground"
                        }`}
                      >
                        <span>{link.icon}</span>
                        <span className="truncate">{link.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Content */}
      <main className="flex-1 min-w-0 bg-gradient-to-b from-background via-background to-primary/[0.025] p-4 sm:p-6 lg:p-8 overflow-x-hidden overflow-y-auto pb-24 md:pb-8">
        {isMobile && (
          <div className="flex justify-end mb-3">
            <AdminNotificationsBell />
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
