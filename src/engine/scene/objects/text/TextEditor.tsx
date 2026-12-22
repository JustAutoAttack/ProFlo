import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TextItem } from "@/domain/canvas/space";
import { useLibraryStore } from "@/stores/library/library";
import type { Camera } from "@/engine/camera/camera";
import { fitFontSize } from "./fitText";
import { useDefaultColors } from "@/engine/scene/defaultColors";
import { useTextDraftStore } from "@/stores/canvas/textDraft";

type Props = {
  item: TextItem;
  camera: Camera;
  /** Just created: leaving it empty removes it again. */
  fresh: boolean;
  onClose: () => void;
};

/** An editable box drawn over a text item while its words are being typed. */
export function TextEditor({ item, camera, fresh, onClose }: Props) {
  const [value, setValue] = useState(item.text.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);
  const colors = useDefaultColors();
  const { text, home } = item;
  // While typing, the size follows the box as the words change
  const fontSize = text.autoFit
    ? fitFontSize({ ...text, text: value }, home.width, home.height)
    : text.size;

  // Lets every drawing of this text follow the typing
  useEffect(() => {
    useTextDraftStore.setState({
      draft: { object: item.objectId, placement: item.id, text: value },
    });
  }, [item.objectId, item.id, value]);
  useEffect(() => () => useTextDraftStore.setState({ draft: null }), []);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  }, []);

  function commit() {
    if (done.current) return;
    done.current = true;
    const store = useLibraryStore.getState();
    if (fresh && value.trim() === "") {
      void store.undo();
      onClose();
      return;
    }
    if (value !== text.text) {
      void store.setData(
        item.objectId,
        JSON.stringify({ ...text, text: value }),
      );
      // A fixed-size text grows its box to hold the words; a fitted one shrinks its words instead
      const element = ref.current;
      if (element && !text.autoFit) {
        const needed = element.scrollHeight / camera.zoom;
        if (Math.abs(needed - home.height) > 0.5) {
          void store.setRect(Number(item.id), {
            ...home,
            height: Math.max(needed, text.size * 1.5),
          });
        }
      }
    }
    onClose();
  }

  return (
    <textarea
      ref={ref}
      value={value}
      spellCheck={false}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (
          event.key === "Escape" ||
          (event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing)
        ) {
          event.preventDefault();
          commit();
        }
      }}
      className="absolute block resize-none overflow-hidden"
      style={{
        left: camera.x + home.x * camera.zoom,
        top: camera.y + home.y * camera.zoom,
        width: home.width * camera.zoom,
        height: home.height * camera.zoom,
        boxSizing: "border-box",
        padding: fontSize * 0.3 * camera.zoom,
        fontSize: fontSize * camera.zoom,
        lineHeight: 1.3,
        fontFamily: "inherit",
        color: colors.text(text.color),
        fontWeight: text.bold ? 700 : 400,
        fontStyle: text.italic ? "italic" : "normal",
        textAlign: text.align,
        backgroundColor: text.showFill ? colors.fill(text.fill) : "transparent",
        border: text.showStroke
          ? `${Math.max(fontSize * 0.06, 0.5) * camera.zoom}px solid ${colors.outline(text.stroke)}`
          : "none",
        borderRadius: fontSize * 0.2 * camera.zoom,
        outline: "2px solid hsl(215 90% 55%)",
        transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined,
        transformOrigin: "center",
      }}
    />
  );
}
