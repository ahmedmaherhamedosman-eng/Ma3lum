import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { PlayGame, GameCategory, GameLevel } from "@/lib/gameTypes";
import { useGameProgress } from "@/hooks/useGameSession";

interface DailyChallenge {
  title: string;
  description: string | null;
  bonus_xp: number;
  bonus_coins: number;
  game_id: string | null;
}

export const Route = createFileRoute("/play/")({
  head: () => ({
    meta: [
      { title: "الألعاب التعليمية للأطفال — معلوم" },
      { name: "description", content: "ألعاب تعليمية تفاعلية للأطفال 5–12 سنة: رياضيات، علوم، قراءة، تربية إسلامية. اجمع النقاط والشارات واربح الشهادات." },
      { property: "og:title", content: "الألعاب التعليمية للأطفال — معلوم" },
      { property: "og:description", content: "تعلّم وأنت تلعب مع منصة معلوم." },
    ],
  }),
  component: PlayHome,
});

const WORLD_ORDER = [
  "عالم الأرقام",
  "مملكة الحروف والكلمات",
  "مغامرات العلوم",
  "أعماق البحار",
  "رحلة الفضاء",
  "قلعة الذكاء والألغاز",
  "مدينة الاكتشاف",
  "عالم التحديات",
];
const WORLD_ICONS: Record<string, string> = {
  "عالم الأرقام": "🔢",
  "مملكة الحروف والكلمات": "🔤",
  "مغامرات العلوم": "🔬",
  "أعماق البحار": "🐠",
  "رحلة الفضاء": "🚀",
  "قلعة الذكاء والألغاز": "🧩",
  "مدينة الاكتشاف": "🏙️",
  "عالم التحديات": "🏆",
};
const DIFFICULTY: Record<string, { label: string; cls: string }> = {
  easy: { label: "سهل", cls: "bg-emerald-500/15 text-emerald-600" },
  medium: { label: "متوسط", cls: "bg-amber-500/15 text-amber-600" },
  hard: { label: "صعب", cls: "bg-rose-500/15 text-rose-600" },
};

type SortKey = "recommended" | "newest" | "xp" | "plays" | "title";

function gameMeta(g: PlayGame): { grade: number | null; world: string | null } {
  const c = (g.content ?? {}) as Record<string, unknown>;
  const grade =
    typeof c.grade === "number" ? c.grade : g.age_max !== null && g.age_max <= 7 ? 1 : g.age_min !== null && g.age_min >= 7 ? 2 : null;
  return { grade, world: typeof c.world === "string" ? c.world : null };
}

function PlayHome() {
  const { progress, guest, isAuthed } = useGameProgress();
  const [categories, setCategories] = useState<GameCategory[]>([]);
  const [games, setGames] = useState<PlayGame[]>([]);
  const [level, setLevel] = useState<GameLevel | null>(null);
  const [nextLevel, setNextLevel] = useState<GameLevel | null>(null);
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallenge | null>(null);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState<0 | 1 | 2>(0);
  const [categoryId, setCategoryId] = useState<string>("all");
  const [difficulty, setDifficulty] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("recommended");

  const xp = isAuthed ? progress?.xp || 0 : guest.xp;
  const coins = isAuthed ? progress?.coins || 0 : guest.coins;
  const stars = isAuthed ? progress?.stars || 0 : guest.stars;

  useEffect(() => {
    (async () => {
      const [cats, all, levels, dc] = await Promise.all([
        supabase.from("game_categories").select("*").eq("is_active", true).order("sort_order"),
        supabase.from("play_games").select("*").eq("is_published", true).order("sort_order"),
        supabase.from("game_levels").select("*").order("level_number"),
        supabase.from("daily_game_challenges").select("*, play_games(*)").eq("challenge_date", new Date().toISOString().slice(0, 10)).maybeSingle(),
      ]);
      setCategories(cats.data || []);
      setGames(all.data || []);
      const lvls = levels.data || [];
      const curLevelNum = isAuthed ? progress?.current_level || 1 : 1;
      setLevel(lvls.find((l) => l.level_number === curLevelNum) || lvls[0] || null);
      setNextLevel(lvls.find((l) => l.level_number === curLevelNum + 1) || null);
      setDailyChallenge((dc.data as DailyChallenge | null) ?? null);
      setLoading(false);
    })();
  }, [isAuthed, progress?.current_level]);

  const xpForNext = nextLevel ? nextLevel.min_xp : xp;
  const xpForCur = level?.min_xp || 0;
  const progressPct = nextLevel
    ? Math.min(100, Math.round(((xp - xpForCur) / Math.max(xpForNext - xpForCur, 1)) * 100))
    : 100;

  const filtered = useMemo(() => {
    const q = query.trim();
    const list = games.filter((g) => {
      const meta = gameMeta(g);
      if (grade !== 0 && meta.grade !== grade) return false;
      if (categoryId !== "all" && g.category_id !== categoryId) return false;
      if (difficulty !== "all" && g.difficulty !== difficulty) return false;
      if (q && !`${g.title} ${g.description ?? ""} ${meta.world ?? ""}`.includes(q)) return false;
      return true;
    });
    const sorted = [...list];
    if (sort === "newest") sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
    else if (sort === "xp") sorted.sort((a, b) => b.xp_reward - a.xp_reward);
    else if (sort === "plays") sorted.sort((a, b) => b.plays_count - a.plays_count);
    else if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title, "ar"));
    else sorted.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || a.sort_order - b.sort_order);
    return sorted;
  }, [games, query, grade, categoryId, difficulty, sort]);

  const grouped = useMemo(() => {
    const map = new Map<string, PlayGame[]>();
    for (const g of filtered) {
      const world = gameMeta(g).world ?? "ألعاب أخرى";
      map.set(world, [...(map.get(world) ?? []), g]);
    }
    return [...map.entries()].sort(
      (a, b) => (WORLD_ORDER.indexOf(a[0]) + 1 || 99) - (WORLD_ORDER.indexOf(b[0]) + 1 || 99),
    );
  }, [filtered]);

  const featured = games.filter((g) => g.is_featured).slice(0, 4);
  const dailyGame = useMemo(() => {
    if (!games.length) return null;
    const day = Math.floor(Date.now() / 86400000);
    return games[day % games.length];
  }, [games]);

  const resetFilters = () => {
    setQuery("");
    setGrade(0);
    setCategoryId("all");
    setDifficulty("all");
    setSort("recommended");
  };
  const hasFilters = query || grade !== 0 || categoryId !== "all" || difficulty !== "all";

  return (
    <div dir="rtl" className="min-h-[80vh] bg-background">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Banner + progress header */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#102F78] via-[#087BC0] to-[#13B9CE] p-6 sm:p-10 mb-6 text-white">
          <div className="absolute -top-10 -left-10 text-9xl opacity-10">🎮</div>
          <div className="absolute -bottom-6 -right-6 text-7xl opacity-10">⭐</div>
          <div className="relative">
            <h1 className="text-3xl sm:text-5xl font-black mb-2">🦉 عالم معلوم للأبطال</h1>
            <p className="text-base sm:text-lg opacity-90 mb-5 max-w-xl">
              {games.length} لعبة تعليمية للصفين الأول والثاني — تعلّم وأنت تلعب، اجمع النجوم واصعد المستويات
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="/games-world/index.html" className="bg-[#F28A13] text-white hover:bg-[#F28A13]/90 px-5 py-2.5 rounded-2xl font-bold text-sm">
                🗺️ خريطة المغامرات
              </a>
              <Link to="/play/leaderboard" className="bg-white/20 backdrop-blur hover:bg-white/30 px-5 py-2.5 rounded-2xl font-bold text-sm">
                🏆 المتصدرون
              </Link>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <StatCard icon={level?.icon || "⭐"} label={level?.name_ar || "مستكشف صغير"} value={`المستوى ${level?.level_number || 1}`} color="from-[#102F78]/15 to-[#102F78]/5" />
          <StatCard icon="✨" label="نقاط XP" value={xp.toString()} color="from-[#087BC0]/15 to-[#087BC0]/5" />
          <StatCard icon="💰" label="عملات" value={coins.toString()} color="from-[#F28A13]/15 to-[#F28A13]/5" />
          <StatCard icon="⭐" label="نجوم" value={stars.toString()} color="from-[#13B9CE]/15 to-[#13B9CE]/5" />
        </div>

        {nextLevel && (
          <div className="bg-card border border-border rounded-2xl p-4 mb-6">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-medium">التقدم نحو {nextLevel.name_ar} {nextLevel.icon}</span>
              <span className="text-muted-foreground">{xp} / {nextLevel.min_xp} XP</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-l from-[#087BC0] to-[#13B9CE] transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        {/* Daily challenge */}
        <div className="bg-gradient-to-br from-[#F28A13]/15 to-[#13B9CE]/10 border-2 border-[#F28A13]/30 rounded-3xl p-5 mb-8">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🎯</span>
              <div>
                <div className="text-xs font-bold text-[#F28A13]">تحدي اليوم</div>
                <h3 className="text-xl font-bold text-foreground">
                  {dailyChallenge?.title ?? (dailyGame ? `العب «${dailyGame.title}» واجمع النجوم` : "تحدي جديد كل يوم")}
                </h3>
                {(dailyChallenge?.description || dailyGame?.description) && (
                  <p className="text-sm text-muted-foreground">{dailyChallenge?.description ?? dailyGame?.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="bg-[#087BC0]/10 text-[#087BC0] px-3 py-1 rounded-full font-bold text-sm">
                +{dailyChallenge?.bonus_xp ?? dailyGame?.xp_reward ?? 0} XP
              </span>
              {(dailyChallenge?.game_id ?? dailyGame?.id) && (
                <Link
                  to="/play/$gameId"
                  params={{ gameId: (dailyChallenge?.game_id ?? dailyGame!.id) as string }}
                  className="bg-[#F28A13] text-white px-5 py-2 rounded-xl font-bold text-sm"
                >
                  ابدأ التحدي
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Worlds quick nav */}
        {grouped.length > 1 && (
          <nav className="flex gap-2 overflow-x-auto pb-2 mb-4" aria-label="عوالم الألعاب">
            {grouped.map(([world, list]) => (
              <a
                key={world}
                href={`#world-${world}`}
                className="shrink-0 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold hover:border-[#087BC0] transition-colors"
              >
                {WORLD_ICONS[world] ?? "🎲"} {world} <span className="text-muted-foreground font-medium">({list.length})</span>
              </a>
            ))}
          </nav>
        )}

        {/* Filters */}
        <div className="bg-card border border-border rounded-3xl p-4 mb-8 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="🔍 ابحث عن لعبة…"
              className="flex-1 rounded-2xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-[#087BC0]"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-2xl border border-border bg-background px-4 py-2.5 text-sm font-bold"
              aria-label="ترتيب الألعاب"
            >
              <option value="recommended">الترتيب: الموصى به</option>
              <option value="newest">الأحدث</option>
              <option value="xp">الأعلى نقاطًا</option>
              <option value="plays">الأكثر لعبًا</option>
              <option value="title">أبجدي</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground">الصف:</span>
            {([0, 1, 2] as const).map((g) => (
              <Chip key={g} active={grade === g} onClick={() => setGrade(g)}>
                {g === 0 ? "الكل" : g === 1 ? "الأول الابتدائي" : "الثاني الابتدائي"}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground">المادة:</span>
            <Chip active={categoryId === "all"} onClick={() => setCategoryId("all")}>الكل</Chip>
            {categories.map((c) => (
              <Chip key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                {c.icon} {c.name_ar}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground">الصعوبة:</span>
            <Chip active={difficulty === "all"} onClick={() => setDifficulty("all")}>الكل</Chip>
            {Object.entries(DIFFICULTY).map(([key, d]) => (
              <Chip key={key} active={difficulty === key} onClick={() => setDifficulty(key)}>{d.label}</Chip>
            ))}
            {hasFilters && (
              <button onClick={resetFilters} className="text-xs font-bold text-[#F28A13] underline underline-offset-2">
                إعادة تعيين الفلاتر
              </button>
            )}
          </div>
        </div>

        {loading && <div className="text-center text-muted-foreground py-10">جارٍ تحميل الألعاب… 🎮</div>}

        {!loading && games.length === 0 && (
          <EmptyState title="لا توجد ألعاب منشورة بعد" hint="سيتم إضافة الألعاب قريبًا، ترقّبنا!" />
        )}

        {!loading && games.length > 0 && filtered.length === 0 && (
          <EmptyState title="لا توجد ألعاب مطابقة 🔍" hint="جرّب تغيير البحث أو الفلاتر">
            <button onClick={resetFilters} className="mt-4 bg-[#087BC0] text-white px-5 py-2 rounded-xl font-bold text-sm">
              عرض كل الألعاب
            </button>
          </EmptyState>
        )}

        {!loading && !hasFilters && featured.length > 0 && (
          <section className="mb-10">
            <h2 className="text-2xl font-bold text-foreground mb-4">🌟 ألعاب مميزة</h2>
            <GameGrid games={featured} categories={categories} />
          </section>
        )}

        {/* Games grouped by world */}
        {grouped.map(([world, list]) => (
          <section key={world} id={`world-${world}`} className="mb-10 scroll-mt-24">
            <div className="flex items-end justify-between gap-3 mb-4">
              <h2 className="text-2xl font-bold text-foreground">
                {WORLD_ICONS[world] ?? "🎲"} {world}
              </h2>
              <span className="shrink-0 rounded-full bg-[#087BC0]/10 text-[#087BC0] px-3 py-1 text-xs font-bold">
                {list.length} لعبة
              </span>
            </div>
            <GameGrid games={list} categories={categories} />
          </section>
        ))}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 text-sm font-bold border transition-colors ${
        active
          ? "bg-[#102F78] text-white border-[#102F78]"
          : "bg-background border-border hover:border-[#087BC0]"
      }`}
    >
      {children}
    </button>
  );
}

function EmptyState({ title, hint, children }: { title: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="text-center py-16 bg-muted/30 rounded-3xl mb-10">
      <div className="text-6xl mb-3">🎮</div>
      <p className="font-bold text-foreground">{title}</p>
      <p className="text-muted-foreground text-sm mt-1">{hint}</p>
      {children}
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: string; label: string; value: string; color: string }) {
  return (
    <div className={`bg-gradient-to-br ${color} border border-border rounded-2xl p-4 text-center`}>
      <div className="text-3xl mb-1">{icon}</div>
      <div className="text-lg font-bold text-foreground">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function GameGrid({ games, categories }: { games: PlayGame[]; categories: GameCategory[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {games.map((g) => {
        const cat = categories.find((c) => c.id === g.category_id);
        const meta = gameMeta(g);
        const diff = DIFFICULTY[g.difficulty];
        return (
          <Link
            key={g.id}
            to="/play/$gameId"
            params={{ gameId: g.id }}
            className="group bg-card border-2 border-border rounded-3xl overflow-hidden hover:border-[#087BC0] hover:shadow-lg transition-all"
          >
            <div
              className="aspect-[4/3] flex items-center justify-center text-6xl relative"
              style={{ background: cat ? `linear-gradient(135deg, ${cat.color}30, ${cat.color}10)` : undefined }}
            >
              {g.cover_url ? (
                <img src={g.cover_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="group-hover:scale-110 transition-transform">{cat?.icon || "🎯"}</span>
              )}
              {g.is_new && (
                <span className="absolute top-2 right-2 bg-[#F28A13] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">جديد</span>
              )}
              {diff && (
                <span className={`absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${diff.cls}`}>{diff.label}</span>
              )}
            </div>
            <div className="p-3">
              <h3 className="font-bold text-foreground text-sm line-clamp-1 mb-1">{g.title}</h3>
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-muted-foreground truncate">
                  {cat?.name_ar ?? ""}
                  {meta.grade ? ` • الصف ${meta.grade === 1 ? "الأول" : "الثاني"}` : ""}
                </span>
                <span className="text-[#087BC0] font-bold shrink-0">+{g.xp_reward} XP</span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
