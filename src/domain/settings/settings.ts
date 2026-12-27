import { normalizeHex } from "./color";
import { THUMB_LAYOUTS, type ThumbLayoutChoice } from "./thumbnailMode";
import { NOTICE_KINDS, type ToggleNoticeKind } from "./notices";

export const THEMES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEMES)[number];

export const ACCENTS = ["neutral", "custom"] as const;
export type AccentChoice = (typeof ACCENTS)[number];

export const CLOCK_FORMATS = ["system", "12h", "24h"] as const;
export type ClockFormat = (typeof CLOCK_FORMATS)[number];

export const GRID_LEVEL_MIN = 0;
export const GRID_LEVEL_MAX = 10;
export const GRID_LEVEL_DEFAULT = 5;

export const MAX_PROFILE_NAME = 60;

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

export const AUTO_BACKUP_MINUTES = [15, 30, 60, 180, 360, 1440] as const;
export const AUTO_BACKUP_KEEP = [1, 2, 3, 5, 10] as const;
export const MIN_BACKUP_MINUTES = 5;
export const MAX_BACKUP_MINUTES = 1440;
export const MIN_BACKUP_KEEP = 1;
export const MAX_BACKUP_KEEP = 10;

export const MIN_BACKUP_LIMIT_MB = 4;
export const MAX_BACKUP_LIMIT_MB = 10240;
export const DEFAULT_BACKUP_LIMIT_MB = 256;
export const DEFAULT_BACKUP_TARGET_MB = 204;

export type Settings = {
  theme: ThemeChoice;
  accent: AccentChoice;
  accentColor: string;
  plainAccent: boolean;
  profileName: string;
  clockFormat: ClockFormat;
  showGrid: boolean;
  gridLevel: number;
  confirmDelete: boolean;
  showNames: boolean;
  zoomUnlockKey: UnlockKey;
  defaultThumbnail: ThumbLayoutChoice;
  spaceBackground: string;
  spaceBorder: string;
  gridColor: string;
  textColor: string;
  textFill: string;
  textOutline: string;
  strokeColor: string;
  showNotices: boolean;
  hiddenNotices: ToggleNoticeKind[];
  autoBackup: boolean;
  autoBackupMinutes: number;
  autoBackupKeep: number;
  backupLimitMb: number;
  backupTargetMb: number;
  backupFolder: string;
  closeToTray: boolean;
  closeWindowsTogether: boolean;
  runOnStartup: boolean;
  checkForUpdates: boolean;
  updateNotifications: boolean;
  filterSelectsMatches: boolean;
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
  gridColor: "",
  textColor: "",
  textFill: "",
  textOutline: "",
  strokeColor: "",
  showNotices: true,
  hiddenNotices: [],
  autoBackup: true,
  autoBackupMinutes: 60,
  autoBackupKeep: 10,
  backupLimitMb: DEFAULT_BACKUP_LIMIT_MB,
  backupTargetMb: DEFAULT_BACKUP_TARGET_MB,
  backupFolder: "",
  // Off on Linux: some desktops show no tray icon to bring the window back
  closeToTray: !(
    typeof navigator !== "undefined" && /X11.*Linux/.test(navigator.userAgent)
  ),
  closeWindowsTogether: false,
  runOnStartup: false,
  checkForUpdates: true,
  updateNotifications: true,
  filterSelectsMatches: true,
  setupDone: false,
};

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
  "gridColor",
  "textColor",
  "textFill",
  "textOutline",
  "strokeColor",
  "showNotices",
  "hiddenNotices",
  "filterSelectsMatches",
] as const satisfies readonly (keyof Settings)[];

export const MACHINE_LOCAL_KEYS = [
  "autoBackup",
  "autoBackupMinutes",
  "autoBackupKeep",
  "backupLimitMb",
  "backupTargetMb",
  "backupFolder",
  "closeToTray",
  "closeWindowsTogether",
  "runOnStartup",
  "checkForUpdates",
  "updateNotifications",
  "setupDone",
] as const satisfies readonly (keyof Settings)[];

type Unfiled = Exclude<
  keyof Settings,
  (typeof PORTABLE_KEYS)[number] | (typeof MACHINE_LOCAL_KEYS)[number]
>;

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

export function splitSettings(settings: Settings): {
  portable: Partial<Settings>;
  machineLocal: Partial<Settings>;
} {
  return {
    portable: pick(settings, PORTABLE_KEYS),
    machineLocal: pick(settings, MACHINE_LOCAL_KEYS),
  };
}

function objectOf(text: string | null): Record<string, unknown> {
  if (!text) return {};
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function joinSettings(
  portable: string | null,
  machineLocal: string | null,
): string | null {
  if (!portable && !machineLocal) return null;
  const fromPortable = objectOf(portable);
  const fromLocal = objectOf(machineLocal);
  const joined: Record<string, unknown> = {};

  for (const key of PORTABLE_KEYS) {
    if (key in fromPortable) joined[key] = fromPortable[key];
  }

  for (const key of MACHINE_LOCAL_KEYS) {
    if (key in fromLocal) joined[key] = fromLocal[key];
  }

  return JSON.stringify(joined);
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

function hexOrEmpty(value: unknown): string {
  return typeof value === "string" ? (normalizeHex(value) ?? "") : "";
}

function noticeList(value: unknown): ToggleNoticeKind[] {
  if (!Array.isArray(value)) return [];

  return NOTICE_KINDS.filter((kind) => value.includes(kind)).sort();
}

const LEGACY_GRID: Record<string, number> = {
  sparse: 2,
  normal: 5,
  dense: 8,
};

function gridLevelOf(data: Record<string, unknown>): number {
  const level = whole(data.gridLevel, GRID_LEVEL_MIN, GRID_LEVEL_MAX, -1);
  if (level !== -1) return level;

  const old =
    typeof data.gridDensity === "string"
      ? LEGACY_GRID[data.gridDensity]
      : undefined;

  return old ?? GRID_LEVEL_DEFAULT;
}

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

  const limitMb = whole(
    data.backupLimitMb,
    MIN_BACKUP_LIMIT_MB,
    MAX_BACKUP_LIMIT_MB,
    DEFAULT_SETTINGS.backupLimitMb,
  );

  const targetMb = Math.min(
    limitMb,
    whole(
      data.backupTargetMb,
      0,
      MAX_BACKUP_LIMIT_MB,
      DEFAULT_SETTINGS.backupTargetMb,
    ),
  );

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
    gridColor: hexOrEmpty(data.gridColor),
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
    backupLimitMb: limitMb,
    backupTargetMb: targetMb,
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
    updateNotifications:
      typeof data.updateNotifications === "boolean"
        ? data.updateNotifications
        : DEFAULT_SETTINGS.updateNotifications,
    filterSelectsMatches:
      typeof data.filterSelectsMatches === "boolean"
        ? data.filterSelectsMatches
        : DEFAULT_SETTINGS.filterSelectsMatches,
    setupDone:
      typeof data.setupDone === "boolean"
        ? data.setupDone
        : DEFAULT_SETTINGS.setupDone,
  };
}
