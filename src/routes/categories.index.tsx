import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Atom, BookOpenCheck, Calculator, Languages, MonitorSmartphone, Sparkles } from "lucide-react";
import { getCourseTaxonomy } from "@/lib/courseSubject";

export const Route = createFileRoute("/categories/")({
  head: () => ({
    meta: [
      { title: "تصنيفات الكورسات — معلوم التعليمية" },
      {
        name: "description",
        content: "تصفح تصنيفات كورسات معلوم التعليمية: علوم ورياضيات ولغات ولغة عربية وتطوير ذاتي، كورسات التحصيلي وSAAT بشرح من الصفر.",
      },
    ],
  }),
  component: CategoriesIndex,
});

const CATEGORY_ICONS: Record<string, typeof Atom> = {
  "علوم": Atom,
  "رياضيات": Calculator,
  "لغات": Languages,
  "لغة عربية": BookOpenCheck,
  "تطوير ذاتي": MonitorSmartphone,
};

interface CategoryItem {
  name: string;
  slug: string;
  count: number;
}

function CategoriesIndex() {
  const [items, setItems] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      // One source of truth: derive categories from the published courses
      // themselves (same taxonomy as /courses filters), not the join table.
      const { data, error } = await supabase
        .from("courses")
        .select("title,category,level")
        .eq("is_published", true);
      if (error) {
        console.error(error);
        setLoadError("تعذر تحميل التصنيفات، حاول تحديث الصفحة.");
      } else {
        const map = new Map<string, CategoryItem>();
        (data || []).forEach((c) => {
          const tax = getCourseTaxonomy(c);
          const cur = map.get(tax.category) || { name: tax.category, slug: tax.categorySlug, count: 0 };
          cur.count += 1;
          map.set(tax.category, cur);
        });
        setItems(Array.from(map.values()).sort((a, b) => b.count - a.count));
      }
      setLoading(false);
    })();
  }, []);

  return (
    <div className="min-h-[80vh] bg-background">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-10">
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground mb-3">تصنيفات الكورسات</h1>
          <p className="text-muted-foreground">اختر التصنيف الذي يهمك واستكشف الكورسات المتاحة</p>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-muted/50 animate-pulse" />
            ))}
          </div>
        ) : loadError ? (
          <p className="text-center text-destructive">{loadError}</p>
        ) : items.length === 0 ? (
          <p className="text-center text-muted-foreground">لا توجد تصنيفات بعد.</p>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {items.map((c) => {
              const Icon = CATEGORY_ICONS[c.name] || Sparkles;
              return (
                <Link
                  key={c.slug}
                  to="/categories/$slug"
                  params={{ slug: c.slug }}
                  className="group p-6 rounded-2xl border border-border bg-card hover:border-primary hover:shadow-lg transition-all"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 shrink-0 rounded-2xl bg-gradient-to-br from-[#102F78] via-[#087BC0] to-[#13B9CE] text-white flex items-center justify-center shadow-md ring-2 ring-[#F28A13]/50 group-hover:scale-110 transition-transform">
                      <Icon className="h-7 w-7" />
                    </div>
                    <div>
                      <h2 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors">{c.name}</h2>
                      <p className="text-xs text-muted-foreground">{c.count} كورس</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
