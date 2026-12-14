import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InstallAppButton } from "@/components/InstallAppButton";
import { UserNotificationsBell } from "@/components/UserNotificationsBell";
import { HeaderChatButton } from "@/components/chat/HeaderChatButton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Award,
  BookOpen,
  BookOpenCheck,
  ChevronDown,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Presentation,
  Search,
  ShieldCheck,
  ShoppingCart,
  User as UserIcon,
  X,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { useAdmin } from "@/hooks/useAdmin";
import { useInstructor } from "@/hooks/useInstructor";
import { useCart } from "@/hooks/useCart";
import { BrandLogo } from "@/components/BrandLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslation } from "@/lib/i18n";
import { useSocialLinks } from "@/lib/social-links";

// Primary nav (always visible on desktop)
const primaryLinks = [
  { to: "/", labelKey: "nav.home" },
  { to: "/courses", labelKey: "nav.courses" },
  { to: "/private-lessons", labelKey: "nav.privateLessons" },
  { to: "/blog", labelKey: "nav.blog" },
  { to: "/contact", labelKey: "nav.contact" },
] as const;

// Secondary nav (inside "المزيد" dropdown)
const moreLinks = [
  { to: "/books", labelKey: "nav.books", icon: BookOpen, iconClass: "text-sky-600 dark:text-sky-400", badgeClass: "bg-sky-500/10" },
  { to: "/teach-with-us", labelKey: "nav.teachWithUs", icon: GraduationCap, iconClass: "text-emerald-600 dark:text-emerald-400", badgeClass: "bg-emerald-500/10" },
] as const;

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [headerQuery, setHeaderQuery] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();
  const { isInstructor } = useInstructor();
  const { count: cartCount } = useCart();
  const socialLinks = useSocialLinks();
  const { t } = useTranslation();
  // Chat + bell each open realtime/polling subscriptions, so mount only
  // the instance matching the viewport instead of desktop+mobile copies.
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const isMoreActive = moreLinks.some((l) => l.to === location.pathname);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setMobileOpen(false);
    toast.success("تم تسجيل الخروج بنجاح");
    navigate({ to: "/" });
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-white dark:bg-slate-900 shadow-[0_4px_24px_rgb(15_23_42_/_0.05)]">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 sm:h-[4.5rem] items-center justify-between gap-2 xl:grid xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-3">
          {/* Brand */}
          <Link
            to="/"
            className="flex items-center shrink-0 xl:justify-self-start"
            aria-label="معلوم"
          >
            <BrandLogo size="sm" subtitle={t("brand.subtitle")} />
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label={t("nav.menu")}
            className="hidden lg:flex min-w-0 items-center gap-0.5 rounded-2xl border border-border/60 bg-muted/40 p-1 xl:justify-self-center 2xl:gap-1"
          >
            {primaryLinks.map((link) => {
              const active = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`whitespace-nowrap px-2.5 py-1.5 rounded-xl text-sm font-medium transition-all 2xl:px-3.5 ${
                    active
                      ? "bg-card text-primary shadow-sm font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/70"
                  }`}
                >
                  {t(link.labelKey)}
                </Link>
              );
            })}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={`whitespace-nowrap px-2.5 py-1.5 rounded-xl text-sm font-medium transition-all flex items-center gap-1 2xl:px-3.5 ${
                    isMoreActive
                      ? "bg-card text-primary shadow-sm font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/70"
                  }`}
                >
                  {t("nav.more")}
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 z-50 rounded-2xl border-border shadow-elevated p-1.5"
              >
                {moreLinks.map(({ to, labelKey, icon: LinkIcon, iconClass, badgeClass }) => {
                  const active = location.pathname === to;
                  return (
                    <DropdownMenuItem key={to} asChild>
                      <Link
                        to={to}
                        className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer ${
                          active ? "bg-primary/10 text-primary font-medium" : ""
                        }`}
                      >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${badgeClass}`}>
                          <LinkIcon className={`h-4 w-4 ${iconClass}`} />
                        </span>
                        <span>{t(labelKey)}</span>
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          {/* Desktop Actions & Account */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0 min-w-0 max-w-full xl:justify-self-end 2xl:gap-2">
            {/* Social Links */}
            <div
              className="hidden 2xl:flex items-center gap-1 pe-1"
              aria-label="صفحاتنا على مواقع التواصل الاجتماعي"
            >
              {socialLinks.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  title={label}
                  className="flex h-8 w-8 items-center justify-center rounded-lg transition-all hover:scale-110 hover:bg-muted/80"
                >
                  <Icon className="h-5 w-5" />
                </a>
              ))}
            </div>

            <span className="hidden 2xl:inline-flex"><InstallAppButton variant="compact" /></span>
            <LanguageSwitcher />

            <DropdownMenu open={searchOpen} onOpenChange={setSearchOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-[#0B3B91] dark:text-sky-400 hover:bg-blue-500/20 active:scale-95 transition-all"
                  title="بحث عن الكورسات"
                  aria-label="بحث عن الكورسات"
                >
                  <Search className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-80 p-3 rounded-2xl bg-white dark:bg-slate-900 border-border shadow-elevated z-50"
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSearchOpen(false);
                    void navigate({ to: "/courses", search: headerQuery.trim() ? { q: headerQuery.trim() } : {} });
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="search"
                    value={headerQuery}
                    onChange={(e) => setHeaderQuery(e.target.value)}
                    placeholder="ابحث عن كورس أو مادة..."
                    autoFocus
                    className="h-9 flex-1 rounded-xl border border-input bg-background px-3 text-xs focus:border-[#0B3B91] focus:outline-none"
                  />
                  <Button type="submit" size="sm" variant="hero" className="h-9 rounded-xl px-3 text-xs">
                    بحث
                  </Button>
                </form>
              </DropdownMenuContent>
            </DropdownMenu>

            {isDesktop && (
              <>
                <HeaderChatButton userId={user?.id} isInstructor={isInstructor} isAdmin={isAdmin} />
                {user && <UserNotificationsBell userId={user.id} />}
              </>
            )}

            {user && (
              <Link
                to="/cart"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 active:scale-95 transition-all"
                title="سلة الشراء"
                aria-label="سلة الشراء"
              >
                <ShoppingCart className="h-4 w-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 bg-emerald-600 text-white text-[10px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-slate-900">
                    {cartCount}
                  </span>
                )}
              </Link>
            )}

            <div className="h-5 w-px bg-border/70 mx-0.5" />

            {authLoading ? (
              <div className="flex items-center gap-2" aria-busy="true" aria-label="جارٍ التحقق من الحساب">
                <div className="h-9 w-24 animate-pulse rounded-xl bg-muted" />
                <div className="h-9 w-28 animate-pulse rounded-xl bg-muted" />
              </div>
            ) : user ? (
              <div className="flex items-center gap-2 shrink-0">
                {isAdmin ? (
                  <Link to="/admin">
                    <Button variant="ghost" size="sm" className="gap-1.5 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 font-semibold">
                      <ShieldCheck className="h-4 w-4" />
                      <span className="hidden 2xl:inline">{t("nav.admin")}</span>
                    </Button>
                  </Link>
                ) : isInstructor ? (
                  <Link to="/instructor/students">
                    <Button variant="ghost" size="sm" className="gap-1.5 rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 font-semibold">
                      <Presentation className="h-4 w-4" />
                      <span className="hidden 2xl:inline">لوحة المعلم</span>
                    </Button>
                  </Link>
                ) : (
                  <Link to="/dashboard">
                    <Button variant="ghost" size="sm" className="gap-1.5 rounded-xl">
                      <LayoutDashboard className="h-4 w-4 text-primary" />
                      <span className="hidden 2xl:inline">{t("nav.dashboard")}</span>
                    </Button>
                  </Link>
                )}

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="hero" size="sm" className="gap-1.5 rounded-xl shrink-0 whitespace-nowrap">
                      <UserIcon className="h-4 w-4 shrink-0" />
                      <span className="whitespace-nowrap">{t("nav.profile")}</span>
                      <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-52 bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 z-50 rounded-2xl border-border shadow-elevated p-1.5"
                  >
                    <DropdownMenuItem asChild>
                      <Link to="/my-courses" className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer">
                        <BookOpenCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>{t("nav.myCourses")}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/certificates" className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer">
                        <Award className="h-4 w-4 text-amber-500" />
                        <span>{t("nav.certificates")}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/my-results" className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer">
                        <FileCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>{t("nav.myResults")}</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/profile" className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer">
                        <UserIcon className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                        <span>{t("nav.profile")}</span>
                      </Link>
                    </DropdownMenuItem>
                    {(isInstructor || isAdmin) && <DropdownMenuSeparator />}
                    {isInstructor && !isAdmin && (
                      <>
                        <DropdownMenuItem asChild>
                          <Link to="/instructor/students" className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer text-primary font-medium">
                            <Presentation className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                            <span>طلابي المرتبطون</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to="/instructor/live" className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer text-foreground font-medium">
                            <Presentation className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                            <span>{t("nav.teacher")}</span>
                          </Link>
                        </DropdownMenuItem>
                      </>
                    )}
                    {isAdmin && (
                      <DropdownMenuItem asChild>
                        <Link to="/admin" className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer text-primary font-medium">
                          <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          <span>{t("nav.admin")}</span>
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => void handleLogout()}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10 font-semibold"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>تسجيل الخروج</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="rounded-xl">
                    {t("nav.enter")}
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="hero" size="sm" className="rounded-xl">
                    {t("nav.signup")}
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile/Tablet Controls */}
          <div className="flex lg:hidden items-center gap-1.5 sm:gap-2">
            <InstallAppButton variant="compact" />
            <span className="hidden sm:inline-flex">
              <LanguageSwitcher />
            </span>
            <Link
              to="/courses"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-[#0B3B91] dark:text-sky-400 hover:bg-blue-500/20 active:scale-95 transition-all"
              title="بحث عن الكورسات"
              aria-label="بحث عن الكورسات"
            >
              <Search className="h-4 w-4" />
            </Link>
            {!isDesktop && (
              <>
                <HeaderChatButton userId={user?.id} isInstructor={isInstructor} isAdmin={isAdmin} />
                {user && <UserNotificationsBell userId={user.id} />}
              </>
            )}
            {user && (
              <Link
                to="/cart"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 active:scale-95 transition-all"
                title="سلة الشراء"
                aria-label="سلة الشراء"
              >
                <ShoppingCart className="h-4 w-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 bg-emerald-600 text-white text-[10px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-slate-900">
                    {cartCount}
                  </span>
                )}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary hover:bg-primary/15 active:scale-95 transition-all"
              aria-label="القائمة"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer Overlay */}
        {mobileOpen && (
          <div className="lg:hidden fixed inset-x-0 top-16 sm:top-[4.5rem] bottom-0 z-50 flex flex-col">
            <button
              type="button"
              aria-label="إغلاق القائمة"
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px] animate-in fade-in duration-200"
            />
            <div className="relative z-10 bg-white dark:bg-slate-900 border-t border-border/60 rounded-b-3xl shadow-2xl px-4 py-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] space-y-5 max-h-[85dvh] overflow-y-auto overscroll-contain animate-in slide-in-from-top-2 duration-200">
              {user && (
                <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-l from-primary/10 via-primary/5 to-transparent border border-primary/15 px-3.5 py-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-sm shadow-sm">
                    {(user.user_metadata?.full_name?.[0] || user.email?.[0] || "م").toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-foreground truncate">
                      {user.user_metadata?.full_name || "مرحباً بك"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
                  </div>
                </div>
              )}

              {/* Primary Links */}
              <div className="space-y-1.5">
                <p className="px-2 text-[11px] font-semibold text-muted-foreground">القائمة الرئيسية</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {primaryLinks.map((link) => (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={() => setMobileOpen(false)}
                      className={`min-h-[44px] flex items-center px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors active:scale-[0.99] ${
                        location.pathname === link.to
                          ? "bg-primary/10 text-primary font-semibold"
                          : "text-foreground/85 hover:bg-muted/60"
                      }`}
                    >
                      {t(link.labelKey)}
                    </Link>
                  ))}
                </div>
              </div>

              {/* More Links */}
              <div className="space-y-1.5">
                <p className="px-2 text-[11px] font-semibold text-muted-foreground">{t("nav.more")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {moreLinks.map(({ to, labelKey, icon: LinkIcon, iconClass, badgeClass }) => (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setMobileOpen(false)}
                      className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors active:scale-[0.98] ${
                        location.pathname === to
                          ? "bg-primary/10 text-primary font-semibold"
                          : "bg-muted/40 text-foreground/85 hover:bg-muted/70"
                      }`}
                    >
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${badgeClass}`}>
                        <LinkIcon className={`h-4 w-4 ${iconClass}`} />
                      </span>
                      <span className="truncate">{t(labelKey)}</span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Account Section */}
              {user && (
                <div className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold text-muted-foreground">{t("nav.profile")}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-muted/50 hover:bg-muted active:scale-[0.98]"
                    >
                      <LayoutDashboard className="h-4 w-4 text-primary shrink-0" />
                      <span>{t("nav.dashboard")}</span>
                    </Link>
                    <Link
                      to="/my-courses"
                      onClick={() => setMobileOpen(false)}
                      className="min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-muted/50 hover:bg-muted active:scale-[0.98]"
                    >
                      <BookOpenCheck className="h-4 w-4 text-primary shrink-0" />
                      <span>{t("nav.myCourses")}</span>
                    </Link>
                    <Link
                      to="/certificates"
                      onClick={() => setMobileOpen(false)}
                      className="min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-muted/50 hover:bg-muted active:scale-[0.98]"
                    >
                      <Award className="h-4 w-4 text-amber-500 shrink-0" />
                      <span>{t("nav.certificates")}</span>
                    </Link>
                    <Link
                      to="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-muted/50 hover:bg-muted active:scale-[0.98]"
                    >
                      <UserIcon className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>{t("nav.profile")}</span>
                    </Link>
                    {isInstructor && !isAdmin && (
                      <Link
                        to="/instructor/students"
                        onClick={() => setMobileOpen(false)}
                        className="col-span-2 min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-primary/10 text-primary active:scale-[0.99]"
                      >
                        <Presentation className="h-4 w-4 shrink-0" />
                        <span>{t("nav.teacher")} — طلابي المرتبطون</span>
                      </Link>
                    )}
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="col-span-2 min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-primary/10 text-primary active:scale-[0.99]"
                      >
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>{t("nav.admin")}</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="col-span-2 min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-destructive/10 text-destructive hover:bg-destructive/15 active:scale-[0.99]"
                    >
                      <LogOut className="h-4 w-4 shrink-0" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Install App CTA */}
              <InstallAppButton variant="full" />

              {/* Language + Social + Auth */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                <LanguageSwitcher showLabel />
                <div className="flex items-center gap-1.5" aria-label="صفحاتنا على مواقع التواصل الاجتماعي">
                  {socialLinks.map(({ label, href, icon: Icon }) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={label}
                      title={label}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60 transition-all active:scale-95 hover:bg-muted"
                    >
                      <Icon className="h-5 w-5" />
                    </a>
                  ))}
                </div>
              </div>

              {!user && (
                <div className="flex gap-2.5 pt-1">
                  <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" size="lg" className="w-full rounded-xl h-11">
                      دخول
                    </Button>
                  </Link>
                  <Link to="/signup" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button variant="hero" size="lg" className="w-full rounded-xl h-11">
                      سجّل مجاناً
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
