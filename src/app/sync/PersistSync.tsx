import { bootLibrary } from "@/stores/library/boot";
import { useEffect } from "react";
import { useBrushStore } from "@/stores/canvas/brush";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { useToolStore } from "@/stores/canvas/tool";
import { useTreeStore } from "@/modules/navigation/tree/tree";

/** Loads the interface state kept in the database, once at startup. Renders nothing. */
export default function PersistSync() {
  useEffect(() => {
    void useBrushStore.getState().load();
    void useTreeStore.getState().load();
    void useToolStore.getState().load();
    void useDashboardStore.getState().load();
    bootLibrary();
  }, []);
  return null;
}
