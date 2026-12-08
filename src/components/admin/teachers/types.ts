import type { TeacherProfileRow } from "@/lib/teachers";

export interface TeacherAdminRow extends TeacherProfileRow {
  email: string;
  phone: string;
  created_at: string;
  review_notes: string | null;
  decision_reason: string | null;
}

export interface TeacherRequestRow extends TeacherProfileRow {
  email: string;
  phone: string;
  review_notes: string | null;
  decision_reason: string | null;
  created_at: string;
  terms_accepted: boolean;
  resume_url: string | null;
  certificates_urls: string[];
}

export interface TeacherFormState {
  full_name: string;
  specialization: string;
  teaching_subject: string;
  years_experience: string;
  city: string;
  country: string;
  profile_image_url: string;
  bio_short: string;
  bio_full: string;
  badge: string;
  students_count: string;
  courses_count: string;
  rating_avg: string;
  rating_count: string;
  display_order: string;
  is_home_visible: boolean;
  email: string;
  phone: string;
}

export interface EditableFields {
  full_name: string;
  specialization: string;
  teaching_subject: string;
  years_experience: string;
  city: string;
  country: string;
  profile_image_url: string;
  bio_full: string;
  is_home_visible: boolean;
  display_order: string;
  badge: string;
  students_count: string;
  courses_count: string;
  rating_avg: string;
  rating_count: string;
  bio_short: string;
}

export type ActionKind = "approve" | "reject" | "request_changes";
export type TabType = "requests" | "approved" | "links";

export type LinkStatus = "active" | "paused" | "completed";

export interface StudentProfileOption {
  user_id: string;
  full_name: string;
  phone: string | null;
  education_level: string | null;
  country: string | null;
  avatar_url: string | null;
  user_type: string;
}

export interface TeacherStudentLinkRow {
  id: string;
  teacher_id: string;
  student_user_id: string;
  subject: string | null;
  notes: string | null;
  status: LinkStatus;
  created_at: string;
  updated_at: string;
}

export const STATUS_FILTERS = ["all", "pending", "under_review", "accepted", "needs_changes", "rejected"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export const statusStyles: Record<string, string> = {
  pending: "border-amber-500/20 bg-amber-500/10 text-amber-700",
  under_review: "border-sky-500/20 bg-sky-500/10 text-sky-700",
  accepted: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700",
  rejected: "border-rose-500/20 bg-rose-500/10 text-rose-700",
  needs_changes: "border-orange-500/20 bg-orange-500/10 text-orange-700",
};

export const BADGE_OPTIONS = ["", "معلم متميز", "الأكثر طلباً", "خبير معتمد"] as const;

export const emptyForm = (): TeacherFormState => ({
  full_name: "",
  specialization: "",
  teaching_subject: "",
  years_experience: "0",
  city: "الرياض",
  country: "السعودية",
  profile_image_url: "",
  bio_short: "",
  bio_full: "",
  badge: "",
  students_count: "0",
  courses_count: "0",
  rating_avg: "0",
  rating_count: "0",
  display_order: "1000",
  is_home_visible: false,
  email: "",
  phone: "",
});
