/**
 * ADMIN MESSAGE NOTIFIER — runs on every admin page.
 * Polls the chat inbox; when a customer sends a new message it plays the admin
 * sound and shows a toast with the sender and a preview, linking to Messages.
 */

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { adminListChats } from "@/lib/admin/aftersales-fn";
import { playNotifySound, primeNotifySound } from "@/lib/notify-sound";

export function AdminMessageNotifier() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const seen = React.useRef<Map<string, string> | null>(null);

  React.useEffect(() => primeNotifySound(), []);

  const { data } = useQuery({
    queryKey: ["admin", "chat-notifier"],
    queryFn: () => adminListChats({ data: {} }),
    refetchInterval: 10_000,
    refetchIntervalInBackground: true,
    retry: false,
  });

  React.useEffect(() => {
    if (!data) return;
    const next = new Map(data.threads.map((t) => [t.id, t.lastMessageAt]));
    const prev = seen.current;
    seen.current = next;
    if (!prev) return; // first load: don't announce old messages

    const fresh = data.threads.filter((t) => t.unread > 0 && t.lastMessageAt !== prev.get(t.id));
    if (fresh.length === 0) return;

    playNotifySound("admin");
    // The Messages page refreshes itself; elsewhere show a popup.
    qc.invalidateQueries({ queryKey: ["admin", "chats"] });
    for (const t of fresh.slice(0, 3)) {
      const who = t.customerName || t.customerEmail || "Customer";
      toast(`💬 New message from ${who}`, {
        id: `chat-${t.id}`,
        description: (t.lastMessage ?? "").slice(0, 120),
        duration: 8000,
        action:
          pathname === "/admin/messages"
            ? undefined
            : { label: "Open", onClick: () => navigate({ to: "/admin/messages" }) },
      });
    }
  }, [data, navigate, pathname, qc]);

  return null;
}
