import { unlockKeyName } from "@/model/settings";
import type { SpaceStore } from "@/model/space";
import { useBrushStore } from "@/stores/brush";
import { cursor } from "@/stores/cursor";
import { useLibraryStore } from "@/stores/library";
import { useLookStore } from "@/stores/look";
import { useSettingsStore } from "@/stores/settings";
import { useCanvasTool } from "@/stores/viewport";
import { useImageImport } from "@/engine/interaction/useImageImport";
import { CanvasContextMenu } from "@/engine/renderer/CanvasContextMenu";
import { useDefaultColors } from "@/engine/renderer/defaultColors";
import { ScreenGrid, gridSteps } from "@/engine/renderer/GridLines";
import { ImageNamesContext } from "@/engine/renderer/imageNamesContext";
import { RenameInput } from "@/engine/renderer/RenameInput";
import { SpaceItems } from "@/engine/renderer/SpaceItems";
import {
  GRID_CELL,
  canvasColor,
  gridColor,
  gridScale,
} from "@/engine/renderer/spaceStyle";
import ZoomPanel from "@/engine/renderer/ZoomPanel";
import EraserCursor from "@/engine/renderer/EraserCursor";
// VIOLATION: engine imports features. The canvas panel host should render the radial menu.
import RadialMenu from "@/features/radial/RadialMenu";
import type { CanvasBase } from "./baseTypes";
import { ZOOM_STEP } from "./constants";
import type { CanvasController } from "./controller";
import { useCanvasActions } from "./hooks/useCanvasActions";
import { useCanvasHandle } from "./hooks/useCanvasHandle";
import { useCanvasKeys } from "./hooks/useCanvasKeys";
import { useCanvasSelection } from "./hooks/useCanvasSelection";
import { useCanvasView } from "./hooks/useCanvasView";
import { useCarryInto } from "./hooks/useCarryInto";
import { useInteractionState } from "./hooks/useInteractionState";
import { useModifierKeys } from "./hooks/useModifierKeys";
import { useNavigationSync } from "./hooks/useNavigationSync";
import { useSelectionColor } from "./hooks/useSelectionColor";
import { useWheel } from "./hooks/useWheel";
import { useZoomNavigation } from "./hooks/useZoomNavigation";
import { CarryGhost } from "./overlays/CarryGhost";
import { EraseHighlights } from "./overlays/EraseHighlights";
import { GroupOutlines } from "./overlays/GroupOutlines";
import { HoverHighlight } from "./overlays/HoverHighlight";
import { LinkBadges } from "./overlays/LinkBadges";
import { LiveStroke } from "./overlays/LiveStroke";
import { MarqueeRect } from "./overlays/MarqueeRect";
import { SelectionHandles } from "./overlays/SelectionHandles";
import { SelectionOutlines } from "./overlays/SelectionOutlines";
import { TextEditOverlay } from "./overlays/TextEditOverlay";
import { onContextMenu, onDoubleClick } from "./pointer/clickHandlers";
import { endPointer } from "./pointer/endPointer";
import { onPointerDown } from "./pointer/onPointerDown";
import { onPointerMove } from "./pointer/onPointerMove";
import { computeSpaceView } from "./spaceView";

export default function SpaceCanvas({
  store,
  viewportId,
}: {
  store: SpaceStore;
  viewportId: string;
}) {
  const core = useCanvasView(store, viewportId);
  // Destructured right at the hook boundary so the refs/state split is explicit:
  // refs (canvasRef, navRef, sizeRef) are only handed to hooks that read them in
  // handlers and effects; nav, size and gliding are plain state used for rendering.
  const { ref: canvasRef, navRef, sizeRef, nav, size, gliding } = core;
  const selection = useCanvasSelection();
  const interaction = useInteractionState();
  const base: CanvasBase = { ...core, ...selection, ...interaction };

  useNavigationSync(base);
  const modsHeld = useModifierKeys();
  const zoom = useZoomNavigation(base, modsHeld);
  useWheel(base, zoom.applyZoom);
  const actions = useCanvasActions(base);
  const carryInto = useCarryInto(base);
  const brush = useBrushStore();
  const library = useLibraryStore((state) => state.library);

  const c: CanvasController = {
    ...base,
    zoom,
    actions,
    carryInto,
    brush,
    library,
  };
  useCanvasKeys(c);
  useCanvasHandle(c);

  const images = useImageImport(store, canvasRef, navRef, sizeRef);
  const tool = useCanvasTool(viewportId);
  const colors = useDefaultColors();
  // Redraw the current space when a space color or Plain colors changes
  useLookStore((state) => state.version);
  const showNames = useSettingsStore((state) => state.settings.showNames);
  const unlockKey = useSettingsStore((state) => state.settings.zoomUnlockKey);
  const gridOn = useSettingsStore((state) => state.settings.showGrid);
  const gridLevel = useSettingsStore((state) => state.settings.gridLevel);
  const { flat, selectColor } = useSelectionColor();

  const { selected } = selection;
  const {
    hoverId,
    carry,
    live,
    editing,
    setEditing,
    blur,
    panMode,
    grabbing,
    erasing,
    renaming,
    setRenaming,
    drag,
    marquee,
    menu,
    setMenu,
    linking,
    rotPreview,
  } = interaction;

  const view = computeSpaceView({
    store,
    nav,
    size,
    library,
    selected,
    linking,
    drag,
    rotPreview,
    editing,
  });
  const {
    path,
    space,
    camera,
    zoomFloor,
    rotOf,
    shown,
    linked,
    rects,
    groupRects,
    selectedItems,
    handleIndex,
  } = view;

  const steps = gridOn
    ? gridSteps(GRID_CELL * gridScale(gridLevel) * camera.zoom)
    : null;
  const hoverIndex = hoverId
    ? space.items.findIndex((item) => item.id === hoverId)
    : -1;

  return (
    <div
      ref={canvasRef}
      className={`relative h-full w-full touch-none overflow-hidden select-none ${
        grabbing
          ? "cursor-grabbing"
          : panMode || tool === "pan"
            ? "cursor-grab"
            : tool === "select"
              ? "cursor-default"
              : "cursor-crosshair"
      }`}
      style={{
        backgroundColor: canvasColor(space),
      }}
      onPointerDown={(event) => onPointerDown(c, event)}
      onPointerMove={(event) => onPointerMove(c, event)}
      onPointerUp={() => endPointer(c)}
      onPointerCancel={() => endPointer(c)}
      onPointerLeave={() => {
        cursor.space = null;
        cursor.world = null;
      }}
      onDoubleClick={(event) => onDoubleClick(c, event)}
      onContextMenu={(event) => onContextMenu(c, event)}
    >
      {steps && size.width > 0 && (
        <ScreenGrid
          steps={steps}
          camera={camera}
          size={size}
          color={gridColor(space)}
        />
      )}
      {size.width > 0 && (
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
            filter: gliding && blur ? "blur(1.5px)" : undefined,
          }}
        >
          <ImageNamesContext.Provider value={showNames}>
            <SpaceItems
              space={shown}
              rects={rects}
              ctx={{ store, view: camera, viewport: size }}
              level={0}
            />
          </ImageNamesContext.Provider>
          <SelectionOutlines
            items={space.items}
            rects={rects}
            selected={selected}
            rotOf={rotOf}
            zoom={camera.zoom}
            flat={flat}
          />
          <LinkBadges
            items={space.items}
            rects={rects}
            linked={linked}
            rotOf={rotOf}
            zoom={camera.zoom}
          />
          <GroupOutlines groupRects={groupRects} zoom={camera.zoom} />
          <HoverHighlight
            rect={hoverIndex === -1 ? null : rects[hoverIndex]}
            zoom={camera.zoom}
            color={selectColor}
          />
          <EraseHighlights
            items={space.items}
            rects={rects}
            erasing={erasing}
            rotOf={rotOf}
            zoom={camera.zoom}
          />
          {carry && (
            <CarryGhost
              store={store}
              carry={carry}
              drag={drag}
              camera={camera}
              size={size}
              flat={flat}
            />
          )}
          {live && (
            <LiveStroke
              points={live}
              color={colors.stroke(brush.color)}
              size={brush.size}
              zoom={camera.zoom}
            />
          )}
          {handleIndex !== -1 && (
            <SelectionHandles
              rect={rects[handleIndex]}
              degrees={rotOf(selectedItems[0])}
              zoom={camera.zoom}
              color={selectColor}
            />
          )}
        </div>
      )}

      {marquee && <MarqueeRect marquee={marquee} />}

      {tool === "eraser" && <EraserCursor />}

      <RadialMenu viewportId={viewportId} />

      <ZoomPanel
        percent={Math.max(0, (camera.zoom / zoomFloor - 1) * 100)}
        pressure={zoom.pressureShown}
        unlockKey={unlockKeyName(unlockKey)}
        inSpace={path.length > 1}
        info={`zoom ${camera.zoom.toPrecision(4)} · path ${path.join("/")}`}
        onZoomIn={() => zoom.zoomBy(ZOOM_STEP)}
        onZoomOut={() => zoom.zoomBy(1 / ZOOM_STEP)}
        onFit={zoom.fitView}
        onSetPercent={zoom.setZoomPercent}
      />

      {menu && (
        <CanvasContextMenu
          menu={menu}
          store={store}
          camera={camera}
          viewport={size}
          selectedItems={selectedItems}
          onClose={() => setMenu(null)}
          path={path}
          onNewSpace={actions.createSpaceAt}
          onNewText={(at) => void actions.createText(at)}
          onRename={actions.startRename}
          onImportFiles={(screen) => void images.pickFilesAt(screen)}
          onImportFolder={(screen) => void images.pickFolderAt(screen)}
          onImportUrl={(screen) => images.askUrl(screen)}
        />
      )}

      {editing && (
        <TextEditOverlay
          space={space}
          editing={editing}
          camera={camera}
          onClose={() => setEditing(null)}
        />
      )}

      {renaming && (
        <div data-overlay className="contents">
          <RenameInput
            renaming={renaming}
            onChange={setRenaming}
            onClose={() => setRenaming(null)}
          />
        </div>
      )}
    </div>
  );
}
