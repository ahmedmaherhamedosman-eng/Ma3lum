import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, RefreshCw, Sparkles, Inbox, UserCheck, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { extractFunctionErrorMessage } from "@/lib/supabaseFunctionError";
import { ensureFreshAdminSession, invokeAdminFunction } from "@/lib/adminFunctionInvoke";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TeacherRequestsTab } from "@/components/admin/teachers/TeacherRequestsTab";
import { ApprovedTeachersTab } from "@/components/admin/teachers/ApprovedTeachersTab";
import { TeacherStudentLinksTab } from "@/components/admin/teachers/TeacherStudentLinksTab";
import {
  emptyForm,
  type ActionKind,
  type EditableFields,
  type LinkStatus,
  type StudentProfileOption,
  type TabType,
  type TeacherAdminRow,
  type TeacherFormState,
  type TeacherRequestRow,
  type TeacherStudentLinkRow,
} from "@/components/admin/teachers/types";

export const Route = createFileRoute("/admin/teachers")({
  head: () => ({ meta: [{ title: "المعلمون — لوحة التحكم" }] }),
  component: AdminTeachersPage,
});

const TEACHER_SELECT =
  "id,full_name,specialization,teaching_subject,years_experience,bio_short,profile_image_url,badge,students_count,courses_count,rating_avg,rating_count,is_home_visible,display_order,status,city,country,availability,teaching_type,linkedin_url,youtube_url,intro_video_url,bio_full,email,phone,review_notes,decision_reason,created_at,terms_accepted,resume_url,certificates_urls";

function AdminTeachersPage() {
  const [activeTab, setActiveTab] = useState<TabType>("requests");
  const [requestRows, setRequestRows] = useState<TeacherRequestRow[]>([]);
  const [approvedTeachers, setApprovedTeachers] = useState<TeacherAdminRow[]>([]);
  const [students, setStudents] = useState<StudentProfileOption[]>([]);
  const [teacherStudentLinks, setTeacherStudentLinks] = useState<TeacherStudentLinkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Requests tab state
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [editableRequest, setEditableRequest] = useState<EditableFields>({
    full_name: "",
    specialization: "",
    teaching_subject: "",
    years_experience: "0",
    city: "",
    country: "",
    profile_image_url: "",
    bio_full: "",
    is_home_visible: false,
    display_order: "1000",
    badge: "",
    students_count: "0",
    courses_count: "0",
    rating_avg: "0",
    rating_count: "0",
    bio_short: "",
  });

  // Approved teachers tab state
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [approvedForm, setApprovedForm] = useState<TeacherFormState>(emptyForm());

  const loadRequests = useCallback(async () => {
    const { data, error } = await supabase
      .from("teacher_applications")
      .select(TEACHER_SELECT)
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("تعذّر تحميل الطلبات", { description: error.message });
      setRequestRows([]);
      return;
    }

    const mapped = (data as TeacherRequestRow[] | null) || [];
    setRequestRows(mapped);
    setSelectedRequestId((current) => {
      if (current && mapped.some((row) => row.id === current)) return current;
      return mapped[0]?.id || null;
    });
  }, []);

  const loadApprovedTeachers = useCallback(async () => {
    const { data, error } = await supabase
      .from("teacher_applications")
      .select(TEACHER_SELECT)
      .eq("status", "accepted")
      .order("is_home_visible", { ascending: false })
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("تعذّر تحميل المدرسين", { description: error.message });
      setApprovedTeachers([]);
      return;
    }

    const mapped = (data as TeacherAdminRow[] | null) || [];
    setApprovedTeachers(mapped);
    setSelectedTeacherId((current) => {
      if (current && mapped.some((row) => row.id === current)) return current;
      return mapped[0]?.id || null;
    });
  }, []);

  const loadStudentsAndLinks = useCallback(async () => {
    const [profilesRes, linksRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("user_id,full_name,phone,education_level,country,avatar_url,user_type")
        .order("full_name", { ascending: true }),
      supabase
        .from("teacher_students")
        .select("id,teacher_id,student_user_id,subject,notes,status,created_at,updated_at")
        .order("created_at", { ascending: false }),
    ]);

    if (!profilesRes.error) {
      setStudents((profilesRes.data as StudentProfileOption[] | null) || []);
    }
    if (!linksRes.error) {
      setTeacherStudentLinks((linksRes.data as TeacherStudentLinkRow[] | null) || []);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadRequests(), loadApprovedTeachers(), loadStudentsAndLinks()]);
    setLoading(false);
  }, [loadRequests, loadApprovedTeachers, loadStudentsAndLinks]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedRequest = useMemo(
    () => requestRows.find((r) => r.id === selectedRequestId) || null,
    [requestRows, selectedRequestId]
  );

  const pendingCount = useMemo(
    () => requestRows.filter((r) => r.status === "pending" || r.status === "under_review").length,
    [requestRows]
  );

  useEffect(() => {
    if (!selectedRequest) return;
    setDecisionReason(selectedRequest.decision_reason || "");
    setReviewNotes(selectedRequest.review_notes || "");
    setEditableRequest({
      full_name: selectedRequest.full_name || "",
      specialization: selectedRequest.specialization || "",
      teaching_subject: selectedRequest.teaching_subject || "",
      years_experience: String(selectedRequest.years_experience || 0),
      city: selectedRequest.city || "",
      country: selectedRequest.country || "",
      profile_image_url: selectedRequest.profile_image_url || "",
      bio_full: selectedRequest.bio_full || "",
      is_home_visible: selectedRequest.is_home_visible,
      display_order: String(selectedRequest.display_order || 1000),
      badge: selectedRequest.badge || "",
      students_count: String(selectedRequest.students_count || 0),
      courses_count: String(selectedRequest.courses_count || 0),
      rating_avg: String(selectedRequest.rating_avg || 0),
      rating_count: String(selectedRequest.rating_count || 0),
      bio_short: selectedRequest.bio_short || "",
    });
  }, [selectedRequest]);

  const runAction = async (action: ActionKind, targetId?: string) => {
    const requestId = targetId || selectedRequest?.id;
    if (!requestId) return;

    setSaving(true);
    const { data, error } = await invokeAdminFunction("admin-process-teacher-application", {
      applicationId: requestId,
      action,
      decisionReason,
      reviewNotes,
    });

    if (error) {
      toast.error("تعذّرت العملية", { description: await extractFunctionErrorMessage(error, data, "تعذّرت العملية") });
    } else {
      toast.success("تم تنفيذ العملية بنجاح");
      await load();
    }
    setSaving(false);
  };

  const saveTeacherCardSettings = async () => {
    if (!selectedRequest) return;

    setSaving(true);
    const { error } = await supabase
      .from("teacher_applications")
      .update({
        full_name: editableRequest.full_name || undefined,
        specialization: editableRequest.specialization || undefined,
        teaching_subject: editableRequest.teaching_subject || undefined,
        years_experience: Number(editableRequest.years_experience) || 0,
        city: editableRequest.city || undefined,
        country: editableRequest.country || undefined,
        profile_image_url: editableRequest.profile_image_url || null,
        bio_full: editableRequest.bio_full || null,
        is_home_visible: editableRequest.is_home_visible,
        display_order: Number(editableRequest.display_order) || 1000,
        badge: editableRequest.badge || null,
        students_count: Number(editableRequest.students_count) || 0,
        courses_count: Number(editableRequest.courses_count) || 0,
        rating_avg: Number(editableRequest.rating_avg) || 0,
        rating_count: Number(editableRequest.rating_count) || 0,
        bio_short: editableRequest.bio_short || null,
        review_notes: reviewNotes || null,
        decision_reason: decisionReason || null,
      })
      .eq("id", selectedRequest.id);

    if (error) {
      toast.error("تعذّر حفظ إعدادات الظهور", { description: error.message });
    } else {
      toast.success("تم حفظ إعدادات الملف");
      await load();
    }

    setSaving(false);
  };

  const deleteRequest = async () => {
    if (!selectedRequest) return;
    if (!confirm("هل تريد حذف هذا الطلب نهائياً؟")) return;

    setSaving(true);
    await ensureFreshAdminSession();
    const { error } = await supabase.from("teacher_applications").delete().eq("id", selectedRequest.id);
    if (error) {
      toast.error("تعذر حذف الطلب", { description: error.message });
    } else {
      toast.success("تم حذف الطلب");
      setSelectedRequestId(null);
      await load();
    }
    setSaving(false);
  };

  const applySelection = useCallback(
    (id: string | null) => {
      if (!id) {
        setSelectedTeacherId(null);
        setIsEditing(false);
        setApprovedForm(emptyForm());
        return;
      }

      const teacher = approvedTeachers.find((item) => item.id === id);
      if (!teacher) return;

      setSelectedTeacherId(id);
      setIsEditing(true);
      setApprovedForm({
        full_name: teacher.full_name || "",
        specialization: teacher.specialization || "",
        teaching_subject: teacher.teaching_subject || "",
        years_experience: String(teacher.years_experience || 0),
        city: teacher.city || "الرياض",
        country: teacher.country || "السعودية",
        profile_image_url: teacher.profile_image_url || "",
        bio_short: teacher.bio_short || "",
        bio_full: teacher.bio_full || "",
        badge: teacher.badge || "",
        students_count: String(teacher.students_count || 0),
        courses_count: String(teacher.courses_count || 0),
        rating_avg: String(teacher.rating_avg || 0),
        rating_count: String(teacher.rating_count || 0),
        display_order: String(teacher.display_order || 1000),
        is_home_visible: teacher.is_home_visible,
        email: teacher.email || "",
        phone: teacher.phone || "",
      });
    },
    [approvedTeachers]
  );

  useEffect(() => {
    if (selectedTeacherId && !isEditing) return;
    if (!selectedTeacherId && approvedTeachers.length > 0 && isEditing) {
      applySelection(approvedTeachers[0].id);
    }
  }, [selectedTeacherId, approvedTeachers, isEditing, applySelection]);

  const resetApprovedForm = () => {
    setSelectedTeacherId(null);
    setIsEditing(false);
    setApprovedForm(emptyForm());
  };

  const handleAddNewTeacher = () => {
    resetApprovedForm();
    setActiveTab("approved");
  };

  const handleSaveApproved = async () => {
    if (!approvedForm.full_name.trim() || !approvedForm.specialization.trim() || !approvedForm.teaching_subject.trim()) {
      toast.error("أدخل اسم المعلم والتخصص والمادة قبل الحفظ");
      return;
    }

    setSaving(true);

    const payload = {
      full_name: approvedForm.full_name.trim(),
      specialization: approvedForm.specialization.trim(),
      teaching_subject: approvedForm.teaching_subject.trim(),
      years_experience: Number(approvedForm.years_experience) || 0,
      city: approvedForm.city || "الرياض",
      country: approvedForm.country || "السعودية",
      profile_image_url: approvedForm.profile_image_url || null,
      bio_short: approvedForm.bio_short || null,
      bio_full: approvedForm.bio_full || null,
      badge: approvedForm.badge || null,
      students_count: Number(approvedForm.students_count) || 0,
      courses_count: Number(approvedForm.courses_count) || 0,
      rating_avg: Number(approvedForm.rating_avg) || 0,
      rating_count: Number(approvedForm.rating_count) || 0,
      display_order: Number(approvedForm.display_order) || 1000,
      is_home_visible: approvedForm.is_home_visible,
      email: approvedForm.email.trim(),
      phone: approvedForm.phone.trim(),
      status: "accepted",
      terms_accepted: true,
      education_level: "بكالوريوس",
      university: "غير محدد",
      teaching_type: "both",
      availability: "متاحة",
      certificates_urls: [],
    };

    const request =
      isEditing && selectedTeacherId
        ? supabase.from("teacher_applications").update(payload).eq("id", selectedTeacherId).select().single()
        : supabase.from("teacher_applications").insert(payload).select().single();

    const { data, error } = await request;

    if (error) {
      toast.error("تعذّر حفظ المعلم", { description: error.message });
      setSaving(false);
      return;
    }

    toast.success(isEditing ? "تم تحديث المعلم بنجاح" : "تمت إضافة المعلم");
    setSelectedTeacherId(data?.id || null);
    setIsEditing(Boolean(data?.id));
    await load();
    setSaving(false);
  };

  const handleToggleHomeVisible = async (teacher: TeacherAdminRow) => {
    const nextVisible = !teacher.is_home_visible;
    const { error } = await supabase
      .from("teacher_applications")
      .update({ is_home_visible: nextVisible })
      .eq("id", teacher.id);

    if (error) {
      toast.error("تعذر تحديث حالة الظهور", { description: error.message });
      return;
    }

    toast.success(nextVisible ? "تم إظهار المعلم في معلمين النخبة بالصفحة الرئيسية" : "تم إخفاء المعلم من الصفحة الرئيسية");
    if (selectedTeacherId === teacher.id) {
      setApprovedForm((prev) => ({ ...prev, is_home_visible: nextVisible }));
    }
    await load();
  };

  const handleDeleteApproved = async () => {
    if (!selectedTeacherId) return;
    if (!confirm("هل تريد حذف هذا المعلم من قسم النخبة؟")) return;

    setSaving(true);
    await ensureFreshAdminSession();
    const { error } = await supabase.from("teacher_applications").delete().eq("id", selectedTeacherId);

    if (error) {
      toast.error("تعذّر حذف المعلم", { description: error.message });
      setSaving(false);
      return;
    }

    toast.success("تم حذف المعلم من القسم");
    resetApprovedForm();
    await load();
    setSaving(false);
  };

  const handleCreateLink = async (payload: {
    teacher_id: string;
    student_user_id: string;
    subject: string;
    notes: string;
  }): Promise<boolean> => {
    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from("teacher_students").insert({
      teacher_id: payload.teacher_id,
      student_user_id: payload.student_user_id,
      subject: payload.subject || null,
      notes: payload.notes || null,
      assigned_by: userData.user?.id || null,
      status: "active",
    });

    if (error) {
      if (error.code === "23505") {
        toast.error("هذا الطالب مرتبط بالفعل بهذا المعلم");
      } else {
        toast.error("تعذّر ربط المعلم بالطالب", { description: error.message });
      }
      setSaving(false);
      return false;
    }

    toast.success("تم ربط المعلم بالطالب بنجاح");
    await loadStudentsAndLinks();
    setSaving(false);
    return true;
  };

  const handleUpdateLinkStatus = async (linkId: string, status: LinkStatus) => {
    setSaving(true);
    const { error } = await supabase
      .from("teacher_students")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", linkId);

    if (error) {
      toast.error("تعذّر تحديث حالة الربط", { description: error.message });
    } else {
      toast.success("تم تحديث حالة الربط");
      await loadStudentsAndLinks();
    }
    setSaving(false);
  };

  const handleDeleteLink = async (linkId: string) => {
    if (!confirm("هل تريد فك الربط بين المعلم والطالب؟")) return;
    setSaving(true);
    const { error } = await supabase.from("teacher_students").delete().eq("id", linkId);

    if (error) {
      toast.error("تعذّر فك الربط", { description: error.message });
    } else {
      toast.success("تم فك الربط بنجاح");
      await loadStudentsAndLinks();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      {/* Executive Ma3lum Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#17275B] via-[#1E3A8A] to-[#2455B8] p-6 text-white shadow-lg">
        <div className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full bg-[#F28B19]/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 right-1/3 h-40 w-40 rounded-full bg-white/10 blur-2xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
              <Sparkles className="h-6 w-6 text-[#F28B19]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-white">إدارة المعلمين</h1>
                {pendingCount > 0 && (
                  <span className="rounded-full bg-[#F28B19] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
                    {pendingCount} طلب جديد
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-white/80">
                مراجعة طلبات الانضمام، إدارة المعلمين المعتمدين، وتنظيم ربطهم بالطلاب
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void load()}
              disabled={loading}
              className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ms-1.5 ${loading ? "animate-spin" : ""}`} />
              تحديث البيانات
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleAddNewTeacher}
              className="bg-[#F28B19] text-white hover:bg-[#e07b0f] shadow-md font-bold"
            >
              <Plus className="h-4 w-4 ms-1.5" />
              إضافة معلم جديد
            </Button>
          </div>
        </div>
      </div>

      {/* Segmented Tab Navigation */}
      <div className="grid gap-2 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab("requests")}
          className={`flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${
            activeTab === "requests"
              ? "bg-[#17275B] text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50 hover:text-[#17275B]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Inbox className="h-4 w-4" />
            طلبات الانضمام
          </span>
          <span className="inline-flex items-center gap-1.5">
            {pendingCount > 0 && activeTab !== "requests" && (
              <span className="rounded-full bg-[#F28B19]/15 px-2 py-0.5 text-[11px] font-bold text-[#F28B19]">
                {pendingCount} جديد
              </span>
            )}
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                activeTab === "requests" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {requestRows.length}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("approved");
            if (!selectedTeacherId && approvedTeachers.length > 0 && !isEditing) {
              applySelection(approvedTeachers[0].id);
            }
          }}
          className={`flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${
            activeTab === "approved"
              ? "bg-[#17275B] text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50 hover:text-[#17275B]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <UserCheck className="h-4 w-4" />
            المعلمون المقبولون
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              activeTab === "approved" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {approvedTeachers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("links")}
          className={`flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${
            activeTab === "links"
              ? "bg-[#17275B] text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50 hover:text-[#17275B]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Link2 className="h-4 w-4" />
            ربط المعلمين بالطلاب
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              activeTab === "links" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {teacherStudentLinks.length}
          </span>
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
            <Skeleton className="h-20 rounded-2xl" />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Skeleton className="h-96 rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        </div>
      ) : activeTab === "requests" ? (
        <TeacherRequestsTab
          requestRows={requestRows}
          selectedRequestId={selectedRequestId}
          setSelectedRequestId={setSelectedRequestId}
          selectedRequest={selectedRequest}
          decisionReason={decisionReason}
          setDecisionReason={setDecisionReason}
          reviewNotes={reviewNotes}
          setReviewNotes={setReviewNotes}
          editableRequest={editableRequest}
          setEditableRequest={setEditableRequest}
          saving={saving}
          onAction={runAction}
          onSave={saveTeacherCardSettings}
          onDelete={deleteRequest}
        />
      ) : activeTab === "approved" ? (
        <ApprovedTeachersTab
          approvedTeachers={approvedTeachers}
          selectedTeacherId={selectedTeacherId}
          isEditing={isEditing}
          approvedForm={approvedForm}
          setApprovedForm={setApprovedForm}
          saving={saving}
          onSelectTeacher={applySelection}
          onReset={resetApprovedForm}
          onSave={handleSaveApproved}
          onDelete={handleDeleteApproved}
          onToggleHomeVisible={handleToggleHomeVisible}
        />
      ) : (
        <TeacherStudentLinksTab
          approvedTeachers={approvedTeachers}
          students={students}
          links={teacherStudentLinks}
          saving={saving}
          onCreateLink={handleCreateLink}
          onUpdateLinkStatus={handleUpdateLinkStatus}
          onDeleteLink={handleDeleteLink}
        />
      )}
    </div>
  );
}
