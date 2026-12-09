import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Eye, MessageCircle, RefreshCw, Send, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

export interface ChatMessageRow {
  id: string;
  link_id: string;
  sender_user_id: string;
  sender_role: "student" | "teacher" | "admin" | string;
  message: string;
  created_at: string;
}

interface TeacherStudentChatProps {
  linkId: string;
  title: string;
  subtitle?: string;
  viewerRole: "student" | "teacher" | "admin";
  readOnly?: boolean;
  onClose?: () => void;
  className?: string;
}

const roleBadge: Record<string, string> = {
  teacher: "المعلم",
  student: "الطالب",
  admin: "الإدارة",
};

export function TeacherStudentChat({
  linkId,
  title,
  subtitle,
  viewerRole,
  readOnly = false,
  onClose,
  className = "",
}: TeacherStudentChatProps) {
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const instanceId = useId();

  const loadMessages = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("teacher_student_messages")
      .select("id, link_id, sender_user_id, sender_role, message, created_at")
      .eq("link_id", linkId)
      .order("created_at", { ascending: true });

    if (error) {
      toast.error("تعذّر تحميل المحادثة", { description: error.message });
    } else {
      setMessages((data as ChatMessageRow[] | null) || []);
    }
    setLoading(false);
  }, [linkId]);

  useEffect(() => {
    void loadMessages();

    const channel = supabase
      .channel(`ts-chat-${linkId}-${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "teacher_student_messages",
          filter: `link_id=eq.${linkId}`,
        },
        (payload) => {
          const newMsg = payload.new as ChatMessageRow;
          setMessages((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [linkId, loadMessages, instanceId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async () => {
    const text = draft.trim();
    if (!text || readOnly || sending) return;

    setSending(true);
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) {
      toast.error("يجب تسجيل الدخول أولاً");
      setSending(false);
      return;
    }

    const { data, error } = await supabase
      .from("teacher_student_messages")
      .insert({
        link_id: linkId,
        sender_user_id: uid,
        sender_role: viewerRole,
        message: text,
      })
      .select("id, link_id, sender_user_id, sender_role, message, created_at")
      .single();

    if (error) {
      toast.error("تعذّر إرسال الرسالة", { description: error.message });
    } else if (data) {
      setDraft("");
      const inserted = data as ChatMessageRow;
      setMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
    }
    setSending(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <div
      className={`flex flex-col rounded-2xl border border-border bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 overflow-hidden ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-slate-50 dark:bg-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-sm truncate">{title}</h3>
            {subtitle && <p className="text-xs text-muted-foreground truncate">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {readOnly && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
              <Eye className="h-3 w-3" />
              اطلاع إداري
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void loadMessages()}
            title="تحديث الرسائل"
            className="h-8 w-8 p-0"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {onClose && (
            <Button type="button" variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 min-h-[280px] max-h-[55vh] overflow-y-auto p-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/40">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-2/3 rounded-xl" />
            <Skeleton className="h-12 w-1/2 rounded-xl mr-auto" />
            <Skeleton className="h-12 w-2/3 rounded-xl" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <MessageCircle className="h-8 w-8 mb-2 opacity-40" />
            <p className="font-medium">لا توجد رسائل بعد</p>
            <p className="text-xs mt-1">
              {readOnly ? "لم يبدأ المعلم والطالب المحادثة حتى الآن." : "ابدأ المحادثة بإرسال أول رسالة."}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn =
              viewerRole === "admin" ? msg.sender_role === "teacher" : msg.sender_role === viewerRole;
            return (
              <div key={msg.id} className={`flex flex-col ${isOwn ? "items-start" : "items-end"}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
                    isOwn
                      ? "bg-primary text-primary-foreground rounded-tr-sm"
                      : "bg-white dark:bg-slate-800 border border-border text-foreground rounded-tl-sm"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 text-[10px] opacity-80">
                    <span className="font-bold">{roleBadge[msg.sender_role] || msg.sender_role}</span>
                    <span>•</span>
                    <span>
                      {new Date(msg.created_at).toLocaleTimeString("ar-EG", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.message}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      {!readOnly && (
        <form onSubmit={handleSubmit} className="border-t border-border bg-white dark:bg-slate-900 p-3 flex gap-2 items-end">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="اكتب رسالتك هنا... (Enter للإرسال)"
            rows={2}
            className="resize-none min-h-[44px] max-h-28"
          />
          <Button type="submit" variant="hero" size="sm" disabled={sending || !draft.trim()} className="h-10 px-4 shrink-0">
            <Send className="h-4 w-4 ms-1" />
            إرسال
          </Button>
        </form>
      )}
    </div>
  );
}
