import { parseId } from "@/domain/library/library";
import type { Id } from "@/domain/library/library";
import type { ReactNode } from "react";
import {
  Brush,
  Eraser,
  Target,
  Folder,
  LogOut,
  Box,
  LayoutDashboard,
  LayoutTemplate,
  Maximize2,
  RotateCcw,
  RotateCw,
  ScrollText,
  Settings,
  Trash2,
  Type,
  ZoomIn,
} from "lucide-react";
import type { BrushPreset } from "@/stores/canvas/brush";
import {
  OPEN_TARGETS,
  type CreateKind,
  type OpenTarget,
  type SlotAction,
} from "@/stores/ui/quickSlots";

export type Shown = {
  icon: ReactNode;
  kind: string;
  name: string;
  missing: boolean;
};

export type DescribeContext = {
  presets: BrushPreset[];
  layouts: Record<string, unknown>;
  objects: Record<Id, { title: string } | undefined>;
};

export function encodeAction(action: SlotAction | null): string {
  if (!action) return "";
  switch (action.type) {
    case "exit":
      return "exit:space";
    case "brush":
      return `brush:${action.name}`;
    case "layout":
      return `layout:${action.name}`;
    case "eraser":
      return `eraser:${action.size}`;
    case "project":
      return `project:${action.id}`;
    case "open":
      return `open:${action.target}`;
    case "create":
      return `create:${action.kind}`;
    case "rotate":
      return `rotate:${action.degrees}`;
    case "scale":
      return `scale:${action.factor}`;
    case "zoom":
      return `zoom:${action.percent}`;
  }
}

export function rotateLabel(degrees: number): string {
  return `${Math.abs(degrees)}° ${degrees > 0 ? "clockwise" : "counter-clockwise"}`;
}

export function scaleLabel(factor: number): string {
  return `${Math.round(factor * 100)}%`;
}

const OPEN_ICONS: Record<OpenTarget, typeof Settings> = {
  settings: Settings,
  dashboard: LayoutDashboard,
  focus: Target,
  trash: Trash2,
  changelog: ScrollText,
};

const CREATE_ICONS: Record<CreateKind, typeof Type> = {
  text: Type,
  space: Box,
};

/** What a slot looks like: an icon, what kind of action it is, and its name. Null when empty. */
export function describeSlot(
  action: SlotAction | null,
  ctx: DescribeContext,
  iconClass = "size-4",
): Shown | null {
  if (!action) return null;
  const cls = `${iconClass} shrink-0`;
  switch (action.type) {
    case "exit":
      return {
        icon: <LogOut className={cls} />,
        kind: "Go",
        name: "Exit current space",
        missing: false,
      };
    case "brush": {
      const preset = ctx.presets.find((p) => p.name === action.name);
      return {
        icon: preset ? (
          <span
            aria-hidden
            className={`${cls} rounded-full border`}
            style={{ backgroundColor: preset.color }}
          />
        ) : (
          <Brush className={cls} />
        ),
        kind: "Brush",
        name: action.name,
        missing: !preset,
      };
    }
    case "eraser":
      return {
        icon: <Eraser className={cls} />,
        kind: "Eraser",
        name: `${action.size}px`,
        missing: false,
      };
    case "layout":
      return {
        icon: <LayoutTemplate className={cls} />,
        kind: "Layout",
        name: action.name,
        missing: !(action.name in ctx.layouts),
      };
    case "project": {
      const project = ctx.objects[action.id];
      return {
        icon: <Folder className={cls} />,
        kind: "Project",
        name: project ? project.title : "Unknown project",
        missing: !project,
      };
    }
    case "open": {
      const Icon = OPEN_ICONS[action.target];
      const label =
        OPEN_TARGETS.find((t) => t.id === action.target)?.label ??
        action.target;
      return {
        icon: <Icon className={cls} />,
        kind: "Open",
        name: label,
        missing: false,
      };
    }
    case "create": {
      const Icon = CREATE_ICONS[action.kind];
      return {
        icon: <Icon className={cls} />,
        kind: "New",
        name: action.kind === "text" ? "Text" : "Space",
        missing: false,
      };
    }
    case "rotate": {
      const Icon = action.degrees > 0 ? RotateCw : RotateCcw;
      return {
        icon: <Icon className={cls} />,
        kind: "Rotate",
        name: rotateLabel(action.degrees),
        missing: false,
      };
    }
    case "scale":
      return {
        icon: <Maximize2 className={cls} />,
        kind: "Scale",
        name: scaleLabel(action.factor),
        missing: false,
      };
    case "zoom":
      return {
        icon: <ZoomIn className={cls} />,
        kind: "Zoom",
        name: `${action.percent}%`,
        missing: false,
      };
  }
}

export function decodeAction(value: string): SlotAction | null {
  const at = value.indexOf(":");
  if (at < 0) return null;
  const kind = value.slice(0, at);
  const rest = value.slice(at + 1);
  if (kind === "exit") return { type: "exit" };
  if (kind === "brush") return { type: "brush", name: rest };
  if (kind === "layout") return { type: "layout", name: rest };
  if (kind === "eraser") return { type: "eraser", size: Number(rest) };
  if (kind === "project") {
    // Slots saved before 1.2.0 hold an integer
    const id = parseId(/^\d+$/.test(rest) ? Number(rest) : rest);
    return id === null ? null : { type: "project", id };
  }
  if (kind === "open" && OPEN_TARGETS.some((t) => t.id === rest))
    return { type: "open", target: rest as OpenTarget };
  if (kind === "create" && (rest === "text" || rest === "space"))
    return { type: "create", kind: rest };
  if (kind === "rotate") return { type: "rotate", degrees: Number(rest) };
  if (kind === "scale") return { type: "scale", factor: Number(rest) };
  if (kind === "zoom") return { type: "zoom", percent: Number(rest) };
  return null;
}
