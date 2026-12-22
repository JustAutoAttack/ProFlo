import { create } from "zustand";
import { noticeKindFor, type NoticeKind } from "@/domain/settings/notices";
import { useFocusStore } from "@/stores/ui/focus";
import { useSettingsStore } from "@/stores/settings/settings";

export const MAX_EVENTS = 5;

/** How long an ordinary notice stays, and how long its bar takes to drain. */
export const NOTICE_MS = 4000;

export type FeedEvent = {
  id: number;
  message: string;
  tone: "info" | "error";
  /** How many times in a row this happened. */
  count: number;
  /** Milliseconds until it fades, or null for a notice that stays until dismissed. */
  duration: number | null;
  /** An optional button on the notice, such as a way to the place that fixes it. */
  action?: { label: string; run: () => void };
};

type FeedStore = {
  events: FeedEvent[];
  dismiss: (id: number) => void;
};

export const useFeedStore = create<FeedStore>()((set) => ({
  events: [],
  dismiss: (id) =>
    set((state) => ({ events: state.events.filter((e) => e.id !== id) })),
}));

const timers = new Map<number, ReturnType<typeof setTimeout>>();
let nextId = 1;

/** Whether the person's notice settings let this kind through. Errors are never asked. */
function allowed(kind: NoticeKind): boolean {
  const focus = useFocusStore.getState();
  if (focus.on && focus.disableNotices) return false;
  const { showNotices, hiddenNotices } = useSettingsStore.getState().settings;
  if (!showNotices) return false;
  return kind === "other" || !hiddenNotices.includes(kind);
}

/**
 * Adds to the feed. A repeat of the newest event counts up instead of adding a row.
 * Errors stay until they are dismissed, and cannot be switched off. Other notices can be
 * hidden in Settings, as a whole or by kind. The kind comes from the words unless given.
 */
export function pushEvent(
  message: string,
  tone: FeedEvent["tone"] = "info",
  kind: NoticeKind = noticeKindFor(message),
  action?: FeedEvent["action"],
) {
  if (tone === "info" && !allowed(kind)) return;
  const { events } = useFeedStore.getState();
  const last = events[events.length - 1];
  const repeat = last?.message === message && last.tone === tone;
  const id = repeat ? last.id : nextId++;
  const count = repeat && tone === "info" ? last.count + 1 : 1;
  const duration = tone === "error" ? null : NOTICE_MS;
  const event: FeedEvent = { id, message, tone, count, duration, action };
  useFeedStore.setState({
    events: [...(repeat ? events.slice(0, -1) : events), event].slice(
      -MAX_EVENTS,
    ),
  });
  clearTimeout(timers.get(id));
  timers.delete(id);
  if (duration !== null) {
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id);
        useFeedStore.getState().dismiss(id);
      }, duration),
    );
  }
}
