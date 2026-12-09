import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { MessageCircle, RefreshCw, Send, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

export interface AdminDirectMessageRow {
  id: string;
  participant_user_id: string;
  participant_role: "student" | "teacher";
  sender_user_id: string;
  sender_role: "student" | "teacher" | "admin";
  message: string;
  created_at: string;
}

interface AdminDirectChatProps {
  participantUserId: string;
  participantRole: "student" | "teacher";
  viewerRole: "student" | "teacher" | "admin";
  title: string;
  subtitle?: string;
  onClose?: () => void;
  className?: string;
}

const roleBadge: Record<string, string> = {
  teacher: "المعلم",
  student: "الطالب",
  admin: "الإدارة",
};

export function AdminDirectChat({
  participantUserId,
  participantRole,
  viewerRole,
  title,
  subtitle,
  onClose,
  className = "",
}: AdminDirectChatProps) {
  const [messages, setMessages] = useState<AdminDirectMessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const instanceId = useId();

  // Use untyped query helper because admin_direct_messages is added via migration
  const messagesTable = () => supabase.from("admin_direct_messages" as never);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    const { data, error } = await messagesTable()
      .select("id, participant_user_id, participant_role, sender_user_id, sender_role, message, created_at")
      .eq("participant_user_id", participantUserId)
      .order("created_at", { ascending: true });

    if (error) {
      toast.error("تعذّر تحميل المحادثة", { description: error.message });
    } else {
      setMessages((data as unknown as AdminDirectMessageRow[] | null) || []);
    }
    setLoading(false);
  }, [participantUserId]);

  useEffect(() => {
    void loadMessages();

    const channel = supabase
      .channel(`admin-direct-${participantUserId}-${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "admin_direct_messages",
          filter: `participant_user_id=eq.${participantUserId}`,
        },
        (payload) => {
          const newMsg = payload.new as AdminDirectMessageRow;
          setMessages((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadMessages, participantUserId, instanceId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const sendMessage = async () => {
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) {
      toast.error("يجب تسجيل الدخول لإرسال الرسائل");
      setSending(false);
      return;
    }

    const { data, error } = await messagesTable()
      .insert({
        participant_user_id: participantUserId,
        participant_role: participantRole,
        sender_user_id: uid,
        sender_role: viewerRole,
        message: text,
      } as never)
      .select("id, participant_user_id, participant_role, sender_user_id, sender_role, message, created_at")
      .single();

    if (error) {
      toast.error("تعذّر إرسال الرسالة", { description: error.message });
    } else if (data) {
      const inserted = data as unknown as AdminDirectMessageRow;
      setMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
      setDraft("");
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
      className={`flex flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-xl dark:bg-slate-900 ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-border bg-gradient-to-l from-primary/10 via-primary/5 to-transparent px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-foreground">{title}</h3>
            {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void loadMessages()}
            disabled={loading}
            className="h-8 w-8 p-0"
            title="تحديث المحادثة"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
              title="إغلاق"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] max-h-[380px] bg-muted/20">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-3/4 rounded-2xl" />
            <Skeleton className="h-12 w-2/3 ms-auto rounded-2xl" />
            <Skeleton className="h-12 w-3/4 rounded-2xl" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center text-muted-foreground">
            <MessageCircle className="h-9 w-9 opacity-30 mb-2" />
            <p className="text-sm font-semibold">لا توجد رسائل بعد</p>
            <p className="text-xs mt-1">ابدأ بكتابة رسالتك الآن للتواصل المباشر مع الإدارة</p>
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.sender_role === viewerRole;
            const isAdminMsg = m.sender_role === "admin";
            return (
              <div
                key={m.id}
                className={`flex flex-col max-w-[82%] ${isMine ? "ms-auto items-end" : "me-auto items-start"}`}
              >
                <div className="mb-1 flex items-center gap-1.5 text-[10px] text-muted-foreground px-1">
                  <span className="font-semibold">
                    {roleBadge[m.sender_role] || m.sender_role}
                  </span>
                  <span>•</span>
                  <span>
                    {new Date(m.created_at).toLocaleTimeString("ar-EG", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                    isMine
                      ? "bg-primary text-primary-foreground rounded-ee-sm"
                      : isAdminMsg
                      ? "bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30 rounded-es-sm"
                      : "bg-white dark:bg-slate-800 text-foreground border border-border rounded-es-sm"
                  }`}
                >
                  {m.message}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-border bg-white p-3 dark:bg-slate-900">
        <div className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="اكتب رسالتك هنا... (Enter للإرسال)"
            className="min-h-[44px] max-h-28 resize-none text-sm"
          />
          <Button
            type="submit"
            variant="hero"
            size="sm"
            disabled={sending || !draft.trim()}
            className="h-11 px-4 shrink-0 gap-1.5 rounded-xl"
          >
            <Send className="h-4 w-4" />
            <span>إرسال</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
