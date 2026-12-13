import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Plus, Search, Save, Trash2, Sparkles, UserCheck, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUpload } from "@/components/ImageUpload";
import { BADGE_OPTIONS, type TeacherAdminRow, type TeacherFormState } from "./types";
import { Field, NumberField, SectionGroup, TeacherAvatar } from "./FormFields";

interface ApprovedTeachersTabProps {
  approvedTeachers: TeacherAdminRow[];
  selectedTeacherId: string | null;
  isEditing: boolean;
  approvedForm: TeacherFormState;
  setApprovedForm: Dispatch<SetStateAction<TeacherFormState>>;
  saving: boolean;
  onSelectTeacher: (id: string | null) => void;
  onReset: () => void;
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
  onToggleHomeVisible: (teacher: TeacherAdminRow) => Promise<void>;
}

type VisibilityFilter = "all" | "visible" | "hidden";

export function ApprovedTeachersTab({
  approvedTeachers,
  selectedTeacherId,
  isEditing,
  approvedForm,
  setApprovedForm,
  saving,
  onSelectTeacher,
  onReset,
  onSave,
  onDelete,
  onToggleHomeVisible,
}: ApprovedTeachersTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>("all");

  const stats = useMemo(() => {
    const visibleCount = approvedTeachers.filter((t) => t.is_home_visible).length;
    const hiddenCount = approvedTeachers.length - visibleCount;
    return {
      total: approvedTeachers.length,
      visible: visibleCount,
      hidden: hiddenCount,
    };
  }, [approvedTeachers]);

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedTeachers.filter((teacher) => {
      if (visibilityFilter === "visible" && !teacher.is_home_visible) return false;
      if (visibilityFilter === "hidden" && teacher.is_home_visible) return false;
      if (!q) return true;
      return (
        teacher.full_name?.toLowerCase().includes(q) ||
        teacher.email?.toLowerCase().includes(q) ||
        teacher.specialization?.toLowerCase().includes(q) ||
        teacher.teaching_subject?.toLowerCase().includes(q) ||
        teacher.city?.toLowerCase().includes(q)
      );
    });
  }, [approvedTeachers, searchQuery, visibilityFilter]);

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setVisibilityFilter("all")}
          className={`group rounded-2xl border bg-white px-4 py-3.5 text-right shadow-sm transition-all hover:shadow-md ${
            visibilityFilter === "all"
              ? "border-[#2455B8] ring-2 ring-[#2455B8]/20"
              : "border-slate-200/80 hover:border-[#2455B8]/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">إجمالي المعلمين المقبولين</p>
            <span className="h-2.5 w-2.5 rounded-full bg-[#2455B8]" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-[#17275B]">{stats.total}</p>
        </button>

        <button
          type="button"
          onClick={() => setVisibilityFilter("visible")}
          className={`group rounded-2xl border bg-white px-4 py-3.5 text-right shadow-sm transition-all hover:shadow-md ${
            visibilityFilter === "visible"
              ? "border-emerald-500 ring-2 ring-emerald-500/20"
              : "border-slate-200/80 hover:border-emerald-500/40"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">ظاهرون في النخبة</p>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{stats.visible}</p>
        </button>

        <button
          type="button"
          onClick={() => setVisibilityFilter("hidden")}
          className={`group rounded-2xl border bg-white px-4 py-3.5 text-right shadow-sm transition-all hover:shadow-md ${
            visibilityFilter === "hidden"
              ? "border-slate-500 ring-2 ring-slate-400/25"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">مخفيون من الرئيسية</p>
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-700">{stats.hidden}</p>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، التخصص، المادة..."
            className="pr-9 h-9 bg-slate-50/70 border-slate-200 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `الكل (${stats.total})` },
              { id: "visible", label: `ظاهر في النخبة (${stats.visible})` },
              { id: "hidden", label: `مخفي (${stats.hidden})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setVisibilityFilter(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                visibilityFilter === item.id
                  ? "bg-[#17275B] text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#17275B]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.15fr] items-start">
        {/* Left: Teachers List */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 px-1">
            <div>
              <h2 className="font-bold text-[#17275B] text-sm">قائمة المعلمين</h2>
              <p className="text-xs text-slate-500">اختر معلماً لتعديله أو التحكم بظهوره</p>
            </div>
            <span className="rounded-full bg-[#2455B8]/10 px-3 py-1 text-xs font-bold text-[#2455B8]">
              {filteredTeachers.length} معلم
            </span>
          </div>

          {filteredTeachers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              لا يوجد معلمون مطابقون للبحث أو التصنيف المحدد.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[72vh] overflow-y-auto pl-1">
              {filteredTeachers.map((teacher) => {
                const isSelected = selectedTeacherId === teacher.id;
                return (
                  <div
                    key={teacher.id}
                    onClick={() => onSelectTeacher(teacher.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectTeacher(teacher.id);
                      }
                    }}
                    className={`w-full cursor-pointer rounded-xl border p-3.5 text-right transition-all ${
                      isSelected
                        ? "border-[#2455B8]/40 border-r-4 border-r-[#F28B19] bg-[#2455B8]/[0.04] shadow-sm"
                        : "border-slate-200/80 bg-slate-50/40 hover:border-[#2455B8]/30 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <TeacherAvatar name={teacher.full_name} imageUrl={teacher.profile_image_url} />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-foreground truncate">{teacher.full_name}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {teacher.specialization || "غير محدد"} • {teacher.teaching_subject || "غير محدد"}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onToggleHomeVisible(teacher);
                        }}
                        title={teacher.is_home_visible ? "اضغط لإخفائه من الصفحة الرئيسية" : "اضغط لإظهاره في معلمين النخبة"}
                        className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80 ${
                          teacher.is_home_visible
                            ? "bg-emerald-500/15 text-emerald-700"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {teacher.is_home_visible ? (
                          <>
                            <UserCheck className="h-3 w-3" />
                            ظاهر في النخبة
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            مخفي
                          </>
                        )}
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="rounded-md bg-muted/70 px-2 py-0.5">الترتيب: #{teacher.display_order}</span>
                      {teacher.badge && (
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary">
                          {teacher.badge}
                        </span>
                      )}
                      {teacher.city && <span className="rounded-md bg-muted/70 px-2 py-0.5">{teacher.city}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Edit / Create Form */}
        <section className="rounded-2xl border border-border bg-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {isEditing ? `تعديل بيانات: ${approvedForm.full_name || "المعلم"}` : "إضافة معلم جديد"}
              </h2>
              <p className="text-xs text-muted-foreground">
                تظهر هذه البيانات في بطاقة المعلم وفي قسم نخبة المعلمين عند التفعيل
              </p>
            </div>
            {isEditing && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onDelete}
                disabled={saving}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4 ms-1" />
                حذف المعلم
              </Button>
            )}
          </div>

          {/* Group 1: Basic & Contact */}
          <SectionGroup title="البيانات الأساسية والتواصل">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="اسم المعلم *">
                <Input
                  value={approvedForm.full_name}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, full_name: e.target.value }))}
                  placeholder="الاسم الكامل"
                />
              </Field>
              <Field label="البريد الإلكتروني">
                <Input
                  value={approvedForm.email}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, email: e.target.value }))}
                  dir="ltr"
                  placeholder="name@example.com"
                />
              </Field>
              <Field label="التخصص *">
                <Input
                  value={approvedForm.specialization}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, specialization: e.target.value }))}
                  placeholder="مثال: الرياضيات"
                />
              </Field>
              <Field label="المادة أو الموضوع *">
                <Input
                  value={approvedForm.teaching_subject}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, teaching_subject: e.target.value }))}
                  placeholder="مثال: الجبر والهندسة"
                />
              </Field>
              <Field label="رقم الهاتف">
                <Input
                  value={approvedForm.phone}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, phone: e.target.value }))}
                  dir="ltr"
                />
              </Field>
              <NumberField
                label="سنوات الخبرة"
                value={approvedForm.years_experience}
                onChange={(value) => setApprovedForm((prev) => ({ ...prev, years_experience: value }))}
              />
              <Field label="المدينة">
                <Input
                  value={approvedForm.city}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, city: e.target.value }))}
                />
              </Field>
              <Field label="الدولة">
                <Input
                  value={approvedForm.country}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, country: e.target.value }))}
                />
              </Field>
            </div>
          </SectionGroup>

          {/* Group 2: Photo & Bio */}
          <SectionGroup title="الصورة الشخصية والنبذة">
            <Field label="صورة المعلم">
              <ImageUpload
                value={approvedForm.profile_image_url}
                onChange={(url) => setApprovedForm((prev) => ({ ...prev, profile_image_url: url }))}
                folder={`teacher-profiles/${selectedTeacherId || "new"}`}
              />
            </Field>
            <Field label="نبذة مختصرة (تظهر في البطاقة)">
              <Textarea
                value={approvedForm.bio_short}
                onChange={(e) => setApprovedForm((prev) => ({ ...prev, bio_short: e.target.value }))}
                rows={2}
              />
            </Field>
            <Field label="نبذة كاملة">
              <Textarea
                value={approvedForm.bio_full}
                onChange={(e) => setApprovedForm((prev) => ({ ...prev, bio_full: e.target.value }))}
                rows={3}
              />
            </Field>
          </SectionGroup>

          {/* Group 3: Elite Display & Stats */}
          <SectionGroup title="الظهور في النخبة والإحصائيات" icon={<Sparkles className="h-4 w-4 text-primary" />}>
            <label
              htmlFor="home-visible"
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-card p-3"
            >
              <Checkbox
                id="home-visible"
                checked={approvedForm.is_home_visible}
                onCheckedChange={(checked) =>
                  setApprovedForm((prev) => ({ ...prev, is_home_visible: Boolean(checked) }))
                }
              />
              <span className="text-sm font-medium text-foreground">
                إظهار المعلم في قسم المعلمون النخبة على الصفحة الرئيسية
              </span>
            </label>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="الشارة">
                <select
                  value={approvedForm.badge}
                  onChange={(e) => setApprovedForm((prev) => ({ ...prev, badge: e.target.value }))}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {BADGE_OPTIONS.map((opt) => (
                    <option key={opt || "none"} value={opt}>
                      {opt || "بدون شارة"}
                    </option>
                  ))}
                </select>
              </Field>
              <NumberField
                label="ترتيب الظهور"
                value={approvedForm.display_order}
                onChange={(value) => setApprovedForm((prev) => ({ ...prev, display_order: value }))}
              />
              <NumberField
                label="عدد الطلاب"
                value={approvedForm.students_count}
                onChange={(value) => setApprovedForm((prev) => ({ ...prev, students_count: value }))}
              />
              <NumberField
                label="عدد الدورات"
                value={approvedForm.courses_count}
                onChange={(value) => setApprovedForm((prev) => ({ ...prev, courses_count: value }))}
              />
              <NumberField
                label="متوسط التقييم"
                value={approvedForm.rating_avg}
                onChange={(value) => setApprovedForm((prev) => ({ ...prev, rating_avg: value }))}
              />
              <NumberField
                label="عدد التقييمات"
                value={approvedForm.rating_count}
                onChange={(value) => setApprovedForm((prev) => ({ ...prev, rating_count: value }))}
              />
            </div>
          </SectionGroup>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button type="button" variant="hero" onClick={onSave} disabled={saving}>
              <Save className="h-4 w-4 ms-1" />
              {isEditing ? "حفظ التعديلات" : "إضافة المعلم"}
            </Button>
            <Button type="button" variant="outline" onClick={onReset} disabled={saving}>
              إلغاء / تفريغ الحقول
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
