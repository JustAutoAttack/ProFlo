import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BackupStatus } from "@/domain/backup/backupStatus";

const mocks = vi.hoisted(() => ({
  pushEvent: vi.fn(),
  dismiss: vi.fn(),
  status: vi.fn(),
  events: [] as { id: number; message: string }[],
}));

vi.mock("@/stores/ui/feed", () => ({
  pushEvent: mocks.pushEvent,
  useFeedStore: {
    getState: () => ({ events: mocks.events, dismiss: mocks.dismiss }),
  },
}));
vi.mock("@/ipc/backup", () => ({ getBackupStatus: mocks.status }));

import { useBackupUiStore } from "./backupUi";

const GB = 1024 ** 3;

function status(used: number): BackupStatus {
  return {
    folder: "/backups",
    available: true,
    used,
    limit: 3 * GB,
    target: 2 * GB,
    keep: 10,
    snapshots: 2,
    unreadable: 0,
    lastBackup: 0,
    poolBytes: 0,
    newestBytes: 0,
    sameDrive: false,
  };
}

const FULL = { needed: 4 * GB, limit: 3 * GB, message: "Backups are full." };

describe("backup ui store", () => {
  beforeEach(() => {
    useBackupUiStore.setState({ open: false, status: null, blocked: null });
    mocks.pushEvent.mockReset();
    mocks.dismiss.mockReset();
    mocks.status.mockReset();
    mocks.events.splice(0, mocks.events.length);
  });

  it("keeps the status it read", async () => {
    mocks.status.mockResolvedValue(status(GB));
    await useBackupUiStore.getState().refresh();
    expect(useBackupUiStore.getState().status).toEqual(status(GB));
  });

  it("keeps the old status when a read fails", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.status.mockResolvedValueOnce(status(GB));
    await useBackupUiStore.getState().refresh();
    mocks.status.mockRejectedValueOnce(new Error("no"));
    await useBackupUiStore.getState().refresh();
    expect(useBackupUiStore.getState().status).toEqual(status(GB));
    quiet.mockRestore();
  });

  it("lets the newest read win when two overlap", async () => {
    let resolveFirst!: (value: BackupStatus) => void;
    mocks.status.mockReturnValueOnce(
      new Promise<BackupStatus>((resolve) => {
        resolveFirst = resolve;
      }),
    );
    mocks.status.mockResolvedValueOnce(status(2 * GB));
    const slow = useBackupUiStore.getState().refresh();
    await useBackupUiStore.getState().refresh();
    resolveFirst(status(GB));
    await slow;
    expect(useBackupUiStore.getState().status).toEqual(status(2 * GB));
  });

  it("keeps a notice on screen when a backup cannot fit, with a way to the manager", () => {
    mocks.status.mockResolvedValue(status(3 * GB));
    useBackupUiStore.getState().block(FULL);
    expect(useBackupUiStore.getState().blocked).toEqual(FULL);
    expect(mocks.pushEvent).toHaveBeenCalledWith(
      FULL.message,
      "error",
      "backup",
      expect.objectContaining({ label: "Open restore points" }),
    );
    const action = mocks.pushEvent.mock.calls[0][3];
    expect(useBackupUiStore.getState().open).toBe(false);
    action.run();
    expect(useBackupUiStore.getState().open).toBe(true);
  });

  it("takes its own notice away once a backup succeeds, and only that one", () => {
    mocks.status.mockResolvedValue(status(3 * GB));
    mocks.events.push(
      { id: 7, message: FULL.message },
      { id: 8, message: "Something else" },
    );
    useBackupUiStore.getState().block(FULL);
    useBackupUiStore.getState().finished();
    expect(useBackupUiStore.getState().blocked).toBeNull();
    expect(mocks.dismiss).toHaveBeenCalledTimes(1);
    expect(mocks.dismiss).toHaveBeenCalledWith(7);
  });

  it("does nothing when a backup succeeds and nothing was blocked", () => {
    useBackupUiStore.getState().finished();
    expect(mocks.dismiss).not.toHaveBeenCalled();
  });
});
