import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import Notices from "@/features/notices/Notices";
import WindowControls from "@/features/window/WindowControls";
import { chooseBackupFolder, defaultBackupFolder } from "@/ipc/backup";
import {
  AUTO_BACKUP_KEEP,
  AUTO_BACKUP_MINUTES,
  MAX_PROFILE_NAME,
} from "@/model/settings";
import { useDashboardStore } from "@/stores/dashboard";
import { pushEvent } from "@/stores/feed";
import { useSettingsStore } from "@/stores/settings";
import { applyRunOnStartup } from "./actions";
import appIcon from "@/assets/icon.png";

const isMac =
  typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent);

const STEPS = [
  { id: "welcome", label: "Welcome" },
  { id: "backup", label: "Your data" },
  { id: "behavior", label: "Behavior" },
  { id: "profile", label: "You" },
] as const;

const SWATCHES = [
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#fb7185",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
];

const DEFAULT_CUSTOM = "#0ea5e9";

const SELECT =
  "bg-background focus:ring-ring rounded border px-2 py-1.5 text-sm outline-none focus:ring-1 disabled:opacity-50";

function intervalLabel(minutes: number): string {
  if (minutes === 60) return "Every hour";
  if (minutes === 1440) return "Every day";
  if (minutes % 60 === 0) return `Every ${minutes / 60} hours`;
  return `Every ${minutes} minutes`;
}

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 border-b py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <h3 className="text-sm font-medium">{title}</h3>
        {description && (
          <p className="text-muted-foreground mt-1 text-sm break-words">
            {description}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Progress({
  step,
  reached,
  onGo,
}: {
  step: number;
  reached: number;
  onGo: (index: number) => void;
}) {
  return (
    <nav aria-label="Setup progress" className="flex items-center">
      {STEPS.map((item, index) => {
        const done = index < step;
        const available = index <= reached;
        return (
          <div key={item.id} className="flex items-center">
            <button
              type="button"
              disabled={!available}
              aria-current={index === step ? "true" : undefined}
              onClick={() => onGo(index)}
              className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm disabled:opacity-50"
            >
              <span
                className={`flex size-6 items-center justify-center rounded-full border text-xs font-medium ${
                  done
                    ? "bg-primary text-primary-foreground border-transparent"
                    : index === step
                      ? "border-primary text-primary"
                      : "text-muted-foreground"
                }`}
              >
                {done ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span className="hidden sm:inline">{item.label}</span>
            </button>
            {index < STEPS.length - 1 && (
              <span
                className={`h-px w-6 sm:w-10 ${done ? "bg-primary" : "bg-border"}`}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}

function Welcome() {
  const initial = useSettingsStore.getState().settings;
  const accent = useSettingsStore((state) => state.settings.accent);
  const accentColor = useSettingsStore((state) => state.settings.accentColor);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [name, setName] = useState(initial.profileName);
  const [folder, setFolder] = useState(initial.backupFolder);
  const [defaultFolder, setDefaultFolder] = useState("");
  const [autoBackup, setAutoBackup] = useState(initial.autoBackup);
  const [minutes, setMinutes] = useState(initial.autoBackupMinutes);
  const [keep, setKeep] = useState(initial.autoBackupKeep);
  const [tray, setTray] = useState(initial.closeToTray);
  const [startup, setStartup] = useState(initial.runOnStartup);
  const [updates, setUpdates] = useState(initial.checkForUpdates);
  const [busy, setBusy] = useState(false);
  const chosen = accent === "custom" ? accentColor || SWATCHES[0] : null;
  const [customActive, setCustomActive] = useState(
    chosen !== null && !SWATCHES.includes(chosen),
  );
  const [customColor, setCustomColor] = useState(
    chosen !== null && !SWATCHES.includes(chosen) ? chosen : DEFAULT_CUSTOM,
  );
  const last = step === STEPS.length - 1;

  const minuteOptions: number[] = (
    AUTO_BACKUP_MINUTES as readonly number[]
  ).includes(minutes)
    ? [...AUTO_BACKUP_MINUTES]
    : [...AUTO_BACKUP_MINUTES, minutes].sort((a, b) => a - b);
  const keepOptions: number[] = (
    AUTO_BACKUP_KEEP as readonly number[]
  ).includes(keep)
    ? [...AUTO_BACKUP_KEEP]
    : [...AUTO_BACKUP_KEEP, keep].sort((a, b) => a - b);

  useEffect(() => {
    defaultBackupFolder()
      .then(setDefaultFolder)
      .catch(() => setDefaultFolder(""));
  }, []);

  function go(index: number) {
    setStep(index);
    setReached((value) => Math.max(value, index));
  }

  function pickAccent(color: string | null) {
    useSettingsStore
      .getState()
      .update(
        color === null
          ? { accent: "neutral" }
          : { accent: "custom", accentColor: color },
      );
  }

  async function chooseFolder() {
    try {
      const picked = await chooseBackupFolder();
      if (picked) setFolder(picked);
    } catch (error) {
      pushEvent(String(error), "error");
    }
  }

  async function finish() {
    setBusy(true);
    let runOnStartup = startup;
    if (runOnStartup !== initial.runOnStartup) {
      if (!(await applyRunOnStartup(runOnStartup))) runOnStartup = false;
    }
    useDashboardStore.getState().show();
    useSettingsStore.getState().update({
      profileName: name.trim(),
      backupFolder: folder,
      autoBackup,
      autoBackupMinutes: minutes,
      autoBackupKeep: keep,
      closeToTray: tray,
      runOnStartup,
      checkForUpdates: updates,
      setupDone: true,
    });
  }

  return (
    <div className="bg-background flex h-screen flex-col overflow-hidden">
      <header
        data-tauri-drag-region
        className="flex h-12 shrink-0 items-center justify-end select-none"
      >
        {!isMac && <WindowControls />}
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto">
        {/* Every part has a fixed size, so the steps and the buttons never move */}
        <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-6 px-6 pb-10">
          <div className="flex h-10 shrink-0 items-center justify-center">
            <Progress step={step} reached={reached} onGo={go} />
          </div>

          <section className="bg-card h-[30rem] shrink-0 overflow-y-auto rounded-xl border p-8 shadow-sm">
            {step === 0 && (
              <div className="flex min-h-full flex-col items-center justify-center gap-4 text-center">
                <img src={appIcon} alt="ProFlo" className="size-16" />
                <h1 className="text-2xl font-semibold tracking-tight">
                  Welcome to ProFlo
                </h1>
                <p className="text-muted-foreground max-w-sm text-sm">
                  Ideas have room to grow. A few quick choices and you are ready
                  to start.
                </p>
              </div>
            )}

            {step === 1 && (
              <>
                <h1 className="text-xl font-semibold tracking-tight">
                  Protect your work
                </h1>
                <p className="text-muted-foreground mt-1 mb-6 text-sm">
                  ProFlo saves every edit at once. Backups guard against a
                  failed disk or a lost computer.
                </p>
                <Row
                  title="Auto-backup"
                  description="Copies your library in the background, only when something has changed."
                >
                  <Switch
                    checked={autoBackup}
                    label="Auto-backup"
                    onCheckedChange={setAutoBackup}
                  />
                </Row>
                <Row title="How often">
                  <select
                    aria-label="Auto-backup interval"
                    className={SELECT}
                    disabled={!autoBackup}
                    value={minutes}
                    onChange={(event) => setMinutes(Number(event.target.value))}
                  >
                    {minuteOptions.map((value) => (
                      <option key={value} value={value}>
                        {intervalLabel(value)}
                      </option>
                    ))}
                  </select>
                </Row>
                <Row
                  title="Backups to keep"
                  description="The oldest auto-backups are deleted."
                >
                  <select
                    aria-label="Number of auto-backups to keep"
                    className={SELECT}
                    disabled={!autoBackup}
                    value={keep}
                    onChange={(event) => setKeep(Number(event.target.value))}
                  >
                    {keepOptions.map((value) => (
                      <option key={value} value={value}>
                        Newest {value}
                      </option>
                    ))}
                  </select>
                </Row>
                <Row
                  title="Backup folder"
                  description={folder || defaultFolder || "The default folder"}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void chooseFolder()}
                  >
                    Choose…
                  </Button>
                </Row>
              </>
            )}

            {step === 2 && (
              <>
                <h1 className="text-xl font-semibold tracking-tight">
                  How ProFlo runs
                </h1>
                <p className="text-muted-foreground mt-1 mb-6 text-sm">
                  Decide how ProFlo behaves on this computer.
                </p>
                <Row
                  title="Keep running in the tray"
                  description="Closing the window hides ProFlo, so it reopens instantly. Quit from the tray icon."
                >
                  <Switch
                    checked={tray}
                    label="Keep running in the tray"
                    onCheckedChange={setTray}
                  />
                </Row>
                <Row
                  title="Start when I sign in"
                  description="Starts hidden if the tray is on."
                >
                  <Switch
                    checked={startup}
                    label="Start when I sign in"
                    onCheckedChange={setStartup}
                  />
                </Row>
                <Row
                  title="Check for updates"
                  description="Sends no library content or personal information."
                >
                  <Switch
                    checked={updates}
                    label="Check for updates"
                    onCheckedChange={setUpdates}
                  />
                </Row>
              </>
            )}

            {step === 3 && (
              <>
                <h1 className="text-xl font-semibold tracking-tight">
                  Make it yours
                </h1>
                <p className="text-muted-foreground mt-1 mb-6 text-sm">
                  Your name and your color are how ProFlo knows you.
                </p>
                <Row title="Your name" description="A label, not an account.">
                  <input
                    value={name}
                    maxLength={MAX_PROFILE_NAME}
                    placeholder="Your name"
                    aria-label="Profile name"
                    className="bg-background focus:ring-ring w-44 rounded border px-2 py-1.5 text-sm outline-none focus:ring-1"
                    onChange={(event) => setName(event.target.value)}
                  />
                </Row>
                <div className="pt-4">
                  <h3 className="text-sm font-medium">Your color</h3>
                  <p className="text-muted-foreground mt-1 mb-3 text-sm">
                    Colors controls, selection and the docks.
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Accent color"
                    className="flex flex-wrap items-center gap-2"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={chosen === null}
                      aria-label="Neutral"
                      title="Neutral"
                      data-no-hover
                      onClick={() => pickAccent(null)}
                      className={`bg-muted size-8 rounded-full border ${
                        chosen === null
                          ? "ring-primary ring-2 ring-offset-2"
                          : ""
                      }`}
                    />
                    {SWATCHES.map((color) => (
                      <button
                        key={color}
                        type="button"
                        role="radio"
                        aria-checked={chosen === color && !customActive}
                        aria-label={color}
                        data-no-hover
                        onClick={() => {
                          setCustomActive(false);
                          pickAccent(color);
                        }}
                        style={{ backgroundColor: color }}
                        className={`size-8 rounded-full ${
                          chosen === color && !customActive
                            ? "ring-primary ring-2 ring-offset-2"
                            : ""
                        }`}
                      />
                    ))}
                    <label
                      title="Choose any color"
                      className={`relative flex h-8 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm ${
                        customActive ? "ring-primary ring-2 ring-offset-2" : ""
                      }`}
                    >
                      <span
                        aria-hidden
                        className="size-4 rounded-full border"
                        style={{ backgroundColor: customColor }}
                      />
                      Custom
                      <input
                        type="color"
                        aria-label="Custom accent color"
                        value={customColor}
                        onChange={(event) => {
                          setCustomColor(event.target.value);
                          setCustomActive(true);
                          pickAccent(event.target.value);
                        }}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </label>
                  </div>
                </div>
              </>
            )}
          </section>

          <div className="flex h-10 shrink-0 items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              className={step === 0 ? "invisible" : ""}
              onClick={() => go(step - 1)}
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
            {last ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => void finish()}
              >
                Get started
              </Button>
            ) : (
              <Button type="button" onClick={() => go(step + 1)}>
                {step === 0 ? "Begin" : "Continue"}
                <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </main>
      <ConfirmDialog />
      <Notices />
    </div>
  );
}

/** Shows the welcome steps in place of the app until setup is done on this computer. */
export default function FirstRunSetup({ children }: { children: ReactNode }) {
  const needed = useSettingsStore(
    (state) => state.loaded && !state.settings.setupDone,
  );
  return needed ? <Welcome /> : children;
}
