import { useEffect, useState, type ReactNode } from "react";
import { Archive, FolderOpen, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatBytes, plural } from "@/lib/format";
import { STORAGE_LABEL } from "@/modules/safety/storage/kinds";
import StorageSummary from "@/modules/safety/storage/StorageSummary";
import StorageSwatch from "@/modules/safety/storage/StorageSwatch";
import { useFootprint } from "@/modules/safety/storage/useFootprint";
import { useStorage } from "@/modules/safety/storage/useStorage";
import { useUnused } from "@/modules/safety/storage/useUnused";
import {
  deleteBackup,
  pinBackup,
  revealBackup,
  verifyBackup,
} from "@/ipc/backup";
import {
  clearPreviews,
  clearUnusedContent,
  deleteAllContent,
  unusedContent,
} from "@/ipc/dashboard";
import { KIND_LABEL, type BackupRow } from "@/domain/backup/backupRows";
import { useBackupUiStore } from "@/stores/backup/backupUi";
import { useConfirmStore } from "@/stores/ui/confirm";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { pushEvent } from "@/stores/ui/feed";
import { useLibraryStore } from "@/stores/library/library";
import { freezeWrites, unfreezeWrites } from "@/lib/persisted";
import BackupLimits from "./BackupLimits";
import { askReset, askRestore, noteAfterReload } from "./restore";
import { compactBytes } from "./sizes";

type Check = { ok: boolean; text: string };

const DESTRUCTIVE =
  "hover:bg-destructive/15 hover:text-destructive hover:border-destructive/40";

const size = compactBytes;

function contents(row: BackupRow): string {
  if (!row.readable) return "Does not open";
  return `${plural(row.projects, "project")}, ${plural(row.items, "item")}, uses ${plural(row.images, "image")}`;
}

async function reload() {
  const ui = useBackupUiStore.getState();
  await Promise.all([ui.loadRows(), ui.refresh()]);
}

function changed() {
  useDashboardStore.getState().noteBackup();
}

function Section({
  icon,
  title,
  hint,
  amount,
  action,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  amount?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex items-center gap-3">
        {icon}
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium">{title}</h3>
          <p className="text-muted-foreground text-xs">{hint}</p>
        </div>
        {amount !== undefined && (
          <span className="text-sm font-medium tabular-nums">{amount}</span>
        )}
        {action}
      </div>
      {children}
    </section>
  );
}

function Line({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        {value !== undefined && <span className="tabular-nums">{value}</span>}
        {children}
      </div>
    </div>
  );
}

/** The storage manager: every kind of storage, with its own controls. */
export default function BackupManagerDialog() {
  const open = useBackupUiStore((state) => state.open);
  const setOpen = useBackupUiStore((state) => state.setOpen);
  const rows = useBackupUiStore((state) => state.rows);
  const restoring = useBackupUiStore((state) => state.restoring);
  const backupVersion = useDashboardStore((state) => state.backupVersion);
  const footprint = useFootprint(open);
  const storage = useStorage(footprint, open);
  const unused = useUnused(open);
  const status = storage.status;
  const [busy, setBusy] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, Check>>({});

  useEffect(() => {
    if (!open) return;
    void reload();
  }, [open, backupVersion]);

  function onOpenChange(next: boolean) {
    if (!next) setChecks({});
    setOpen(next);
  }

  async function act(key: string, task: () => Promise<void>) {
    setBusy(key);
    try {
      await task();
    } catch (error) {
      pushEvent(String(error), "error");
    } finally {
      setBusy(null);
    }
  }

  const amount = (kind: "content" | "previews" | "autosaves" | "trash") =>
    storage.loaded ? formatBytes(storage.bytes[kind]) : "…";

  function saveNow() {
    void act("now", async () => {
      await useLibraryStore.getState().backUpNow();
      await reload();
    });
  }

  function saveCopy() {
    void act("copy", async () => {
      const path = await useLibraryStore.getState().exportLibrary();
      if (path) changed();
    });
  }

  function verify(row: BackupRow) {
    void act(row.name, async () => {
      try {
        await verifyBackup(row.name);
        setChecks((current) => ({
          ...current,
          [row.name]: { ok: true, text: "Verified" },
        }));
      } catch (error) {
        setChecks((current) => ({
          ...current,
          [row.name]: { ok: false, text: String(error) },
        }));
      }
    });
  }

  function togglePin(row: BackupRow) {
    void act(row.name, async () => {
      await pinBackup(row.name, !row.pinned);
      await reload();
    });
  }

  function reveal(row?: BackupRow) {
    revealBackup(row?.name).catch((error) => pushEvent(String(error), "error"));
  }

  function remove(row: BackupRow) {
    const when = new Date(row.createdAt * 1000).toLocaleString();
    useConfirmStore.getState().ask({
      title: "Delete this auto-save?",
      description: `${when} · ${size(row.bytes)}`,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () =>
        void act(row.name, async () => {
          await deleteBackup(row.name);
          await reload();
          changed();
        }),
    });
  }

  const deletable = (rows ?? []).filter((row) => row.readable && !row.pinned);

  function removeAll() {
    if (deletable.length === 0) return;
    useConfirmStore.getState().ask({
      title: "Delete all auto-saves?",
      description: `${plural(deletable.length, "auto-save")}. Starred ones are kept.`,
      confirmLabel: "Delete all",
      destructive: true,
      onConfirm: () =>
        void act("all", async () => {
          for (const row of deletable) await deleteBackup(row.name);
          await reload();
          changed();
        }),
    });
  }

  function clearUnused() {
    if (!unused || unused.files === 0) return;
    const before = unused.bytes;
    useConfirmStore.getState().ask({
      title: "Delete unused content?",
      description: `${plural(unused.files, "item")}, ${formatBytes(unused.bytes)}. This includes content you have not placed yet.`,
      confirmLabel: "Delete",
      destructive: true,
      onConfirm: () =>
        void act("unused", async () => {
          await clearUnusedContent();
          const after = await unusedContent();
          changed();
          const freed = Math.max(0, before - after.bytes);
          pushEvent(
            freed > 0
              ? `Deleted ${formatBytes(freed)} of unused content`
              : "Nothing was deleted",
          );
        }),
    });
  }

  function clearCache() {
    useConfirmStore.getState().ask({
      title: "Clear cache?",
      description: "ProFlo reloads to rebuild it.",
      confirmLabel: "Clear cache",
      onConfirm: () =>
        void act("cache", async () => {
          const freed = await clearPreviews();
          noteAfterReload(`Cache cleared · ${formatBytes(freed)}`);
          window.location.reload();
        }),
    });
  }

  function emptyTrash() {
    if (storage.trash.items === 0) return;
    useConfirmStore.getState().ask({
      title: "Empty the Trash?",
      description: `${plural(storage.trash.items, "item")} and everything inside them.`,
      confirmLabel: "Empty Trash",
      destructive: true,
      onConfirm: () =>
        void act("trash", async () => {
          await useLibraryStore.getState().emptyTrash();
          changed();
        }),
    });
  }

  function deleteContent() {
    useConfirmStore.getState().ask({
      title: "Delete all content?",
      description:
        "Removes all content and the images that use it. Your original files are not touched. An auto-save is made first.",
      confirmLabel: "Delete all content",
      destructive: true,
      requireText: "DELETE",
      onConfirm: () =>
        void act("content", async () => {
          freezeWrites();
          try {
            await deleteAllContent();
            window.location.reload();
          } catch (error) {
            unfreezeWrites();
            throw error;
          }
        }),
    });
  }

  const working = busy !== null || restoring !== null;
  const restoringFile =
    restoring !== null && !(rows ?? []).some((row) => row.path === restoring);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Storage</DialogTitle>
        </DialogHeader>

        <StorageSummary storage={storage} />

        <Section
          icon={
            <span
              aria-hidden
              className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md"
            >
              <Archive className="size-4" />
            </span>
          }
          title="Backups"
          hint="Your whole library in one file you keep anywhere."
          action={
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={working}
                onClick={saveCopy}
              >
                {busy === "copy" ? "Backing up…" : "Backup"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={working}
                onClick={() => void askRestore()}
              >
                {restoringFile ? "Restoring…" : "Restore"}
              </Button>
            </div>
          }
        />

        <Section
          icon={<StorageSwatch kind="autosaves" />}
          title={STORAGE_LABEL.autosaves}
          hint="Snapshots ProFlo makes on its own, with the images they need."
          amount={amount("autosaves")}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={working || !status?.available}
              onClick={saveNow}
            >
              {busy === "now" ? "Saving…" : "Save now"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!status?.available}
              onClick={() => reveal()}
            >
              <FolderOpen />
              Show folder
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="ml-auto"
              disabled={working || deletable.length === 0}
              onClick={removeAll}
            >
              {busy === "all" ? "Deleting…" : "Delete all"}
            </Button>
          </div>

          <BackupLimits />

          {status && status.poolBytes > 0 && (
            <>
              <Line label="Snapshots" value={formatBytes(status.used)} />
              <Line label="Images" value={formatBytes(status.poolBytes)} />
            </>
          )}
          {status?.sameDrive && (
            <p className="text-muted-foreground text-xs">
              Auto-saves are on the same drive as your library.
            </p>
          )}
          {status && !status.available && (
            <p className="text-destructive text-xs" role="alert">
              Backup folder unavailable: {status.folder}
            </p>
          )}

          {rows === null ? (
            <p className="text-muted-foreground text-sm">Reading…</p>
          ) : rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">No auto-saves.</p>
          ) : (
            <ul className="max-h-64 space-y-1 overflow-auto">
              {rows.map((row) => {
                const when = new Date(row.createdAt * 1000).toLocaleString();
                const check = checks[row.name];
                const mine = busy === row.name;
                return (
                  <li
                    data-backup-row
                    key={row.name}
                    className="rounded-md border px-2 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={row.pinned ? "Unstar" : "Star"}
                        title={row.pinned ? "Unstar" : "Star"}
                        disabled={working || !row.readable}
                        onClick={() => togglePin(row)}
                      >
                        <Star
                          className={
                            row.pinned
                              ? "text-cta fill-current"
                              : "text-muted-foreground"
                          }
                        />
                      </Button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="truncate">{when}</span>
                          <span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 py-0.5 text-[10px]">
                            {KIND_LABEL[row.kind]}
                          </span>
                        </div>
                        <div
                          className={`truncate text-xs ${
                            row.readable
                              ? "text-muted-foreground"
                              : "text-destructive"
                          }`}
                        >
                          {size(row.bytes)} · {contents(row)}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={working || !row.readable}
                        onClick={() => void askRestore(row.path)}
                      >
                        {restoring === row.path ? "Restoring…" : "Restore"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={working}
                        onClick={() => verify(row)}
                      >
                        {mine ? "Working…" : "Verify"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Show in folder"
                        title="Show in folder"
                        onClick={() => reveal(row)}
                      >
                        <FolderOpen />
                      </Button>
                      {row.readable && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Delete"
                          title="Delete"
                          className={DESTRUCTIVE}
                          disabled={working}
                          onClick={() => remove(row)}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                    {check && (
                      <p
                        className={`pt-1 text-xs ${
                          check.ok
                            ? "text-muted-foreground"
                            : "text-destructive"
                        }`}
                        role={check.ok ? "status" : "alert"}
                      >
                        {check.text}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section
          icon={<StorageSwatch kind="content" />}
          title={STORAGE_LABEL.content}
          hint="Clones kept inside ProFlo. Live files stay where they are."
          amount={amount("content")}
        >
          <Line label="Unused" value={unused ? formatBytes(unused.bytes) : "…"}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={working || !unused || unused.files === 0}
              onClick={clearUnused}
            >
              {busy === "unused" ? "Working…" : "Delete"}
            </Button>
          </Line>
          <Line label="All content">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={working}
              onClick={deleteContent}
            >
              {busy === "content" ? "Deleting…" : "Delete all"}
            </Button>
          </Line>
        </Section>

        <Section
          icon={<StorageSwatch kind="trash" />}
          title={STORAGE_LABEL.trash}
          hint="Deleted items waiting to be removed for good."
          amount={`${plural(storage.trash.items, "item")} · ${amount("trash")}`}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={working || storage.trash.items === 0}
              onClick={emptyTrash}
            >
              {busy === "trash" ? "Working…" : "Empty"}
            </Button>
          }
        />

        <Section
          icon={<StorageSwatch kind="previews" />}
          title={STORAGE_LABEL.previews}
          hint="Generated previews that keep ProFlo fast. Rebuilt as needed."
          amount={amount("previews")}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={working || !footprint}
              onClick={clearCache}
            >
              {busy === "cache" ? "Clearing…" : "Clear"}
            </Button>
          }
        />

        <section className="border-destructive/40 flex flex-col gap-3 rounded-md border p-3">
          <h3 className="text-destructive text-sm font-medium">Danger zone</h3>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm">Delete all data</div>
              <p className="text-muted-foreground text-xs">
                Projects, items, tags, content and preferences. Auto-saves are
                kept, and one is made first.
              </p>
            </div>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={working}
              onClick={askReset}
            >
              Delete all data
            </Button>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}
