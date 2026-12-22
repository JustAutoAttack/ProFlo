import type { Camera } from "@/engine/camera/camera";
import { TextEditor } from "@/engine/scene/objects/text/TextEditor";
import type { Space } from "@/domain/canvas/space";

interface Props {
  space: Space;
  editing: { id: string; fresh: boolean };
  camera: Camera;
  onClose: () => void;
}

/** The in-place editor for the text object being edited. */
export function TextEditOverlay({ space, editing, camera, onClose }: Props) {
  const item = space.items.find((entry) => entry.id === editing.id);
  if (!item || item.kind !== "text") return null;
  return (
    <div data-overlay className="contents">
      <TextEditor
        key={editing.id}
        item={item}
        camera={camera}
        fresh={editing.fresh}
        onClose={onClose}
      />
    </div>
  );
}
