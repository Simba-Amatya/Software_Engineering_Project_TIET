// ============================================================
// notifications.ts — Tiny shared store for dashboard notifications
// ============================================================
// Any component can call pushNotification(); the bell in AppHeader
// subscribes with useNotifications(). Items are saved in
// localStorage so read/unread state survives a page refresh, and
// each alert has a `key` so the same alert is never added twice.
// ============================================================

import { useSyncExternalStore } from "react";

export type NotificationKind = "price" | "index" | "ml" | "watchlist";

export interface NotificationItem {
  id: string;
  key: string;
  kind: NotificationKind;
  title: string;
  desc: string;
  createdAt: number; // ms since epoch
  read: boolean;
  to?: string;
}

const STORAGE_KEY = "marketlens_notifications";
const MAX_ITEMS = 50;

function load(): NotificationItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as NotificationItem[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let items: NotificationItem[] = load();
const listeners = new Set<() => void>();

function commit(next: NotificationItem[]) {
  items = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable — ignore */
  }
  listeners.forEach((l) => l());
}

export function pushNotification(
  n: Omit<NotificationItem, "id" | "createdAt" | "read">,
) {
  // Same alert already exists (read or not) -> don't repeat it
  if (items.some((x) => x.key === n.key)) return;
  const item: NotificationItem = {
    ...n,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    read: false,
  };
  commit([item, ...items].slice(0, MAX_ITEMS));
}

export function markRead(id: string) {
  commit(items.map((n) => (n.id === id ? { ...n, read: true } : n)));
}

export function markAllRead() {
  if (items.some((n) => !n.read)) commit(items.map((n) => ({ ...n, read: true })));
}

export function clearNotifications() {
  commit([]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep other tabs in sync
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      items = load();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useNotifications(): NotificationItem[] {
  return useSyncExternalStore(subscribe, () => items, () => items);
}

export function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
