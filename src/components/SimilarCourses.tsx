import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CourseCard } from "@/components/CourseCard";
import { getCourseTaxonomy } from "@/lib/courseSubject";

interface Props {
  courseId: string;
  categoryIds?: string[];
  title?: string;
  category?: string;
}

interface SimilarCourseItem {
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
}

export function SimilarCourses({ courseId, title = "", category = "" }: Props) {
  const [items, setItems] = useState<SimilarCourseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("courses")
        .select("id,title,description,instructor,category,level,students_count,lessons_count,is_free,price,currency,image_url,rating_avg,rating_count")
        .eq("is_published", true)
        .neq("id", courseId);
      const self = getCourseTaxonomy({ title, category });
      const scored = ((data as SimilarCourseItem[] | null) || [])
        .map((c) => {
          const tax = getCourseTaxonomy(c);
          let score = 0;
          if (tax.subjectKey === self.subjectKey && self.subjectKey !== "general") score += 4;
          if (tax.category === self.category) score += 2;
          if (tax.language === self.language) score += 1;
          return { c, score };
        })
        // Only genuinely related courses; never pad with random ones.
        .filter((x) => x.score >= 3)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map((x) => x.c);
      setItems(scored);
      setLoading(false);
    };
    load();
  }, [courseId, title, category]);

  if (loading || items.length === 0) return null;

  return (
    <div className="mt-12">
      <h2 className="text-xl font-bold text-foreground mb-4">كورسات مشابهة</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((c) => {
          const tax = getCourseTaxonomy(c);
          return (
            <CourseCard
              key={c.id}
              courseId={c.id}
              title={c.title}
              description={c.description || ""}
              instructor={c.instructor}
              category={tax.category}
              level={tax.level}
              students={c.students_count}
              lessons={c.lessons_count}
              price={c.is_free || c.price === 0 ? "مجاني" : c.price}
              currency={c.currency ?? undefined}
              image={c.image_url || ""}
              rating={Number(c.rating_avg) || 0}
              ratingCount={c.rating_count || 0}
            />
          );
        })}
      </div>
    </div>
  );
}
