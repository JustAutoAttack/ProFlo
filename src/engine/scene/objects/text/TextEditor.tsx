import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TextItem } from "@/domain/canvas/space";
import { wrapStyle } from "@/domain/canvas/annotations";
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
  // The size on screen when editing began. It holds while you type.
  const [fontSize] = useState(() =>
    text.autoFit ? fitFontSize(text, home.width, home.height) : text.size,
  );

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
    element.focus({ preventScroll: true });
    element.setSelectionRange(element.value.length, element.value.length);
  }, []);

  // Laid out in the same units as the drawn text, then scaled, so lines wrap the same way.
  // The box keeps its size: words that do not fit are clipped, as when drawn.
  const k = Math.max(1, camera.zoom);
  const scale = camera.zoom / k;
  const centerX = (home.width * camera.zoom) / 2;
  const centerY = (home.height * camera.zoom) / 2;

  // A textarea cannot center its own words, so the space above them is added as padding
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const pad = fontSize * 0.3 * k;
    const share =
      text.valign === "middle" ? 0.5 : text.valign === "bottom" ? 1 : 0;
    element.style.paddingTop = `${pad}px`;
    // Collapsed for a moment, to read how tall the words really are
    element.style.height = "0px";
    const words = element.scrollHeight;
    element.style.height = `${home.height * k}px`;
    const free = Math.max(0, element.clientHeight - words);
    element.style.paddingTop = `${pad + free * share}px`;
  }, [value, k, fontSize, home.width, home.height, text.valign]);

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
    }
    onClose();
  }

  return (
    <textarea
      ref={ref}
      value={value}
      spellCheck={false}
      data-text-editor
      wrap={text.wrap === "none" ? "off" : "soft"}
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
      className="absolute block origin-top-left resize-none overflow-hidden"
      style={{
        left: camera.x + home.x * camera.zoom,
        top: camera.y + home.y * camera.zoom,
        width: home.width * k,
        height: home.height * k,
        boxSizing: "border-box",
        padding: fontSize * 0.3 * k,
        fontSize: fontSize * k,
        lineHeight: 1.3,
        ...wrapStyle(text.wrap),
        fontFamily: "inherit",
        color: colors.text(text.color),
        fontWeight: text.bold ? 700 : 400,
        fontStyle: text.italic ? "italic" : "normal",
        textAlign: text.align,
        backgroundColor: text.showFill ? colors.fill(text.fill) : "transparent",
        border: text.showStroke
          ? `${Math.max(fontSize * 0.06, 0.5) * k}px solid ${colors.outline(text.stroke)}`
          : "none",
        borderRadius: fontSize * 0.2 * k,
        // Divided by the scale, so it stays 2px on screen
        outline: `${2 / scale}px solid hsl(215 90% 55%)`,
        transform: `translate(${centerX}px, ${centerY}px) rotate(${item.rotation ?? 0}deg) translate(${-centerX}px, ${-centerY}px) scale(${scale})`,
      }}
    />
  );
}
