import { create } from "zustand";
import {
  EMPTY_TREE,
  parseTree,
  type FolderTree,
} from "@/domain/content/folders";
import { loadKv, saveKv } from "@/ipc/kv";
import { pushEvent } from "@/stores/ui/feed";

const KEY = "ui.content.folders";

type ContentFolderStore = {
  tree: FolderTree;
  ready: boolean;
  /** Reads the saved folders. Pass true to read them again, such as after a restore. */
  load: (again?: boolean) => Promise<void>;
  /** Changes and saves. Does nothing until loaded, so saved folders are never overwritten. */
  change: (edit: (tree: FolderTree) => FolderTree) => void;
};

/** Shared by every Content panel, so two of them always agree. */
export const useContentFolderStore = create<ContentFolderStore>()(
  (set, get) => ({
    tree: EMPTY_TREE,
    ready: false,
    load: async (again = false) => {
      if (get().ready && !again) return;
      try {
        set({ tree: parseTree(await loadKv(KEY)), ready: true });
      } catch (error) {
        pushEvent(String(error), "error");
      }
    },
    change: (edit) => {
      if (!get().ready) return;
      const tree = edit(get().tree);
      set({ tree });
      void saveKv(KEY, JSON.stringify(tree)).catch((error) =>
        pushEvent(String(error), "error"),
      );
    },
  }),
);
