import type { DockviewApi, DockviewGroupPanel } from "dockview-react";
import { emit, listen } from "@/ipc";
import { loadKv, saveKv } from "@/ipc/kv";
import {
  closeWindow,
  cursorOutsideWindow,
  moveWindow,
  newWindow,
  pointerOnScreen,
} from "@/ipc/window";
import { IS_MAIN, WINDOW_LABEL } from "@/ipc/windowLabel";
import type { Id } from "@/domain/library/library";
import { useCanvasStore } from "@/stores/canvas/canvas";
import { useDashboardStore } from "@/stores/workspace/dashboard";
import { PANELS, baseId, type PanelId } from "../panels/panelDefs";

/** Marks a drag as ProFlo panels, so another window can tell. */
const MIME = "application/x-proflo-panels";
const TAKEN = "panels-taken";
const TEAR_OFF = "ui.tearoff";

type Carried = {
  id: string;
  kind: PanelId;
  /** Only set if the person renamed it. */
  title?: string;
  path?: Id[];
};
type Payload = { from: string; panels: Carried[] };
export type TearOff = {
  panels: Carried[];
  project: Id | null;
  x: number;
  y: number;
};

function carried(api: DockviewApi, id: string): Carried {
  const kind = baseId(id);
  const title = api.getPanel(id)?.api.title;
  const plain = new RegExp(`^${PANELS[kind].title}( \\d+)?$`);
  return {
    id,
    kind,
    title: title && !plain.test(title) ? title : undefined,
    path: useCanvasStore.getState().paths[id],
  };
}

/** Adds a panel that came from another window, under an id that is free here. */
function receive(
  api: DockviewApi,
  panel: Carried,
  group?: DockviewGroupPanel,
  position = "center",
  index?: number,
): DockviewGroupPanel | undefined {
  const def = PANELS[panel.kind];
  if (!def) return group;
  let n = 1;
  const idFor = () => (n === 1 ? panel.kind : `${panel.kind}-${n}`);
  while (api.getPanel(idFor())) n++;
  const id = idFor();
  if (panel.path) useCanvasStore.getState().openAt(id, panel.path);
  const side =
    position === "top" ? "above" : position === "bottom" ? "below" : position;
  const direction = side as "above" | "below" | "left" | "right";
  api.addPanel({
    id,
    component: panel.kind,
    title: panel.title ?? (n === 1 ? def.title : `${def.title} ${n}`),
    renderer: panel.kind === "canvas" ? "always" : undefined,
    position: group
      ? side === "center"
        ? { referenceGroup: group, direction: "within", index }
        : { referenceGroup: group, direction }
      : side === "center"
        ? undefined
        : { direction },
  });
  return api.getPanel(id)?.group;
}

/** The layout a window torn out of another one starts with, if it is one. */
export async function takeTearOff(): Promise<TearOff | null> {
  if (IS_MAIN) return null;
  try {
    const text = await loadKv(TEAR_OFF);
    if (!text) return null;
    await saveKv(TEAR_OFF, "");
    return JSON.parse(text) as TearOff;
  } catch (error) {
    console.error("Could not read the torn-off panels", error);
    return null;
  }
}

export function openTearOff(api: DockviewApi, seed: TearOff) {
  if (seed.project !== null) useDashboardStore.getState().enter(seed.project);
  let group: DockviewGroupPanel | undefined;
  for (const panel of seed.panels) group = receive(api, panel, group);
  void moveWindow(seed.x, seed.y).catch(console.error);
}

/**
 * Dragging tabs or whole docks between windows: drop them on another window's dock as
 * you would on this one, or let go outside every window to give them a window of their own.
 */
export function connectWindows(api: DockviewApi): () => void {
  let taken = false;

  function begin(event: Event, ids: string[]) {
    if (!(event instanceof DragEvent) || !event.dataTransfer) return;
    const payload: Payload = {
      from: WINDOW_LABEL,
      panels: ids.map((id) => carried(api, id)),
    };
    event.dataTransfer.setData(MIME, JSON.stringify(payload));
    taken = false;
    event.target?.addEventListener(
      "dragend",
      (end) => {
        if ((end as DragEvent).dataTransfer?.dropEffect !== "none") return;
        void tearOff(payload);
      },
      { once: true },
    );
  }

  async function tearOff(payload: Payload) {
    if (!(await cursorOutsideWindow())) return;
    // Another window's answer may still be on its way
    await new Promise((resolve) => setTimeout(resolve, 150));
    // A torn-off window holding only these has nothing to leave behind
    if (taken || (!IS_MAIN && api.panels.length === payload.panels.length)) {
      return;
    }
    const at = await pointerOnScreen();
    const seed: TearOff = {
      panels: payload.panels,
      project: useDashboardStore.getState().project,
      x: at.x - 80,
      y: at.y - 20,
    };
    // Saved before the window opens, so it is there when the window looks
    await saveKv(TEAR_OFF, JSON.stringify(seed));
    await newWindow();
    remove(payload.panels.map((panel) => panel.id));
  }

  function remove(ids: string[]) {
    for (const id of ids) api.getPanel(id)?.api.close();
    if (!IS_MAIN && api.panels.length === 0) void closeWindow();
  }

  const subs = [
    api.onWillDragPanel((e) => begin(e.nativeEvent, [e.panel.id])),
    api.onWillDragGroup((e) =>
      begin(
        e.nativeEvent,
        e.group.panels.map((panel) => panel.id),
      ),
    ),
    api.onUnhandledDragOver((e) => {
      const event = e.nativeEvent;
      if (
        event instanceof DragEvent &&
        event.dataTransfer?.types.includes(MIME)
      ) {
        e.accept();
      }
    }),
    api.onDidDrop((e) => {
      const event = e.nativeEvent;
      if (!(event instanceof DragEvent)) return;
      const text = event.dataTransfer?.getData(MIME);
      if (!text) return;
      const payload = JSON.parse(text) as Payload;
      if (payload.from === WINDOW_LABEL) return;
      const index = e.panel
        ? e.group?.panels.findIndex((p) => p.id === e.panel?.id)
        : undefined;
      let group = e.group as DockviewGroupPanel | undefined;
      payload.panels.forEach((panel, i) => {
        group = receive(
          api,
          panel,
          group,
          i === 0 ? e.position : "center",
          i === 0 ? index : undefined,
        );
      });
      void emit(TAKEN, payload);
    }),
  ];

  const unlisten = listen<Payload>(TAKEN, ({ payload }) => {
    if (payload.from !== WINDOW_LABEL) return;
    taken = true;
    remove(payload.panels.map((panel) => panel.id));
  }).catch(() => null);

  return () => {
    subs.forEach((sub) => sub.dispose());
    void unlisten.then((stop) => stop?.());
  };
}
