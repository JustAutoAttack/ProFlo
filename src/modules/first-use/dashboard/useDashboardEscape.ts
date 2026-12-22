import { useEffect } from "react";
import { useDashboardStore } from "@/stores/workspace/dashboard";

/** Escape leaves the dashboard, unless a dialog on top should take it first. */
export function useDashboardEscape() {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (useDashboardStore.getState().naming) return;
      // A confirmation on top takes the Escape first
      if (document.querySelectorAll('[role="dialog"]').length > 1) return;
      useDashboardStore.getState().hide();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
