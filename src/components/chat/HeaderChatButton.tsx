import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageCircle, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { TeacherStudentChat } from "@/components/chat/TeacherStudentChat";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ChatThread {
  linkId: string;
  name: string;
  subtitle?: string;
  avatarUrl?: string | null;
  viewerRole: "student" | "teacher";
}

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
      if (isInstructor && !isAdmin) {
        const { data: apps } = await supabase
          .from("teacher_applications")
          .select("id")
          .eq("user_id", userId);
        const teacherIds = (apps || []).map((a) => a.id);
        if (teacherIds.length > 0) {
          const { data: links } = await supabase
            .from("teacher_students")
            .select("id, student_user_id, subject")
            .in("teacher_id", teacherIds)
            .eq("status", "active")
            .order("created_at", { ascending: false });
          const studentIds = Array.from(new Set((links || []).map((l) => l.student_user_id)));
          const profileMap: Record<string, string> = {};
          if (studentIds.length > 0) {
            const { data: profiles } = await supabase
              .from("profiles")
              .select("id, full_name")
              .in("id", studentIds);
            (profiles || []).forEach((p) => {
              if (p.full_name) profileMap[p.id] = p.full_name;
            });
          }
          setThreads(
            (links || []).map((l) => ({
              linkId: l.id,
              name: profileMap[l.student_user_id] || "طالب",
              subtitle: l.subject || undefined,
              viewerRole: "teacher",
            }))
          );
          return;
        }
      }

      // Default: student view (linked teachers)
      const { data: studentLinks } = await supabase
        .from("teacher_students")
        .select("id, subject, teacher:teacher_applications(full_name, specialization, teaching_subject, profile_image_url)")
        .eq("student_user_id", userId)
        .eq("status", "active");

      const mapped: ChatThread[] = (studentLinks || []).map((row) => {
        const teacher = Array.isArray(row.teacher) ? row.teacher[0] : row.teacher;
        return {
          linkId: row.id,
          name: teacher?.full_name || "المعلم",
          subtitle: row.subject || teacher?.teaching_subject || teacher?.specialization || undefined,
          avatarUrl: teacher?.profile_image_url ?? null,
          viewerRole: "student",
        };
      });
      setThreads(mapped);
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
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-sky-500/35 bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500/25 active:scale-95 transition-all"
            title="المحادثات والشات"
            aria-label="المحادثات والشات"
          >
            <MessageCircle className="h-4 w-4" />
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
                إدارة المحادثات
              </Link>
            )}
          </div>

          {!userId ? (
            <div className="p-5 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold">تواصل مع معلميك مباشرة</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  سجّل الدخول لفتح المحادثات المباشرة مع المعلمين المرتبطين بك.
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
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold">لا توجد محادثات نشطة حالياً</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  عند الاشتراك في الدروس الخصوصية أو ربطك بمعلم ستظهر المحادثات هنا مباشرة.
                </p>
              </div>
              <div className="flex gap-2 pt-1">
                <Link to="/private-lessons" className="flex-1" onClick={() => setOpen(false)}>
                  <Button size="sm" variant="outline" className="w-full rounded-xl text-xs">
                    الدروس الخصوصية
                  </Button>
                </Link>
                <Link to="/contact" className="flex-1" onClick={() => setOpen(false)}>
                  <Button size="sm" variant="ghost" className="w-full rounded-xl text-xs">
                    الدعم الفني
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
              {threads.map((thread) => (
                <button
                  key={thread.linkId}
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
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
                      <UserCheck className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{thread.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {thread.subtitle || "اضغط لفتح المحادثة المباشرة"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-sky-500/10 px-2 py-1 text-[10px] font-bold text-sky-600 dark:text-sky-400">
                    فتح
                  </span>
                </button>
              ))}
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
            <TeacherStudentChat
              linkId={activeChat.linkId}
              title={`محادثة مع ${activeChat.name}`}
              subtitle={activeChat.subtitle}
              viewerRole={activeChat.viewerRole}
              onClose={() => setActiveChat(null)}
            />
          </div>
        </div>
      )}
    </>
  );
}
