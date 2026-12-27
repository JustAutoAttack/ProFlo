import type { Id } from "@/domain/library/library";
import { useRef, useState } from "react";
import { MessageCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  commentData,
  parseComment,
  type CommentMessage,
} from "@/domain/canvas/comments";
import {
  screenToWorld,
  worldToScreen,
  type Camera,
  type Point,
} from "@/engine/camera/camera";
import { turnPoint } from "@/engine/camera/turn";
import { applyDraggedRects } from "@/engine/scene/objects/draggedElements";
import { useCanvasStore } from "@/stores/canvas/canvas";
import { useCommentStore } from "@/stores/canvas/comments";
import { useSelectionStore } from "@/stores/canvas/selection";
import { selectableIds, useFilterResult } from "@/stores/library/filter";
import { useLibraryStore } from "@/stores/library/library";
import { localPoint } from "../localPoint";

interface Props {
  canvasId: string;
  spaceId: Id;
  camera: Camera;
  turn: Parameters<typeof turnPoint>[0];
  size: Parameters<typeof turnPoint>[1];
}

/** Comment pins and their threads. They stay the same size on screen at any zoom. */
export function CommentsLayer({
  canvasId,
  spaceId,
  camera,
  turn,
  size,
}: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const moving = useCommentStore((state) => state.moving);
  const objects = useLibraryStore((state) => state.library.objects);
  const placements = useLibraryStore((state) => state.library.placements);
  const open = useCommentStore((state) => state.open);
  const draft = useCommentStore((state) => state.draft);
  const flagged = useFilterResult()?.flagged;
  const selected = useSelectionStore((state) => state.selected);
  // Clicking a pin selects it. Ctrl, Cmd or Shift adds it to or takes it from the selection
  const pick = (id: string, additive: boolean) => {
    useCanvasStore.getState().setActive(canvasId);
    // A pin the filter rules out can be opened, but not selected
    if (selectableIds([id]).length === 0) return;
    const store = useSelectionStore.getState();
    store.setSpace(spaceId);
    const current = useSelectionStore.getState().selected;
    if (!additive) store.setSelected([id]);
    else if (current.includes(id))
      store.setSelected(current.filter((other) => other !== id));
    else store.setSelected([...current, id]);
  };
  const { show, close } = useCommentStore.getState();

  const place = (world: Point) =>
    turnPoint(turn, size, worldToScreen(camera, world));
  const toWorld = (event: React.PointerEvent) =>
    screenToWorld(
      camera,
      localPoint(canvasId, layer.current!.getBoundingClientRect(), event),
    );
  const keep = (event: React.SyntheticEvent) => event.stopPropagation();

  // What a drag of this pin moves: the whole selection if the pin is part of it
  const dragged = (id: Id) =>
    (selected.includes(String(id)) ? selected : [id])
      .map((other) => placements[other])
      .filter((other) => other?.space === spaceId);

  const shifted = (from: Point, to: Point, id: Id) => {
    const start = screenToWorld(
      camera,
      localPoint(canvasId, layer.current!.getBoundingClientRect(), {
        clientX: from.x,
        clientY: from.y,
      }),
    );
    return dragged(id).map((other) => ({
      placement: other.id,
      rect: {
        ...other.rect,
        x: other.rect.x + to.x - start.x,
        y: other.rect.y + to.y - start.y,
      },
    }));
  };

  // Pins move through React; other objects are moved on screen directly, as on the canvas
  const preview = (changes: ReturnType<typeof shifted>) => {
    useCommentStore
      .getState()
      .setMoving(Object.fromEntries(changes.map((c) => [c.placement, c.rect])));
    // Pins are left out, so they don't stretch the objects' selection box
    const items = changes.filter(
      (c) => objects[placements[c.placement].object]?.kind !== "comment",
    );
    applyDraggedRects(
      Object.fromEntries(items.map((c) => [c.placement, c.rect])),
      Object.fromEntries(
        items.map((c) => [c.placement, placements[c.placement].rotation ?? 0]),
      ),
    );
  };

  return (
    <div
      ref={layer}
      data-overlay
      className="pointer-events-none absolute inset-0 overflow-hidden"
      onPointerDown={keep}
      onDoubleClick={keep}
      onContextMenu={keep}
      onWheel={keep}
      onKeyDown={(event) => {
        // Typing stays here. Other keys, such as Delete on a selected pin, carry on
        if (event.target instanceof HTMLTextAreaElement)
          event.stopPropagation();
        if (event.key === "Escape") close();
      }}
    >
      {Object.values(placements).map((placement) => {
        const object = objects[placement.object];
        const carried = moving?.[placement.id];
        if (object?.kind !== "comment") return null;
        if (placement.space !== spaceId && !carried) return null;
        const messages = parseComment(object.data);
        const at = place(carried ?? placement.rect);
        return (
          <div
            key={placement.id}
            className="absolute"
            style={{ left: at.x, top: at.y }}
          >
            <button
              type="button"
              aria-label={`Comment: ${object.title}`}
              title={object.title}
              className={`bg-primary text-primary-foreground pointer-events-auto absolute bottom-0 left-0 flex h-8 min-w-8 items-center justify-center gap-1 rounded-full rounded-bl-none px-2 text-xs shadow-md ${
                selected.includes(String(placement.id))
                  ? "ring-ring ring-offset-background ring-2 ring-offset-2"
                  : ""
              } ${flagged?.has(placement.id) ? "opacity-25" : ""}`}
              onPointerDown={(event) => {
                event.stopPropagation();
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                press.current = {
                  x: event.clientX,
                  y: event.clientY,
                  moved: false,
                };
              }}
              onPointerMove={(event) => {
                const from = press.current;
                if (!from || event.buttons === 0) return;
                from.moved ||=
                  Math.hypot(event.clientX - from.x, event.clientY - from.y) >
                  4;
                if (from.moved)
                  preview(shifted(from, toWorld(event), placement.id));
              }}
              onPointerUp={(event) => {
                const from = press.current;
                if (!from?.moved) return;
                void useLibraryStore
                  .getState()
                  .setRects(shifted(from, toWorld(event), placement.id))
                  .finally(() => useCommentStore.getState().setMoving(null));
              }}
              // A click, from the pointer or the keyboard, opens or shuts the thread
              onClick={(event) => {
                if (!press.current?.moved) {
                  const additive =
                    event.ctrlKey || event.metaKey || event.shiftKey;
                  pick(String(placement.id), additive);
                  if (additive || open === placement.id) close();
                  else show(placement.id);
                }
                press.current = null;
              }}
            >
              <MessageCircle className="size-3.5" />
              {messages.length > 1 && messages.length}
            </button>
            {open === placement.id && (
              <Thread
                messages={messages}
                onDelete={() => {
                  close();
                  void useLibraryStore.getState().deleteItem(placement.id);
                }}
                onPost={(text) =>
                  void useLibraryStore
                    .getState()
                    .setData(
                      object.id,
                      commentData([...messages, { text, at: Date.now() }]),
                    )
                }
              />
            )}
          </div>
        );
      })}

      {draft?.canvasId === canvasId && draft.space === spaceId && (
        <div
          // A new spot starts an empty box
          key={`${draft.at.x},${draft.at.y}`}
          className="absolute"
          style={{ left: place(draft.at).x, top: place(draft.at).y }}
        >
          <Thread
            messages={[]}
            onPost={async (text) => {
              close();
              const id = await useLibraryStore
                .getState()
                .createContent(
                  spaceId,
                  "comment",
                  text.split("\n")[0].slice(0, 40),
                  commentData([{ text, at: Date.now() }]),
                  { ...draft.at, width: 1, height: 1 },
                );
              if (id !== null) show(id);
            }}
          />
        </div>
      )}
    </div>
  );
}

function Thread({
  messages,
  onPost,
  onDelete,
}: {
  messages: CommentMessage[];
  onPost: (text: string) => void;
  onDelete?: () => void;
}) {
  const [text, setText] = useState("");
  const post = () => {
    if (!text.trim()) return;
    onPost(text.trim());
    setText("");
  };
  return (
    <div className="bg-background pointer-events-auto absolute top-2 left-0 z-20 w-64 rounded-lg border p-2 text-xs shadow-lg">
      {messages.length > 0 && (
        <ul className="mb-2 max-h-56 space-y-2 overflow-y-auto">
          {messages.map((message, i) => (
            <li key={i}>
              <p className="break-words whitespace-pre-wrap">{message.text}</p>
              <time className="text-muted-foreground">
                {new Date(message.at).toLocaleString()}
              </time>
            </li>
          ))}
        </ul>
      )}
      <textarea
        // Only a new comment takes the cursor, so Delete still works on a selected pin
        autoFocus={!onDelete}
        rows={2}
        value={text}
        aria-label={onDelete ? "Reply" : "Comment"}
        placeholder={onDelete ? "Reply…" : "Add a comment…"}
        className="bg-background focus:ring-ring w-full resize-none rounded border px-2 py-1 outline-none focus:ring-1"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            post();
          }
        }}
      />
      <div className="mt-1 flex items-center justify-between">
        {onDelete ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Delete comment"
            title="Delete comment"
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" />
          </Button>
        ) : (
          <span />
        )}
        <Button
          type="button"
          size="sm"
          className="h-7 text-xs"
          disabled={!text.trim()}
          onClick={post}
        >
          {onDelete ? "Reply" : "Comment"}
        </Button>
      </div>
    </div>
  );
}
