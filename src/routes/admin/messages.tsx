import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, MessageCircle, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TeacherAvatar } from "@/components/admin/teachers/FormFields";
import { TeacherStudentChat } from "@/components/chat/TeacherStudentChat";

export const Route = createFileRoute("/admin/messages")({
  head: () => ({ meta: [{ title: "مراقبة المحادثات — لوحة التحكم" }] }),
  component: AdminMessagesPage,
});

interface ConversationItem {
  id: string;
  teacher_id: string;
  student_user_id: string;
  subject: string | null;
  status: string;
  teacher_name: string;
  teacher_avatar: string | null;
  student_name: string;
  student_avatar: string | null;
  message_count: number;
  last_message: string | null;
  last_message_at: string | null;
}

function AdminMessagesPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [linksRes, teachersRes, profilesRes, messagesRes] = await Promise.all([
      supabase
        .from("teacher_students")
        .select("id, teacher_id, student_user_id, subject, status, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("teacher_applications").select("id, full_name, profile_image_url"),
      supabase.from("profiles").select("user_id, full_name, avatar_url"),
      supabase
        .from("teacher_student_messages")
        .select("link_id, message, created_at")
        .order("created_at", { ascending: false }),
    ]);

    const teacherMap = new Map<string, { full_name: string; profile_image_url: string | null }>();
    for (const t of teachersRes.data || []) teacherMap.set(t.id, t);

    const studentMap = new Map<string, { full_name: string; avatar_url: string | null }>();
    for (const p of profilesRes.data || []) studentMap.set(p.user_id, p);

    const msgStats = new Map<string, { count: number; lastMessage: string | null; lastAt: string | null }>();
    for (const m of messagesRes.data || []) {
      const existing = msgStats.get(m.link_id);
      if (!existing) {
        msgStats.set(m.link_id, { count: 1, lastMessage: m.message, lastAt: m.created_at });
      } else {
        existing.count += 1;
      }
    }

    const items: ConversationItem[] = (linksRes.data || []).map((link) => {
      const teacher = teacherMap.get(link.teacher_id);
      const student = studentMap.get(link.student_user_id);
      const stat = msgStats.get(link.id);
      return {
        id: link.id,
        teacher_id: link.teacher_id,
        student_user_id: link.student_user_id,
        subject: link.subject,
        status: link.status,
        teacher_name: teacher?.full_name || "معلم",
        teacher_avatar: teacher?.profile_image_url || null,
        student_name: student?.full_name || "طالب",
        student_avatar: student?.avatar_url || null,
        message_count: stat?.count || 0,
        last_message: stat?.lastMessage || null,
        last_message_at: stat?.lastAt || null,
      };
    });

    // Sort conversations with recent messages first
    items.sort((a, b) => {
      if (a.last_message_at && b.last_message_at) {
        return b.last_message_at.localeCompare(a.last_message_at);
      }
      if (a.last_message_at) return -1;
      if (b.last_message_at) return 1;
      return 0;
    });

    setConversations(items);
    setSelectedId((curr) => (curr && items.some((i) => i.id === curr) ? curr : items[0]?.id || null));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.teacher_name.toLowerCase().includes(q) ||
        c.student_name.toLowerCase().includes(q) ||
        c.subject?.toLowerCase().includes(q) ||
        c.last_message?.toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  const selected = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-background to-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-primary/15 p-2.5 text-primary">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">مراقبة المحادثات</h1>
              <p className="text-sm text-muted-foreground">
                الاطلاع على جميع المحادثات الجارية بين المعلمين والطلاب المرتبطين
              </p>
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ms-1 ${loading ? "animate-spin" : ""}`} />
            تحديث
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr] items-start">
          {/* Conversations List */}
          <section className="rounded-2xl border border-border bg-card p-4 space-y-3">
            <div className="relative">
              <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المعلم، الطالب، أو نص الرسالة..."
                className="pr-9 h-9"
              />
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                لا توجد محادثات مطابقة حالياً.
              </div>
            ) : (
              <div className="space-y-2 max-h-[68vh] overflow-y-auto pl-1">
                {filtered.map((item) => {
                  const isSelected = selectedId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded-xl border p-3 text-right transition ${
                        isSelected
                          ? "border-primary/50 bg-primary/5 shadow-sm"
                          : "border-border bg-background/60 hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <TeacherAvatar name={item.teacher_name} imageUrl={item.teacher_avatar} size="sm" />
                          <span className="text-xs font-bold text-foreground truncate">{item.teacher_name}</span>
                          <ArrowLeftRight className="h-3.5 w-3.5 text-primary shrink-0" />
                          <TeacherAvatar name={item.student_name} imageUrl={item.student_avatar} size="sm" />
                          <span className="text-xs font-bold text-foreground truncate">{item.student_name}</span>
                        </div>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground shrink-0">
                          {item.message_count} رسالة
                        </span>
                      </div>

                      {item.last_message ? (
                        <p className="mt-2 text-xs text-muted-foreground truncate">{item.last_message}</p>
                      ) : (
                        <p className="mt-2 text-[11px] text-muted-foreground/70">لم تبدأ المحادثة بعد</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Chat Viewer */}
          <section>
            {!selected ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
                <MessageCircle className="mb-2 h-8 w-8 opacity-40" />
                اختر محادثة من القائمة للاطلاع على تفاصيلها
              </div>
            ) : (
              <TeacherStudentChat
                linkId={selected.id}
                title={`${selected.teacher_name} ↔ ${selected.student_name}`}
                subtitle={selected.subject || "محادثة معلم وطالب"}
                viewerRole="admin"
                readOnly
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
