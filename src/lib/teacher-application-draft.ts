import type {
  TeacherApplicationForm,
  TeacherApplicationFileUrls,
} from "@/components/TeacherApplicationFields";

/**
 * A teacher application filled during /signup when Supabase returns no
 * session yet (email confirmation pending). `teacher_applications` inserts
 * require an authenticated user, so the answers are kept in this browser
 * and submitted automatically from /complete-profile after first login.
 * Attachments are uploaded during signup (the bucket allows anon uploads)
 * and only their URLs are stored here; `missingFileNames` lists files whose
 * upload failed and must be re-attached by the user — never silently dropped.
 */
export interface TeacherApplicationDraft {
  email: string;
  identity: { fullName: string; email: string; phone: string; country: string };
  form: TeacherApplicationForm;
  fileUrls: TeacherApplicationFileUrls;
  missingFileNames: string[];
  savedAt: string;
}

const STORAGE_KEY = "ma3lum.teacherApplicationDraft.v1";

export function saveTeacherApplicationDraft(draft: TeacherApplicationDraft): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadTeacherApplicationDraft(email?: string | null): TeacherApplicationDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as TeacherApplicationDraft;
    if (!draft?.email || !draft?.form || !draft?.identity) return null;
    if (email && draft.email.trim().toLowerCase() !== email.trim().toLowerCase()) return null;
    return draft;
  } catch {
    return null;
  }
}

export function hasTeacherApplicationDraft(email?: string | null): boolean {
  return loadTeacherApplicationDraft(email) !== null;
}

export function clearTeacherApplicationDraft() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
