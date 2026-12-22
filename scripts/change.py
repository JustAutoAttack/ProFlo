from pathlib import Path

TAB = "src/modules/workspaces/panels/PanelTab.tsx"
DOCK = "src/modules/workspaces/dock/useAppDock.ts"
ZOOM = "src/engine/camera/zoomLimits.ts"
NAV = "src/engine/viewport/navigation/useZoomNavigation.ts"

EDITS = [
    (
        TAB,
        'import { useState } from "react";',
        'import { useEffect, useState } from "react";',
    ),
    (
        TAB,
        """  // Only the first canvas is permanent: more can be opened and closed
  const closable = !(def?.fixed && props.api.id === baseId(props.api.id));
""",
        """  // Any canvas can be closed, as long as another one stays open
  const { containerApi } = props;
  const countCanvases = () =>
    containerApi.panels.filter((panel) => baseId(panel.id) === "canvas").length;
  const [canvases, setCanvases] = useState(countCanvases);
  useEffect(() => {
    const update = () => setCanvases(countCanvases());
    const added = containerApi.onDidAddPanel(update);
    const removed = containerApi.onDidRemovePanel(update);
    update();
    return () => {
      added.dispose();
      removed.dispose();
    };
  }, [containerApi]);
  const closable = !def?.fixed || canvases > 1;
""",
    ),
    (
        DOCK,
        'import type { PanelId } from "../panels/panelDefs";',
        'import { baseId, type PanelId } from "../panels/panelDefs";',
    ),
    (
        DOCK,
        '    if (!dock.getPanel("canvas")) {\n',
        '    if (!dock.panels.some((panel) => baseId(panel.id) === "canvas")) {\n',
    ),
    (
        ZOOM,
        "export const MAX_REL_ZOOM = 32; // hard stop inside a space: 3200% of its home view",
        "export const MAX_REL_ZOOM = 4096; // hard stop, as a multiple of the home view",
    ),
    (
        NAV,
        "      // Hard stop at 3200% of the space's home view, except",
        "      // Hard stop at MAX_REL_ZOOM times the home view, except",
    ),
    (
        NAV,
        "        overSpace ? MAX_ZOOM : baseZoom * MAX_REL_ZOOM,\n",
        "        overSpace\n          ? Math.max(MAX_ZOOM, baseZoom * MAX_REL_ZOOM)\n          : baseZoom * MAX_REL_ZOOM,\n",
    ),
]

root = Path.cwd()
files, crlf = {}, {}

# Check every edit first, so nothing is written unless all of them apply
for name, old, new in EDITS:
    if name not in files:
        raw = (root / name).read_bytes().decode("utf-8")
        crlf[name] = "\r\n" in raw
        files[name] = raw.replace("\r\n", "\n")
    if files[name].count(old) != 1:
        raise SystemExit(f"No single match in {name}:\n{old}\nNothing was changed.")
    files[name] = files[name].replace(old, new)

for name, text in files.items():
    if crlf[name]:
        text = text.replace("\n", "\r\n")
    (root / name).write_bytes(text.encode("utf-8"))
    print(f"updated {name}")
