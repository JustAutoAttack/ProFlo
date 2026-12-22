import { useLibraryStore } from "@/stores/library/library";
import { useSelectionStore } from "@/stores/canvas/selection";
import { ItemDetails } from "./item/ItemDetails";
import { MultiDetails } from "./MultiDetails";

export default function DetailsPanel() {
  const library = useLibraryStore((state) => state.library);
  const selected = useSelectionStore((state) => state.selected);
  const spaceId = useSelectionStore((state) => state.space);

  // Ignore anything selected that no longer exists, such as after an undo
  const chosen = selected
    .map(Number)
    .filter((id) => library.placements[id] !== undefined);
  if (chosen.length > 1) return <MultiDetails ids={chosen} />;

  const selectedPlacement =
    chosen.length === 1 ? library.placements[chosen[0]] : undefined;
  const object = selectedPlacement
    ? library.objects[selectedPlacement.object]
    : library.objects[spaceId];
  if (!object) return null;

  const placement =
    selectedPlacement ??
    Object.values(library.placements).find((p) => p.object === object.id);

  return (
    <ItemDetails
      object={object}
      placement={placement}
      chosen={selectedPlacement !== undefined}
    />
  );
}
