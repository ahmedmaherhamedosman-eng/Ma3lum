import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageCircle, ShieldCheck, UserCheck } from "lucide-react";
import { ChatIcon } from "@/components/HeaderIcons";
import { supabase } from "@/integrations/supabase/client";
import { TeacherStudentChat } from "@/components/chat/TeacherStudentChat";
import { AdminDirectChat } from "@/components/chat/AdminDirectChat";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ChatThread =
  | {
      kind: "teacher_student";
      id: string;
      linkId: string;
      name: string;
      subtitle?: string;
      avatarUrl?: string | null;
      viewerRole: "student" | "teacher";
    }
  | {
      kind: "admin_direct";
      id: string;
      participantUserId: string;
      participantRole: "student" | "teacher";
      viewerRole: "student" | "teacher" | "admin";
      name: string;
      subtitle?: string;
      avatarUrl?: string | null;
    };

interface HeaderChatButtonProps {
  userId?: string;
  isInstructor?: boolean;
  isAdmin?: boolean;
}

export function HeaderChatButton({ userId, isInstructor = false, isAdmin = false }: HeaderChatButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeChat, setActiveChat] = useState<ChatThread | null>(null);

  const loadThreads = useCallback(async () => {
    if (!userId) {
      setThreads([]);
      return;
    }
    setLoading(true);
    try {
      const nextThreads: ChatThread[] = [];

      if (isAdmin) {
        // Admin sees direct conversations from students and teachers
        const { data: directRows } = await supabase
          .from("admin_direct_messages" as never)
          .select("participant_user_id, participant_role, message, created_at")
          .order("created_at", { ascending: false });

        const rows = (directRows as unknown as Array<{
          participant_user_id: string;
          participant_role: "student" | "teacher";
          message: string;
          created_at: string;
        }> | null) || [];

        const latestByUser = new Map<
          string,
          { participant_role: "student" | "teacher"; message: string }
        >();
        for (const row of rows) {
          if (!latestByUser.has(row.participant_user_id)) {
            latestByUser.set(row.participant_user_id, {
              participant_role: row.participant_role,
              message: row.message,
            });
          }
        }

        const participantIds = Array.from(latestByUser.keys());
        const profileMap: Record<string, { name: string; avatar: string | null }> = {};
        if (participantIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("user_id, full_name, avatar_url")
            .in("user_id", participantIds);
          (profiles || []).forEach((p) => {
            if (p.full_name) {
              profileMap[p.user_id] = { name: p.full_name, avatar: p.avatar_url ?? null };
            }
          });
        }

        for (const [uid, info] of latestByUser.entries()) {
          const profile = profileMap[uid];
          const roleLabel = info.participant_role === "teacher" ? "معلم" : "طالب";
          nextThreads.push({
            kind: "admin_direct",
            id: `admin-${uid}`,
            participantUserId: uid,
            participantRole: info.participant_role,
            viewerRole: "admin",
            name: profile?.name || roleLabel,
            subtitle: `${roleLabel} • ${info.message}`,
            avatarUrl: profile?.avatar ?? null,
          });
        }

        setThreads(nextThreads);
        return;
      }

      // Direct chat with Admin is always available for logged-in teachers & students
      const myRole: "teacher" | "student" = isInstructor ? "teacher" : "student";
      nextThreads.push({
        kind: "admin_direct",
        id: `admin-self-${userId}`,
        participantUserId: userId,
        participantRole: myRole,
        viewerRole: myRole,
        name: "الإدارة (الدعم والمتابعة)",
        subtitle: myRole === "teacher" ? "تواصل مباشر بين المعلم والأدمن" : "تواصل مباشر بين الطالب والأدمن",
      });

      if (isInstructor) {
        const { data: apps } = await supabase
          .from("teacher_applications")
          .select("id")
          .eq("instructor_user_id", userId);
        const teacherIds = (apps || []).map((a) => a.id);

        if (teacherIds.length > 0) {
          const { data: links } = await supabase
            .from("teacher_students")
            .select("id, student_user_id, subject")
            .in("teacher_id", teacherIds)
            .order("created_at", { ascending: false });

          const studentIds = Array.from(new Set((links || []).map((l) => l.student_user_id)));
          const profileMap: Record<string, { name: string; avatar: string | null }> = {};
          if (studentIds.length > 0) {
            const { data: profiles } = await supabase
              .from("profiles")
              .select("user_id, full_name, avatar_url")
              .in("user_id", studentIds);
            (profiles || []).forEach((p) => {
              if (p.full_name) {
                profileMap[p.user_id] = { name: p.full_name, avatar: p.avatar_url ?? null };
              }
            });
          }

          (links || []).forEach((l) => {
            const profile = profileMap[l.student_user_id];
            nextThreads.push({
              kind: "teacher_student",
              id: `ts-${l.id}`,
              linkId: l.id,
              name: profile?.name || "طالب",
              subtitle: l.subject ? `طالب • ${l.subject}` : "طالب مرتبط بك",
              avatarUrl: profile?.avatar ?? null,
              viewerRole: "teacher",
            });
          });
        }
      } else {
        const { data: studentLinks } = await supabase
          .from("teacher_students")
          .select("id, subject, teacher:teacher_applications(full_name, specialization, teaching_subject, profile_image_url)")
          .eq("student_user_id", userId)
          .order("created_at", { ascending: false });

        (studentLinks || []).forEach((row) => {
          const teacher = Array.isArray(row.teacher) ? row.teacher[0] : row.teacher;
          nextThreads.push({
            kind: "teacher_student",
            id: `ts-${row.id}`,
            linkId: row.id,
            name: teacher?.full_name || "المعلم",
            subtitle: row.subject || teacher?.teaching_subject || teacher?.specialization || "معلمك المرتبط",
            avatarUrl: teacher?.profile_image_url ?? null,
            viewerRole: "student",
          });
        });
      }

      setThreads(nextThreads);
    } finally {
      setLoading(false);
    }
  }, [userId, isInstructor, isAdmin]);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  return (
    <>
      <DropdownMenu
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) void loadThreads();
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-[11px] transition-transform hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            title="المحادثات والشات"
            aria-label="المحادثات والشات"
          >
            <ChatIcon />
            {threads.length > 0 && (
              <span className="absolute -top-1.5 -end-1.5 bg-sky-600 text-white text-[10px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-slate-900">
                {threads.length > 9 ? "9+" : threads.length}
              </span>
            )}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-80 p-0 rounded-2xl overflow-hidden bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 border-border shadow-elevated z-50"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3 bg-muted/40">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <span className="text-sm font-bold">المحادثات</span>
            </div>
            {isAdmin && (
              <Link
                to="/admin/messages"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                لوحة المحادثات
              </Link>
            )}
          </div>

          {!userId ? (
            <div className="p-5 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold">تواصل مع معلميك أو الإدارة</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  سجّل الدخول لفتح المحادثات المباشرة مع المعلمين المرتبطين بك أو الإدارة.
                </p>
              </div>
              <div className="flex gap-2 pt-1">
                <Link to="/login" className="flex-1" onClick={() => setOpen(false)}>
                  <Button size="sm" variant="hero" className="w-full rounded-xl">
                    تسجيل الدخول
                  </Button>
                </Link>
                <Link to="/contact" className="flex-1" onClick={() => setOpen(false)}>
                  <Button size="sm" variant="outline" className="w-full rounded-xl">
                    تواصل معنا
                  </Button>
                </Link>
              </div>
            </div>
          ) : loading ? (
            <div className="p-6 text-center text-xs text-muted-foreground">جاري تحميل المحادثات...</div>
          ) : threads.length === 0 ? (
            <div className="p-5 text-center space-y-3">
              <p className="text-sm font-bold">لا توجد رسائل مباشرة بعد</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                يمكنك متابعة جميع محادثات المعلمين والطلاب من لوحة المحادثات.
              </p>
              {isAdmin && (
                <Link to="/admin/messages" className="block" onClick={() => setOpen(false)}>
                  <Button size="sm" variant="hero" className="w-full rounded-xl text-xs">
                    فتح لوحة المحادثات
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
              {threads.map((thread) => {
                const isAdminThread = thread.kind === "admin_direct";
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setActiveChat(thread);
                    }}
                    className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-muted/60"
                  >
                    {thread.avatarUrl ? (
                      <img
                        src={thread.avatarUrl}
                        alt={thread.name}
                        className="h-9 w-9 shrink-0 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          isAdminThread
                            ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                        }`}
                      >
                        {isAdminThread ? <ShieldCheck className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{thread.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {thread.subtitle || "اضغط لفتح المحادثة المباشرة"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold ${
                        isAdminThread
                          ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          : "bg-sky-500/10 text-sky-600 dark:text-sky-400"
                      }`}
                    >
                      فتح
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Active Chat Modal */}
      {activeChat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setActiveChat(null)}
        >
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            {activeChat.kind === "teacher_student" ? (
              <TeacherStudentChat
                linkId={activeChat.linkId}
                title={`محادثة مع ${activeChat.name}`}
                subtitle={activeChat.subtitle}
                viewerRole={activeChat.viewerRole}
                onClose={() => setActiveChat(null)}
              />
            ) : (
              <AdminDirectChat
                participantUserId={activeChat.participantUserId}
                participantRole={activeChat.participantRole}
                viewerRole={activeChat.viewerRole}
                title={activeChat.viewerRole === "admin" ? `محادثة مع ${activeChat.name}` : activeChat.name}
                subtitle={activeChat.subtitle}
                onClose={() => setActiveChat(null)}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
