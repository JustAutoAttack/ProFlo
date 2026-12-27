import {
  ArrowUpRight,
  Circle,
  Minus,
  Pencil,
  Square,
  Eraser,
  Hand,
  MessageCircle,
  MousePointer2,
  Tag,
  Type,
} from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useEraserStore } from "@/stores/canvas/eraser";
import { usePanHeldStore } from "@/stores/canvas/panHeld";
import { useSettingsStore } from "@/stores/settings/settings";
import { type Tool } from "@/stores/canvas/tool";
import {
  setCanvasTool,
  useCanvasTool,
  useCanvasStore,
} from "@/stores/canvas/canvas";
import ArrangePanel from "../../organization/auto-layout/ArrangePanel";
import StepPanel from "../steps/StepPanel";
import { formatCombo } from "@/domain/shortcuts/registry";
import { useShortcutStore } from "@/stores/ui/shortcuts";
import BrushOptions from "./BrushOptions";
import EraserOptions from "./EraserOptions";

const TOOLS: { id: Tool; label: string; key: string; icon: React.ReactNode }[] =
  [
    {
      id: "select",
      label: "Select",
      key: "V",
      icon: <MousePointer2 className="size-4" />,
    },
    {
      id: "pan",
      label: "Pan",
      key: "M",
      icon: <Hand className="size-4" />,
    },
    {
      id: "brush",
      label: "Drawing",
      key: "D",
      icon: <Pencil className="size-4" />,
    },
    { id: "text", label: "Text", key: "T", icon: <Type className="size-4" /> },
    {
      id: "rectangle",
      label: "Rectangle",
      key: "R",
      icon: <Square className="size-4" />,
    },
    {
      id: "ellipse",
      label: "Ellipse",
      key: "O",
      icon: <Circle className="size-4" />,
    },
    {
      id: "line",
      label: "Line",
      key: "L",
      icon: <Minus className="size-4" />,
    },
    {
      id: "arrow",
      label: "Arrow",
      key: "Shift+L",
      icon: <ArrowUpRight className="size-4" />,
    },
    {
      id: "comment",
      label: "Comment",
      key: "C",
      icon: <MessageCircle className="size-4" />,
    },
    {
      id: "eraser",
      label: "Eraser",
      key: "E",
      icon: <Eraser className="size-4" />,
    },
  ];

/** The tool palette at the left of the canvas. */
export default function Toolbar({ canvasId }: { canvasId: string }) {
  const tool = useCanvasTool(canvasId);
  const panHeld = usePanHeldStore((state) => state.canvasId === canvasId);
  // The palette shows the tool in use; the chosen tool's options stay put
  const inUse = panHeld ? "pan" : tool;
  useEffect(() => {
    void useEraserStore.getState().load();
  }, []);
  // Choosing a tool here is for this canvas, and makes it the active one
  const setTool = (next: Tool) => {
    setCanvasTool(canvasId, next);
    useCanvasStore.getState().setActive(canvasId);
  };
  const bindings = useShortcutStore((state) => state.bindings);
  const showNames = useSettingsStore((state) => state.settings.showNames);
  return (
    <>
      <StepPanel />
      <div
        data-tool
        // The box itself lets the pointer through to the canvas; only the panels catch it
        className="pointer-events-none absolute top-14 left-3 z-10 flex items-start gap-2"
        onPointerDown={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col items-start gap-2 *:pointer-events-auto">
          <div className="bg-popover flex flex-col gap-0.5 rounded-lg border p-0.5 shadow-sm">
            {TOOLS.map((entry) => (
              <Button
                key={entry.id}
                type="button"
                variant={inUse === entry.id ? "secondary" : "ghost"}
                size="icon-sm"
                aria-pressed={inUse === entry.id}
                aria-label={entry.label}
                title={(() => {
                  const combo =
                    bindings[`tool.${entry.id}` as keyof typeof bindings];
                  return combo
                    ? `${entry.label} (${formatCombo(combo)})`
                    : entry.label;
                })()}
                onClick={() => setTool(entry.id)}
              >
                {entry.icon}
              </Button>
            ))}
          </div>
          <ArrangePanel />
        </div>
        {tool === "brush" && <BrushOptions />}
        {tool === "eraser" && <EraserOptions />}
      </div>
      <div
        data-tool
        data-names-toggle
        className="bg-popover absolute bottom-3 left-3 z-10 rounded-lg border p-0.5 shadow-sm"
        onPointerDown={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onContextMenu={(event) => event.stopPropagation()}
      >
        <Button
          type="button"
          variant={showNames ? "secondary" : "ghost"}
          size="sm"
          aria-pressed={showNames}
          title="Show or hide object names"
          onClick={() =>
            useSettingsStore.getState().update({ showNames: !showNames })
          }
        >
          <Tag className="size-4" />
          {showNames ? "Names on" : "Names off"}
        </Button>
      </div>
    </>
  );
}
