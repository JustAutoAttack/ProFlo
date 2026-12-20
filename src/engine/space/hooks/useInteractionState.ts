import { useRef, useState } from "react";
import type { Point } from "@/engine/camera/camera";
import type { DragState, Menu, Renaming } from "@/engine/interaction/items";
import type { Rect, SpaceItem } from "@/model/space";

/** Items being carried into another space (or linked copies following the pointer). */
export type Carry = { items: SpaceItem[]; from: string } | null;

/** All the pointer-driven state: drags, marquee, strokes, erasing, rotation, menus. */
export function useInteractionState() {
  const lastPointer = useRef<Point | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const marqueeRef = useRef<{ start: Point; base: string[] } | null>(null);
  const hoverRef = useRef<{ id: string | null; timer: number }>({
    id: null,
    timer: 0,
  });
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [carry, setCarry] = useState<Carry>(null);
  const spaceHeld = useRef(false);

  const brushRef = useRef<{ points: Point[] } | null>(null);
  const [live, setLive] = useState<Point[] | null>(null);
  const [editing, setEditing] = useState<{ id: string; fresh: boolean } | null>(
    null,
  );

  const [blur, setBlur] = useState(false);
  const [panMode, setPanMode] = useState(false);
  const [grabbing, setGrabbing] = useState(false);

  // Eraser: drawings the pointer has passed over, deleted together on release
  const eraseRef = useRef<Set<string> | null>(null);
  const lastEraseRef = useRef<Point | null>(null);
  const [erasing, setErasing] = useState<string[]>([]);

  const [renaming, setRenaming] = useState<Renaming | null>(null);
  const [drag, setDrag] = useState<Record<string, Rect> | null>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);

  // Alt-drag links instead of moving: the originals stay put and a ghost follows the pointer
  const linkRef = useRef(false);
  const [linking, setLinking] = useState(false);

  // Dragging the rotation knob: the live angle is drawn, and saved once on release
  const rotateRef = useRef<{
    id: string;
    center: Point;
    degrees: number;
  } | null>(null);
  const [rotPreview, setRotPreview] = useState<{
    id: string;
    degrees: number;
  } | null>(null);

  return {
    lastPointer,
    dragRef,
    marqueeRef,
    hoverRef,
    hoverId,
    setHoverId,
    carry,
    setCarry,
    spaceHeld,
    brushRef,
    live,
    setLive,
    editing,
    setEditing,
    blur,
    setBlur,
    panMode,
    setPanMode,
    grabbing,
    setGrabbing,
    eraseRef,
    lastEraseRef,
    erasing,
    setErasing,
    renaming,
    setRenaming,
    drag,
    setDrag,
    marquee,
    setMarquee,
    menu,
    setMenu,
    linkRef,
    linking,
    setLinking,
    rotateRef,
    rotPreview,
    setRotPreview,
  };
}
