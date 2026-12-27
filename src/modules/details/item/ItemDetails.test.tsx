import { legacyId } from "@/domain/library/library";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fromSnapshot,
  ROOT_ID,
  type LibraryObject,
  type Placement,
} from "@/domain/library/library";
import { parseText } from "@/domain/canvas/annotations";
import { useAssetStore } from "@/stores/library/assets";
import { useLibraryStore } from "@/stores/library/library";
import { ItemDetails } from "./ItemDetails";

// These pull in IPC. Rendering only needs them to exist.
vi.mock("@/modules/organization/spaces/spaceRules", () => ({
  canRemoveFromSpace: () => true,
}));
vi.mock("@/modules/navigation/linked/navigateActions", () => ({
  goToOriginal: vi.fn(),
  goToPlacement: vi.fn(),
}));
vi.mock("@/modules/organization/spaces/moveContentsOut", () => ({
  moveContentsOut: vi.fn(),
}));
vi.mock("@/modules/organization/spaces/removeFromSpace", () => ({
  removeFromSpace: vi.fn(),
}));
vi.mock("@/modules/safety/trash/deleteActions", () => ({
  requestDelete: vi.fn(),
}));
vi.mock("@/modules/safety/project-files/projectFiles", () => ({
  askExportProject: vi.fn(),
}));

const rect = (x: number) => ({ x, y: 0, width: 40, height: 30 });
const obj = (o: object) => o as LibraryObject;
const place = (
  id: number,
  space: string,
  object: string,
  x = 0,
): Placement => ({
  id: legacyId(id),
  space,
  object,
  rect: rect(x),
});

const SPACE = legacyId(2),
  IMAGE = legacyId(3),
  TEXT = legacyId(4),
  DRAWING = legacyId(5),
  IMAGE_B = legacyId(6);

beforeEach(() => {
  const library = fromSnapshot({
    objects: [
      obj({ id: ROOT_ID, kind: "space", title: "Home" }),
      obj({ id: SPACE, kind: "space", title: "Moodboard" }),
      obj({ id: IMAGE, kind: "image", title: "Photo", assetId: "img1" }),
      obj({ id: TEXT, kind: "text", title: "Note", data: "{}" }),
      obj({
        id: DRAWING,
        kind: "drawing",
        title: "Sketch",
        data: JSON.stringify({
          strokes: [{ color: "#000000", size: 2, points: [] }],
        }),
      }),
      obj({ id: IMAGE_B, kind: "image", title: "Other", assetId: "img1" }),
    ],
    placements: [
      place(10, ROOT_ID, SPACE),
      place(11, ROOT_ID, IMAGE, 50),
      place(12, SPACE, IMAGE, 0), // a second appearance of IMAGE: the link
      place(13, ROOT_ID, TEXT, 100),
      place(14, ROOT_ID, DRAWING, 150),
      place(15, ROOT_ID, IMAGE_B, 200),
    ],
    canUndo: false,
    canRedo: false,
  });
  useLibraryStore.setState({ library });
  useAssetStore.setState({
    assets: { img1: { width: 400, height: 300 } } as never,
  });
});

function show(
  objectId: string,
  placementId: number | undefined,
  chosen: boolean,
) {
  const { library } = useLibraryStore.getState();
  return render(
    <ItemDetails
      object={library.objects[objectId]}
      placement={
        placementId === undefined
          ? undefined
          : library.placements[legacyId(placementId)]
      }
      chosen={chosen}
    />,
  );
}

describe("ItemDetails (characterization: must not change during R1/R2)", () => {
  it.each([
    ["home", ROOT_ID, undefined, false],
    ["space, selected", SPACE, 10, true],
    ["space, standing in it", SPACE, 10, false],
    ["image, original of a link", IMAGE, 11, true],
    ["image, the linked appearance", IMAGE, 12, true],
    ["image, not linked", IMAGE_B, 15, true],
    ["text", TEXT, 13, true],
    ["drawing", DRAWING, 14, true],
  ] as const)("renders %s", (_name, objectId, placementId, chosen) => {
    const { container } = show(objectId, placementId, chosen);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("remounts Transform when the selected placement changes", () => {
    const { library } = useLibraryStore.getState();
    const { rerender } = show(IMAGE_B, 15, true);
    const x = screen.getByRole("textbox", { name: "X" }) as HTMLInputElement;
    fireEvent.change(x, { target: { value: "99" } });
    expect(x.value).toBe("99");
    rerender(
      <ItemDetails
        object={library.objects[TEXT]}
        placement={library.placements[legacyId(13)]}
        chosen
      />,
    );
    expect(
      (screen.getByRole("textbox", { name: "X" }) as HTMLInputElement).value,
    ).toBe("100");
  });

  it("writes the text patch when Bold is pressed", () => {
    const setData = vi.fn();
    useLibraryStore.setState({ setData } as never);
    show(TEXT, 13, true);
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    expect(setData).toHaveBeenCalledTimes(1);
    const [id, json] = setData.mock.calls[0];
    expect(id).toBe(TEXT);
    expect(JSON.parse(json).bold).toBe(!parseText("{}").bold);
  });
});
