import { SELECT_DEFAULT } from "@/engine/scene/overlays/constants";
import {
  // VIOLATION: engine imports features. Move the focus store to stores/focus.ts.
  selectionCss,
  useFocusStore,
} from "@/stores/ui/focus";
import { usePlainColorsStore } from "@/stores/settings/plainColors";

/** The color of selection outlines and handles, and the flat override if there is one. */
export function useSelectionColor() {
  const selectionChoice = useFocusStore((state) => state.selectionColor);
  const focusNeutral = useFocusStore(
    (state) => state.on && state.disableAccent,
  );
  const plainOn = usePlainColorsStore((state) => state.on);
  const plainChoice = useFocusStore((state) => state.plainSelectionColor);
  const flat = focusNeutral
    ? selectionCss(selectionChoice)
    : plainOn
      ? selectionCss(plainChoice)
      : null;
  return { flat, selectColor: flat ?? SELECT_DEFAULT };
}
