/** The kinds of notice that can be switched off one by one. */
export const NOTICE_KINDS = [
  "clipboard",
  "delete",
  "import",
  "backup",
  "history",
  "organize",
  "updates",
] as const;
export type ToggleNoticeKind = (typeof NOTICE_KINDS)[number];

/** "other" has no switch of its own: only the master switch hides it. */
export type NoticeKind = ToggleNoticeKind | "other";

export const NOTICE_LABELS: Record<
  ToggleNoticeKind,
  { title: string; description: string }
> = {
  clipboard: {
    title: "Copy and paste",
    description: "Copied, cut, pasted and duplicated items.",
  },
  delete: {
    title: "Delete and Trash",
    description: "Deleted items, and Trash restores and empties.",
  },
  import: {
    title: "Import",
    description: "Images and documents added to the library.",
  },
  backup: {
    title: "Backup",
    description: "Backups saved and the library restored.",
  },
  history: {
    title: "Undo and redo",
    description: "Steps undone or redone.",
  },
  organize: {
    title: "Organize and layout",
    description: "Moving, grouping, arranging and other edits.",
  },
  updates: { title: "Updates", description: "A newer version is available." },
};

const RULES: [RegExp, ToggleNoticeKind][] = [
  [/^(undo|redo|undid|redid)\b/i, "history"],
  [/^(backup|auto-?save|restore point|library restored)/i, "backup"],
  [/^(copied|cut|pasted|duplicated)\b/i, "clipboard"],
  [/^(delet|empt)|trash/i, "delete"],
  [/^import/i, "import"],
  [/is available|^update/i, "updates"],
];

/**
 * Which kind a notice belongs to, from its words. Anything unrecognised gets `fallback`:
 * edits made through the library pass "organize", everything else stays "other".
 */
export function noticeKindFor(
  message: string,
  fallback: NoticeKind = "other",
): NoticeKind {
  for (const [rule, kind] of RULES) {
    if (rule.test(message)) return kind;
  }
  return fallback;
}
