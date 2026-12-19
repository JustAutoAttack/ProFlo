import { normalizeHex } from "./color";
import { THUMB_LAYOUTS, type ThumbLayoutChoice } from "./thumbnailMode";
import { NOTICE_KINDS, type ToggleNoticeKind } from "./notices";

export const THEMES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEMES)[number];

/** Neutral is the quiet grey look. Custom uses a color the person picks. */
export const ACCENTS = ["neutral", "custom"] as const;
export type AccentChoice = (typeof ACCENTS)[number];

/** System follows the operating system's locale. */
export const CLOCK_FORMATS = ["system", "12h", "24h"] as const;
export type ClockFormat = (typeof CLOCK_FORMATS)[number];

/** Grid detail, 0 (almost no lines) to 10 (very fine). 5 is the standard grid, the middle. */
export const GRID_LEVEL_MIN = 0;
export const GRID_LEVEL_MAX = 10;
export const GRID_LEVEL_DEFAULT = 5;

export const MAX_PROFILE_NAME = 60;

/** Keys that can be held while zooming out to leave a space. Esc always leaves. */
export const UNLOCK_KEYS = ["alt", "ctrl", "meta"] as const;
export type UnlockKey = (typeof UNLOCK_KEYS)[number];

const UNLOCK_KEY_NAMES: Record<UnlockKey, string> = {
  alt: "Alt",
  ctrl: "Ctrl",
  meta: "Cmd/Win",
};

export function unlockKeyName(key: UnlockKey): string {
  return UNLOCK_KEY_NAMES[key];
}

/** What the auto-backup menus offer. A saved value outside them is still honored. */
export const AUTO_BACKUP_MINUTES = [15, 30, 60, 180, 360, 1440] as const;
export const AUTO_BACKUP_KEEP = [3, 5, 10, 20, 50] as const;
export const MIN_BACKUP_MINUTES = 5;
export const MAX_BACKUP_MINUTES = 1440;
export const MIN_BACKUP_KEEP = 1;
export const MAX_BACKUP_KEEP = 100;

/**
 * App preferences. Not part of the library, so they are never undone.
 * Every setting is either portable (it travels in a backup) or machine-local (it never does).
 */
export type Settings = {
  /** System follows the operating system's light or dark setting. */
  theme: ThemeChoice;
  /** The accent for controls and selection. The canvas itself stays quiet. */
  accent: AccentChoice;
  /** The color of the custom accent. Empty means the default blue. */
  accentColor: string;
  /** Plain colors also turns the accent off. */
  plainAccent: boolean;
  /** A label for the person using the app. Not an account. */
  profileName: string;
  /** How the clock in the footer shows the time. */
  clockFormat: ClockFormat;
  /** Draw the grid on canvases. */
  showGrid: boolean;
  /** Grid detail from 1 (almost none) to 10 (very fine). 5 is standard. */
  gridLevel: number;
  /** Ask before deleting a space that holds things. */
  confirmDelete: boolean;
  /** Label objects and spaces on the canvas. */
  showNames: boolean;
  /** The key to hold while zooming out to leave a space. Esc always leaves. */
  zoomUnlockKey: UnlockKey;
  /** How a space's thumbnail is made when it has no choice of its own. */
  defaultThumbnail: ThumbLayoutChoice;
  /** Canvas color of a space that has none of its own. Empty means the built-in tint. */
  spaceBackground: string;
  /** Frame color of a space that has none of its own. Empty means the built-in tint. */
  spaceBorder: string;
  /** Default text and stroke colors. Empty means the built-in color. */
  textColor: string;
  textFill: string;
  textOutline: string;
  strokeColor: string;
  /** The master switch for notices. Errors always show. */
  showNotices: boolean;
  /** Notice kinds the person switched off. */
  hiddenNotices: ToggleNoticeKind[];
  /** Copy the library to the backup folder on a schedule. Rust reads this. */
  autoBackup: boolean;
  /** Minutes between auto-backups. */
  autoBackupMinutes: number;
  /** How many auto-backups to keep. */
  autoBackupKeep: number;
  /** Where backups go. Empty means the default folder inside the app's data folder. */
  backupFolder: string;
  /** Closing the window hides it in the tray instead of quitting. Machine-local. */
  closeToTray: boolean;
  /** Closing the main window closes every other window too. Machine-local. */
  closeWindowsTogether: boolean;
  /** Start ProFlo when the person signs in. Machine-local. */
  runOnStartup: boolean;
  /** Look for a newer version on launch and now and then. Machine-local. */
  checkForUpdates: boolean;
  /** The first-run setup has been done on this computer. Machine-local. */
  setupDone: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  accent: "neutral",
  accentColor: "",
  plainAccent: false,
  profileName: "",
  clockFormat: "system",
  showGrid: true,
  gridLevel: GRID_LEVEL_DEFAULT,
  confirmDelete: true,
  showNames: true,
  zoomUnlockKey: "alt",
  defaultThumbnail: "preserve",
  spaceBackground: "",
  spaceBorder: "",
  textColor: "",
  textFill: "",
  textOutline: "",
  strokeColor: "",
  showNotices: true,
  hiddenNotices: [],
  autoBackup: true,
  autoBackupMinutes: 60,
  autoBackupKeep: 10,
  backupFolder: "",
  closeToTray: true,
  closeWindowsTogether: false,
  runOnStartup: false,
  checkForUpdates: true,
  setupDone: false,
};

/**
 * Travel in a `.pflob` backup. Keep in step with `PORTABLE_APP_KEYS` in
 * `src-tauri/src/backup/mod.rs`, which is what the backup writer actually uses.
 */
export const PORTABLE_KEYS = [
  "theme",
  "accent",
  "accentColor",
  "plainAccent",
  "profileName",
  "clockFormat",
  "showGrid",
  "gridLevel",
  "confirmDelete",
  "showNames",
  "zoomUnlockKey",
  "defaultThumbnail",
  "spaceBackground",
  "spaceBorder",
  "textColor",
  "textFill",
  "textOutline",
  "strokeColor",
  "showNotices",
  "hiddenNotices",
  "autoBackup",
  "autoBackupMinutes",
  "autoBackupKeep",
] as const satisfies readonly (keyof Settings)[];

/**
 * Never travel: a backup restored on another computer must not point at a folder that is not
 * there or turn on startup behaviour.
 */
export const MACHINE_LOCAL_KEYS = [
  "backupFolder",
  "closeToTray",
  "closeWindowsTogether",
  "runOnStartup",
  "checkForUpdates",
  "setupDone",
] as const satisfies readonly (keyof Settings)[];

type Unfiled = Exclude<
  keyof Settings,
  (typeof PORTABLE_KEYS)[number] | (typeof MACHINE_LOCAL_KEYS)[number]
>;

/** Stops compiling when a setting is added to `Settings` but filed in neither list. */
export const ALL_SETTINGS_FILED: [Unfiled] extends [never] ? true : never =
  true;

function pick(
  settings: Settings,
  keys: readonly (keyof Settings)[],
): Partial<Settings> {
  return Object.fromEntries(
    keys.map((key) => [key, settings[key]]),
  ) as Partial<Settings>;
}

/** The two halves of the settings: what a backup carries, and what stays on this computer. */
export function splitSettings(settings: Settings): {
  portable: Partial<Settings>;
  machineLocal: Partial<Settings>;
} {
  return {
    portable: pick(settings, PORTABLE_KEYS),
    machineLocal: pick(settings, MACHINE_LOCAL_KEYS),
  };
}

function whole(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
    ? value
    : fallback;
}

/** A hex color as "#rrggbb", or an empty string for anything else. */
function hexOrEmpty(value: unknown): string {
  return typeof value === "string" ? (normalizeHex(value) ?? "") : "";
}

/** The valid notice kinds, sorted alphabetically and without repeats. */
function noticeList(value: unknown): ToggleNoticeKind[] {
  if (!Array.isArray(value)) return [];

  return NOTICE_KINDS.filter((kind) => value.includes(kind)).sort();
}

const LEGACY_GRID: Record<string, number> = { sparse: 2, normal: 5, dense: 8 };

/** The grid level, reading the old three-choice setting if that is all that was saved. */
function gridLevelOf(data: Record<string, unknown>): number {
  const level = whole(data.gridLevel, GRID_LEVEL_MIN, GRID_LEVEL_MAX, -1);
  if (level !== -1) return level;
  const old =
    typeof data.gridDensity === "string"
      ? LEGACY_GRID[data.gridDensity]
      : undefined;
  return old ?? GRID_LEVEL_DEFAULT;
}

/** Reads saved settings, keeping what is valid and falling back to defaults for the rest. */
export function parseSettings(text: string | null): Settings {
  if (!text) return DEFAULT_SETTINGS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (typeof value !== "object" || value === null) return DEFAULT_SETTINGS;
  const data = value as Record<string, unknown>;
  return {
    theme: THEMES.includes(data.theme as ThemeChoice)
      ? (data.theme as ThemeChoice)
      : DEFAULT_SETTINGS.theme,
    accent: ACCENTS.includes(data.accent as AccentChoice)
      ? (data.accent as AccentChoice)
      : DEFAULT_SETTINGS.accent,
    accentColor: hexOrEmpty(data.accentColor),
    plainAccent:
      typeof data.plainAccent === "boolean"
        ? data.plainAccent
        : DEFAULT_SETTINGS.plainAccent,
    profileName:
      typeof data.profileName === "string"
        ? data.profileName.trim().slice(0, MAX_PROFILE_NAME)
        : DEFAULT_SETTINGS.profileName,
    clockFormat: CLOCK_FORMATS.includes(data.clockFormat as ClockFormat)
      ? (data.clockFormat as ClockFormat)
      : DEFAULT_SETTINGS.clockFormat,
    showGrid:
      typeof data.showGrid === "boolean"
        ? data.showGrid
        : DEFAULT_SETTINGS.showGrid,
    gridLevel: gridLevelOf(data),
    confirmDelete:
      typeof data.confirmDelete === "boolean"
        ? data.confirmDelete
        : DEFAULT_SETTINGS.confirmDelete,
    showNames:
      typeof data.showNames === "boolean"
        ? data.showNames
        : DEFAULT_SETTINGS.showNames,
    zoomUnlockKey: UNLOCK_KEYS.includes(data.zoomUnlockKey as UnlockKey)
      ? (data.zoomUnlockKey as UnlockKey)
      : DEFAULT_SETTINGS.zoomUnlockKey,
    defaultThumbnail: THUMB_LAYOUTS.includes(
      data.defaultThumbnail as ThumbLayoutChoice,
    )
      ? (data.defaultThumbnail as ThumbLayoutChoice)
      : DEFAULT_SETTINGS.defaultThumbnail,
    spaceBackground: hexOrEmpty(data.spaceBackground),
    spaceBorder: hexOrEmpty(data.spaceBorder),
    textColor: hexOrEmpty(data.textColor),
    textFill: hexOrEmpty(data.textFill),
    textOutline: hexOrEmpty(data.textOutline),
    strokeColor: hexOrEmpty(data.strokeColor),
    showNotices:
      typeof data.showNotices === "boolean"
        ? data.showNotices
        : DEFAULT_SETTINGS.showNotices,
    hiddenNotices: noticeList(data.hiddenNotices),
    autoBackup:
      typeof data.autoBackup === "boolean"
        ? data.autoBackup
        : DEFAULT_SETTINGS.autoBackup,
    autoBackupMinutes: whole(
      data.autoBackupMinutes,
      MIN_BACKUP_MINUTES,
      MAX_BACKUP_MINUTES,
      DEFAULT_SETTINGS.autoBackupMinutes,
    ),
    autoBackupKeep: whole(
      data.autoBackupKeep,
      MIN_BACKUP_KEEP,
      MAX_BACKUP_KEEP,
      DEFAULT_SETTINGS.autoBackupKeep,
    ),
    backupFolder:
      typeof data.backupFolder === "string"
        ? data.backupFolder.trim()
        : DEFAULT_SETTINGS.backupFolder,
    closeToTray:
      typeof data.closeToTray === "boolean"
        ? data.closeToTray
        : DEFAULT_SETTINGS.closeToTray,
    closeWindowsTogether:
      typeof data.closeWindowsTogether === "boolean"
        ? data.closeWindowsTogether
        : DEFAULT_SETTINGS.closeWindowsTogether,
    runOnStartup:
      typeof data.runOnStartup === "boolean"
        ? data.runOnStartup
        : DEFAULT_SETTINGS.runOnStartup,
    checkForUpdates:
      typeof data.checkForUpdates === "boolean"
        ? data.checkForUpdates
        : DEFAULT_SETTINGS.checkForUpdates,
    setupDone:
      typeof data.setupDone === "boolean"
        ? data.setupDone
        : DEFAULT_SETTINGS.setupDone,
  };
}
