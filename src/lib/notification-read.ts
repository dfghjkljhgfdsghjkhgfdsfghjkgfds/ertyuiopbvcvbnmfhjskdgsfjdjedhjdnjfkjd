/**
 * NOTIFICATION READ STATE (client)
 * Read / dismissed ids live in localStorage. The notifications page writes them;
 * the header bell reads the unread count through useUnreadNotificationCount().
 */

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { getCustomerNotifications, type CustomerNotification } from "@/lib/notifications";

export const READ_KEY = "lm_read_notifications";
export const DISMISSED_KEY = "lm_dismissed_notifications";
const CHANGE_EVENT = "lm:notifications-read";

export function readIds(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(key) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function writeIds(key: string, ids: Iterable<string>): void {
  localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Shared with the notifications page (same query key → one request). */
export const notificationsQuery = {
  queryKey: ["customer-notifications"] as const,
  queryFn: (): Promise<CustomerNotification[]> => getCustomerNotifications(),
  staleTime: 15_000,
  refetchInterval: 30_000,
};

/** Unread notifications for the signed-in shopper (0 when signed out). */
export function useUnreadNotificationCount(enabled: boolean): number {
  const { data = [] } = useQuery({ ...notificationsQuery, enabled });
  const [version, setVersion] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(CHANGE_EVENT, bump);
    window.addEventListener("storage", bump); // other tabs
    return () => {
      window.removeEventListener(CHANGE_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);
  return React.useMemo(() => {
    if (!enabled) return 0;
    const read = readIds(READ_KEY);
    const dismissed = readIds(DISMISSED_KEY);
    return data.filter((n) => !read.has(n.id) && !dismissed.has(n.id)).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, enabled, version]);
}
