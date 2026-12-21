import { useEffect, useState } from "react";
import type { DockviewGroupPanel } from "dockview-react";

/** The ids of the tabs in a dock that are cut off by the header's width. */
export function useHiddenTabs(
  group: DockviewGroupPanel,
  button: { readonly current: HTMLButtonElement | null },
): string[] {
  const [hidden, setHidden] = useState<string[]>([]);

  useEffect(() => {
    const bar = button.current?.closest(".dv-tabs-and-actions-container");
    const list = bar?.querySelector<HTMLElement>(".dv-tabs-container");
    if (!bar || !list) return;

    function measure() {
      if (!list) return;
      const box = list.getBoundingClientRect();
      const tabs = Array.from(list.querySelectorAll<HTMLElement>(".dv-tab"));
      const ids: string[] = [];
      tabs.forEach((tab, index) => {
        const rect = tab.getBoundingClientRect();
        const panel = group.panels[index];
        if (panel && (rect.right > box.right + 1 || rect.left < box.left - 1)) {
          ids.push(panel.id);
        }
      });
      setHidden((prev) =>
        prev.length === ids.length && prev.every((id, i) => id === ids[i])
          ? prev
          : ids,
      );
    }

    // First measure on the next frame, once the tabs have been laid out
    const first = requestAnimationFrame(measure);
    const resize = new ResizeObserver(measure);
    resize.observe(list);
    resize.observe(bar);
    const mutate = new MutationObserver(measure);
    mutate.observe(list, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    list.addEventListener("scroll", measure);
    return () => {
      cancelAnimationFrame(first);
      resize.disconnect();
      mutate.disconnect();
      list.removeEventListener("scroll", measure);
    };
  }, [group, button]);

  return hidden;
}
