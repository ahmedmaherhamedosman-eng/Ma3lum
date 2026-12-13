import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  Trash2,
  Save,
  FileText,
  UserRound,
  Search,
  ExternalLink,
  SlidersHorizontal,
  ClipboardList,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUpload } from "@/components/ImageUpload";
import { statusLabel } from "@/lib/teachers";
import {
  BADGE_OPTIONS,
  STATUS_FILTERS,
  statusStyles,
  type ActionKind,
  type EditableFields,
  type StatusFilter,
  type TeacherRequestRow,
} from "./types";
import { Field, InfoTile, NumberField, SectionGroup, TeacherAvatar } from "./FormFields";

interface TeacherRequestsTabProps {
  requestRows: TeacherRequestRow[];
  selectedRequestId: string | null;
  setSelectedRequestId: (id: string | null) => void;
  selectedRequest: TeacherRequestRow | null;
  decisionReason: string;
  setDecisionReason: (value: string) => void;
  reviewNotes: string;
  setReviewNotes: (value: string) => void;
  editableRequest: EditableFields;
  setEditableRequest: Dispatch<SetStateAction<EditableFields>>;
  saving: boolean;
  onAction: (action: ActionKind, targetId?: string) => Promise<void>;
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
}

type DetailSubTab = "review" | "settings";

export function TeacherRequestsTab({
  requestRows,
  selectedRequestId,
  setSelectedRequestId,
  selectedRequest,
  decisionReason,
  setDecisionReason,
  reviewNotes,
  setReviewNotes,
  editableRequest,
  setEditableRequest,
  saving,
  onAction,
  onSave,
  onDelete,
}: TeacherRequestsTabProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [detailTab, setDetailTab] = useState<DetailSubTab>("review");

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: requestRows.length };
    for (const status of STATUS_FILTERS) {
      if (status !== "all") counts[status] = 0;
    }
    for (const row of requestRows) {
      counts[row.status] = (counts[row.status] || 0) + 1;
    }
    return counts;
  }, [requestRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requestRows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.full_name?.toLowerCase().includes(q) ||
        row.email?.toLowerCase().includes(q) ||
        row.specialization?.toLowerCase().includes(q) ||
        row.teaching_subject?.toLowerCase().includes(q) ||
        row.city?.toLowerCase().includes(q)
      );
    });
  }, [requestRows, statusFilter, searchQuery]);

  const statusStats = useMemo(
    () => [
      { key: "all" as const, label: "إجمالي الطلبات", value: statusCounts.all || 0, dot: "bg-[#2455B8]", num: "text-[#17275B]", active: "border-[#2455B8] ring-2 ring-[#2455B8]/20" },
      { key: "pending" as const, label: "قيد الانتظار", value: statusCounts.pending || 0, dot: "bg-amber-500", num: "text-amber-700", active: "border-amber-500 ring-2 ring-amber-500/20" },
      { key: "under_review" as const, label: "تحت المراجعة", value: statusCounts.under_review || 0, dot: "bg-sky-500", num: "text-sky-700", active: "border-sky-500 ring-2 ring-sky-500/20" },
      { key: "needs_changes" as const, label: "بحاجة لتعديلات", value: statusCounts.needs_changes || 0, dot: "bg-[#F28B19]", num: "text-[#c96a08]", active: "border-[#F28B19] ring-2 ring-[#F28B19]/20" },
    ],
    [statusCounts]
  );

  return (
    <div className="space-y-5">
      {/* Clickable Stats Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {statusStats.map((stat) => {
          const isActive = statusFilter === stat.key;
          return (
            <button
              key={stat.key}
              type="button"
              onClick={() => setStatusFilter(stat.key)}
              className={`rounded-2xl border bg-white px-4 py-3.5 text-right shadow-sm transition-all hover:shadow-md ${
                isActive ? stat.active : "border-slate-200/80 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
                <span className={`h-2.5 w-2.5 rounded-full ${stat.dot}`} />
              </div>
              <p className={`mt-1.5 text-2xl font-extrabold ${stat.num}`}>{stat.value}</p>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، البريد، التخصص، المدينة..."
            className="pr-9 h-9 bg-slate-50/70 border-slate-200 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((status) => {
            const count = statusCounts[status] || 0;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  statusFilter === status
                    ? "bg-[#17275B] text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-[#17275B]"
                }`}
              >
                {status === "all" ? `الكل (${count})` : `${statusLabel[status] || status} (${count})`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.15fr] items-start">
        {/* Left: Requests List */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3 px-1">
            <div>
              <h2 className="font-bold text-[#17275B] text-sm">قائمة الطلبات</h2>
              <p className="text-xs text-slate-500">اختر طلباً لمراجعته أو تعديل بياناته</p>
            </div>
            <span className="rounded-full bg-[#2455B8]/10 px-3 py-1 text-xs font-bold text-[#2455B8]">
              {filteredRows.length} طلب
            </span>
          </div>

          {filteredRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              لا توجد طلبات مطابقة للبحث أو التصنيف المحدد.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[72vh] overflow-y-auto pl-1">
              {filteredRows.map((row) => {
                const isSelected = selectedRequestId === row.id;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => setSelectedRequestId(row.id)}
                    className={`w-full rounded-xl border p-3.5 text-right transition-all ${
                      isSelected
                        ? "border-[#2455B8]/40 border-r-4 border-r-[#F28B19] bg-[#2455B8]/[0.04] shadow-sm"
                        : "border-slate-200/80 bg-slate-50/40 hover:border-[#2455B8]/30 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <TeacherAvatar name={row.full_name} imageUrl={row.profile_image_url} />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-foreground truncate">{row.full_name}</p>
                          <p className="text-xs text-muted-foreground truncate" dir="ltr">
                            {row.email}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          statusStyles[row.status] || "border-border bg-muted text-muted-foreground"
                        }`}
                      >
                        {statusLabel[row.status] || row.status}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                      <span className="rounded-md bg-muted/70 px-2 py-0.5">{row.specialization || "غير محدد"}</span>
                      <span className="rounded-md bg-muted/70 px-2 py-0.5">{row.city || "غير محدد"}</span>
                      <span className="rounded-md bg-muted/70 px-2 py-0.5">
                        {new Date(row.created_at).toLocaleDateString("ar-EG")}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Request Details */}
        <section className="rounded-2xl border border-border bg-card p-5">
          {!selectedRequest ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/40 p-6 text-center text-sm text-muted-foreground">
              <UserRound className="mb-3 h-9 w-9 text-primary/70" />
              <p className="font-semibold text-foreground">اختر طلباً لعرض التفاصيل</p>
              <p className="mt-1">ستظهر هنا معلومات المتقدم والمستندات وأدوات القرار وإعدادات الظهور.</p>
            </div>
          ) : (
            <motion.div
              key={selectedRequest.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-5"
            >
              {/* Selected Request Header + Quick Decision Bar */}
              <div className="rounded-2xl border border-border bg-background/70 p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <TeacherAvatar
                      name={selectedRequest.full_name}
                      imageUrl={selectedRequest.profile_image_url}
                      size="lg"
                    />
                    <div>
                      <h2 className="text-lg font-bold text-foreground">{selectedRequest.full_name}</h2>
                      <p className="text-xs text-muted-foreground">
                        {selectedRequest.specialization || "غير محدد"} • {selectedRequest.teaching_subject || "غير محدد"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      statusStyles[selectedRequest.status] || "border-border bg-muted text-muted-foreground"
                    }`}
                  >
                    {statusLabel[selectedRequest.status] || selectedRequest.status}
                  </span>
                </div>

                {/* Quick Decision Toolbar */}
                <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                  <Button
                    type="button"
                    variant="hero"
                    size="sm"
                    onClick={() => void onAction("approve")}
                    disabled={saving}
                  >
                    <CheckCircle2 className="h-4 w-4 ms-1" />
                    قبول + إنشاء حساب مدرس
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void onAction("request_changes")}
                    disabled={saving}
                  >
                    <MessageSquareWarning className="h-4 w-4 ms-1 text-amber-600" />
                    طلب تعديلات
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void onAction("reject")}
                    disabled={saving}
                    className="text-destructive hover:text-destructive"
                  >
                    <XCircle className="h-4 w-4 ms-1" />
                    رفض
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onDelete}
                    disabled={saving}
                    className="text-destructive hover:text-destructive mr-auto"
                  >
                    <Trash2 className="h-4 w-4 ms-1" />
                    حذف
                  </Button>
                </div>
              </div>

              {/* Detail Sub-tabs */}
              <div className="flex gap-1.5 rounded-xl bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setDetailTab("review")}
                  className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    detailTab === "review"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  تفاصيل الطلب والمراجعة
                </button>
                <button
                  type="button"
                  onClick={() => setDetailTab("settings")}
                  className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    detailTab === "settings"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  تعديل البيانات وإعدادات الظهور
                </button>
              </div>

              {detailTab === "review" ? (
                <div className="space-y-4">
                  {/* Personal & Contact Info */}
                  <SectionGroup title="البيانات الأساسية والتواصل">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <InfoTile label="البريد الإلكتروني" value={selectedRequest.email} ltr />
                      <InfoTile label="رقم الهاتف" value={selectedRequest.phone} ltr />
                      <InfoTile
                        label="الموقع"
                        value={`${selectedRequest.city || "غير محدد"}، ${selectedRequest.country || "غير محدد"}`}
                      />
                      <InfoTile label="سنوات الخبرة" value={`${selectedRequest.years_experience} سنوات`} />
                      <InfoTile label="تاريخ التقديم" value={new Date(selectedRequest.created_at).toLocaleDateString("ar-EG")} />
                      <InfoTile label="الموافقة على الشروط" value={selectedRequest.terms_accepted ? "نعم" : "لا"} />
                    </div>
                  </SectionGroup>

                  {/* Documents & Links */}
                  <SectionGroup title="المستندات والروابط" icon={<FileText className="h-4 w-4 text-primary" />}>
                    <div className="flex flex-wrap gap-2">
                      {selectedRequest.resume_url ? (
                        <a
                          href={selectedRequest.resume_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/15"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          عرض السيرة الذاتية
                        </a>
                      ) : (
                        <span className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
                          لا توجد سيرة ذاتية
                        </span>
                      )}

                      {selectedRequest.certificates_urls?.length > 0 ? (
                        selectedRequest.certificates_urls.map((url, idx) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3.5 py-1.5 text-xs font-medium hover:bg-muted/80"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            شهادة مرفقة {selectedRequest.certificates_urls.length > 1 ? `#${idx + 1}` : ""}
                          </a>
                        ))
                      ) : (
                        <span className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
                          لا توجد شهادات
                        </span>
                      )}

                      {selectedRequest.linkedin_url && (
                        <a
                          href={selectedRequest.linkedin_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 px-3.5 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-500/15"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          LinkedIn
                        </a>
                      )}
                      {selectedRequest.youtube_url && (
                        <a
                          href={selectedRequest.youtube_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-3.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-500/15"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          YouTube
                        </a>
                      )}
                      {selectedRequest.intro_video_url && (
                        <a
                          href={selectedRequest.intro_video_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/10 px-3.5 py-1.5 text-xs font-medium text-violet-700 hover:bg-violet-500/15"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          فيديو تعريفي
                        </a>
                      )}
                    </div>
                  </SectionGroup>

                  {/* Admin Notes & Decision Reason */}
                  <SectionGroup title="ملاحظات الإدارة وسبب القرار">
                    <div className="grid gap-3 md:grid-cols-2">
                      <Field label="ملاحظات الإدارة (داخلية)">
                        <Textarea
                          value={reviewNotes}
                          onChange={(e) => setReviewNotes(e.target.value)}
                          rows={3}
                          placeholder="أضف ملاحظات للمراجعة الداخلية..."
                        />
                      </Field>
                      <Field label="سبب القرار (يظهر عند الرفض أو طلب التعديل)">
                        <Textarea
                          value={decisionReason}
                          onChange={(e) => setDecisionReason(e.target.value)}
                          rows={3}
                          placeholder="اكتب سبب القرار أو التعديلات المطلوبة..."
                        />
                      </Field>
                    </div>
                    <div className="flex justify-end">
                      <Button type="button" variant="outline" size="sm" onClick={onSave} disabled={saving}>
                        <Save className="h-4 w-4 ms-1" />
                        حفظ الملاحظات
                      </Button>
                    </div>
                  </SectionGroup>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Group 1: Basic Info */}
                  <SectionGroup title="البيانات الأساسية">
                    <div className="grid gap-3 md:grid-cols-2">
                      <Field label="اسم المعلم">
                        <Input
                          value={editableRequest.full_name}
                          onChange={(e) => setEditableRequest((p) => ({ ...p, full_name: e.target.value }))}
                        />
                      </Field>
                      <Field label="التخصص">
                        <Input
                          value={editableRequest.specialization}
                          onChange={(e) => setEditableRequest((p) => ({ ...p, specialization: e.target.value }))}
                        />
                      </Field>
                      <Field label="المادة / الموضوع">
                        <Input
                          value={editableRequest.teaching_subject}
                          onChange={(e) => setEditableRequest((p) => ({ ...p, teaching_subject: e.target.value }))}
                        />
                      </Field>
                      <NumberField
                        label="سنوات الخبرة"
                        value={editableRequest.years_experience}
                        onChange={(v) => setEditableRequest((p) => ({ ...p, years_experience: v }))}
                      />
                      <Field label="المدينة">
                        <Input
                          value={editableRequest.city}
                          onChange={(e) => setEditableRequest((p) => ({ ...p, city: e.target.value }))}
                        />
                      </Field>
                      <Field label="الدولة">
                        <Input
                          value={editableRequest.country}
                          onChange={(e) => setEditableRequest((p) => ({ ...p, country: e.target.value }))}
                        />
                      </Field>
                    </div>
                  </SectionGroup>

                  {/* Group 2: Image & Bio */}
                  <SectionGroup title="الصورة الشخصية والنبذة">
                    <Field label="صورة المعلم">
                      <ImageUpload
                        value={editableRequest.profile_image_url}
                        onChange={(url) => setEditableRequest((p) => ({ ...p, profile_image_url: url }))}
                        folder={`teacher-profiles/${selectedRequest.id}`}
                      />
                    </Field>
                    <Field label="نبذة مختصرة للبطاقة">
                      <Textarea
                        value={editableRequest.bio_short}
                        onChange={(e) => setEditableRequest((p) => ({ ...p, bio_short: e.target.value }))}
                        rows={2}
                      />
                    </Field>
                    <Field label="نبذة كاملة عن المعلم">
                      <Textarea
                        value={editableRequest.bio_full}
                        onChange={(e) => setEditableRequest((p) => ({ ...p, bio_full: e.target.value }))}
                        rows={3}
                      />
                    </Field>
                  </SectionGroup>

                  {/* Group 3: Home Visibility & Stats */}
                  <SectionGroup title="الظهور في النخبة والإحصائيات" icon={<Sparkles className="h-4 w-4 text-primary" />}>
                    <label
                      htmlFor="is_home_visible"
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-card p-3"
                    >
                      <Checkbox
                        id="is_home_visible"
                        checked={editableRequest.is_home_visible}
                        onCheckedChange={(checked) =>
                          setEditableRequest((prev) => ({ ...prev, is_home_visible: Boolean(checked) }))
                        }
                      />
                      <span className="text-sm font-medium text-foreground">إظهار المعلم في قسم نخبة المعلمين بالرئيسية</span>
                    </label>

                    <div className="grid gap-3 md:grid-cols-2">
                      <NumberField
                        label="ترتيب الظهور"
                        value={editableRequest.display_order}
                        onChange={(v) => setEditableRequest((p) => ({ ...p, display_order: v }))}
                      />
                      <Field label="الشارة">
                        <select
                          value={editableRequest.badge}
                          onChange={(e) => setEditableRequest((p) => ({ ...p, badge: e.target.value }))}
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
                        label="عدد الطلاب"
                        value={editableRequest.students_count}
                        onChange={(v) => setEditableRequest((p) => ({ ...p, students_count: v }))}
                      />
                      <NumberField
                        label="عدد الدورات"
                        value={editableRequest.courses_count}
                        onChange={(v) => setEditableRequest((p) => ({ ...p, courses_count: v }))}
                      />
                      <NumberField
                        label="متوسط التقييم"
                        value={editableRequest.rating_avg}
                        onChange={(v) => setEditableRequest((p) => ({ ...p, rating_avg: v }))}
                      />
                      <NumberField
                        label="عدد التقييمات"
                        value={editableRequest.rating_count}
                        onChange={(v) => setEditableRequest((p) => ({ ...p, rating_count: v }))}
                      />
                    </div>
                  </SectionGroup>

                  <div className="flex justify-end">
                    <Button type="button" variant="hero" size="sm" onClick={onSave} disabled={saving}>
                      <Save className="h-4 w-4 ms-1" />
                      حفظ إعدادات الملف
                    </Button>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </section>
      </div>
    </div>
  );
}
