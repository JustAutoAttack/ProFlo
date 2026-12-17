import { useEffect } from "react";
import { useBrushStore } from "@/stores/brush";
import { useDashboardStore } from "@/stores/dashboard";
import { useToolStore } from "@/stores/tool";
import { useTreeStore } from "@/stores/tree";

/** Loads the interface state kept in the database, once at startup. Renders nothing. */
export default function PersistSync() {
  useEffect(() => {
    void useBrushStore.getState().load();
    void useTreeStore.getState().load();
    void useToolStore.getState().load();
    void useDashboardStore.getState().load();
  }, []);
  return null;
}
