import { Search, SlidersHorizontal, X } from "lucide-react";

export type PriceFilter = "all" | "free" | "paid";
export type CourseSort = "newest" | "price-asc" | "lessons-desc";

interface CoursesSearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  priceFilter: PriceFilter;
  onPriceFilterChange: (value: PriceFilter) => void;
  selectedCategory: string;
  onCategoryChange: (value: string) => void;
  categories: ({ value: string; count: number } | string)[];
  subjects?: { value: string; count: number }[]; selectedSubject?: string; onSubjectChange?: (v: string) => void;
  levels?: { value: string; count: number }[]; selectedLevel?: string; onLevelChange?: (v: string) => void;
  languages?: { value: string; count: number }[]; selectedLanguage?: string; onLanguageChange?: (v: string) => void;
  totalCount: number;
  filteredCount: number;
  onReset: () => void;
  sort?: CourseSort;
  onSortChange?: (v: CourseSort) => void;
  priceCounts?: { all: number; free: number; paid: number };
}

export function CoursesSearchAndFilters({
  searchQuery,
  onSearchChange,
  priceFilter,
  onPriceFilterChange,
  selectedCategory,
  onCategoryChange,
  categories, subjects = [], selectedSubject = "all", onSubjectChange = () => {},
  levels = [], selectedLevel = "all", onLevelChange = () => {},
  languages = [], selectedLanguage = "all", onLanguageChange = () => {},
  totalCount,
  filteredCount,
  onReset,
  sort,
  onSortChange,
  priceCounts,
}: CoursesSearchAndFiltersProps) {
  const hasActiveFilters =
    searchQuery.trim() !== "" || priceFilter !== "all" || selectedCategory !== "all" || selectedSubject !== "all" || selectedLevel !== "all" || selectedLanguage !== "all";

  return (
    <div className="mb-8 space-y-4 rounded-2xl border border-blue-200/70 bg-white/90 p-4 shadow-xs backdrop-blur-sm dark:border-blue-500/20 dark:bg-slate-900/80 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Search Bar */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0B3B91] dark:text-sky-400" />
          <input
            type="text" inputMode="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ابحث عن كورس، مادة، أو مدرس..."
            aria-label="ابحث عن كورس"
            className="h-11 w-full rounded-xl border border-blue-200/80 bg-slate-50/70 pe-10 ps-10 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[#0B3B91] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B3B91]/15 dark:border-slate-700 dark:bg-slate-950/70 dark:focus:border-sky-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="مسح البحث"
              className="absolute end-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Price Type Filter Pills */}
        <div className="flex items-center gap-1.5 rounded-xl border border-blue-100 bg-slate-50/80 p-1 dark:border-slate-800 dark:bg-slate-950/60">
          {(
            [
              { value: "all", label: priceCounts ? `الكل (${priceCounts.all})` : "الكل" },
              { value: "free", label: priceCounts ? `مجاني (${priceCounts.free})` : "مجاني" },
              { value: "paid", label: priceCounts ? `مدفوع (${priceCounts.paid})` : "مدفوع" },
            ] as const
          ).map((item) => {
            const active = priceFilter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onPriceFilterChange(item.value)}
                aria-pressed={active}
                className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                  active
                    ? "bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white shadow-md ring-2 ring-[#F28A13]/70"
                    : "text-slate-600 hover:bg-white hover:text-[#0B3B91] dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Tags + Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-500" />
            التصنيفات:
          </span>

          <button
            type="button"
            onClick={() => onCategoryChange("all")}
            aria-pressed={selectedCategory === "all"}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-all ${
              selectedCategory === "all"
                ? "bg-gradient-to-l from-[#F28A13] to-[#087BC0] text-white shadow-md ring-2 ring-[#102F78]/40"
                : "border border-blue-200/80 bg-white text-slate-700 hover:border-[#0B3B91]/40 hover:text-[#0B3B91] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            الكل
          </button>

          {categories.map((c) => { const cat = typeof c === "string" ? c : c.value; const count = typeof c === "string" ? null : c.count;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryChange(active ? "all" : cat)}
                aria-pressed={active}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-all ${
                  active
                    ? "bg-gradient-to-l from-[#F28A13] to-[#087BC0] text-white shadow-md ring-2 ring-[#102F78]/40"
                    : "border border-blue-200/80 bg-white text-slate-700 hover:border-[#0B3B91]/40 hover:text-[#0B3B91] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                {cat}{count !== null ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>

        {([
          { label: "المادة:", options: subjects, value: selectedSubject, onChange: onSubjectChange },
          { label: "المستوى:", options: levels, value: selectedLevel, onChange: onLevelChange },
          { label: "اللغة:", options: languages, value: selectedLanguage, onChange: onLanguageChange },
        ] as const).filter((g) => g.options.length > 1).map((g) => (
          <div key={g.label} className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{g.label}</span>
            <button type="button" aria-pressed={g.value === "all"} onClick={() => g.onChange("all")} className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold ${g.value === "all" ? "bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white shadow-md ring-2 ring-[#F28A13]/70" : "border border-blue-200/80 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}>الكل</button>
            {g.options.map(({ value, count }) => (
              <button key={value} type="button" aria-pressed={g.value === value} onClick={() => g.onChange(g.value === value ? "all" : value)} className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold ${g.value === value ? "bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white shadow-md ring-2 ring-[#F28A13]/70" : "border border-blue-200/80 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"}`}>{value} ({count})</button>
            ))}
          </div>
        ))}
        {sort && onSortChange && (
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            الترتيب:
            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value as CourseSort)}
              className="cursor-pointer rounded-full border border-blue-200/80 bg-white px-3 py-1 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              aria-label="ترتيب الكورسات"
            >
              <option value="newest">الأحدث</option>
              <option value="price-asc">السعر: من الأقل</option>
              <option value="lessons-desc">الأكثر دروسًا</option>
            </select>
          </label>
        )}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            عرض <strong className="text-foreground">{filteredCount}</strong> من{" "}
            <strong className="text-foreground">{totalCount}</strong>
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
            >
              <X className="h-3 w-3" />
              مسح كل الفلاتر
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
