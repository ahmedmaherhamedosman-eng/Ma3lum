import { useCallback, useEffect, useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCheck } from "lucide-react";
import { BellIcon } from "@/components/HeaderIcons";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { playNotificationSound } from "@/lib/notificationSound";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserNotification {
  id: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export function UserNotificationsBell({ userId }: { userId: string }) {
  const [items, setItems] = useState<UserNotification[]>([]);
  const [open, setOpen] = useState(false);
  const instanceId = useId();

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("user_notifications")
      .select("id, title, message, link, is_read, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(15);
    setItems((data as UserNotification[] | null) || []);
  }, [userId]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 60000);

    const channel = supabase
      .channel(`user-notifications-${userId}-${instanceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const next = payload.new as UserNotification;
          setItems((prev) => (prev.some((i) => i.id === next.id) ? prev : [next, ...prev].slice(0, 15)));
          playNotificationSound(next.title.includes("رسالة") || next.title.includes("رد") ? "message" : "default");
          toast.info(next.title, { description: next.message, duration: 7000 });
        }
      )
      .subscribe();

    return () => {
      window.clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [load, userId, instanceId]);

  const unreadCount = items.filter((i) => !i.is_read).length;

  const markAllRead = async () => {
    const unreadIds = items.filter((i) => !i.is_read).map((i) => i.id);
    if (unreadIds.length === 0) return;
    await supabase.from("user_notifications").update({ is_read: true }).in("id", unreadIds);
    setItems((prev) => prev.map((i) => ({ ...i, is_read: true })));
  };

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void load();
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-[11px] transition-transform hover:-translate-y-0.5 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          title="الإشعارات"
          aria-label="الإشعارات"
        >
          <BellIcon />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -end-1.5 bg-rose-600 text-white text-[10px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-slate-900">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-4 py-3 bg-muted/40">
          <span className="text-sm font-bold">الإشعارات</span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              تحديد الكل كمقروء
            </button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border">
          {items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">لا توجد إشعارات حالياً</div>
          ) : (
            items.map((n) => (
              <div key={n.id} className={`p-3 text-right ${n.is_read ? "opacity-75" : "bg-primary/5"}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-foreground">{n.title}</p>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {new Date(n.created_at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{n.message}</p>
                {n.link && (
                  <Link
                    to={n.link}
                    onClick={() => setOpen(false)}
                    className="mt-1.5 inline-block text-[11px] font-semibold text-primary hover:underline"
                  >
                    عرض التفاصيل ←
                  </Link>
                )}
              </div>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
