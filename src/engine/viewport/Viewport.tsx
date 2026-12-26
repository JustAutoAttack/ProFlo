import { AreaOutline } from "./ui/AreaOutline";
import { ShapeDraft } from "./ui/ShapeDraft";
import { useEffect, useMemo, useRef } from "react";
import { unlockKeyName } from "@/domain/settings/settings";
import type { SpaceStore } from "@/domain/canvas/space";
import { useBrushStore } from "@/stores/canvas/brush";
import { cursor } from "@/stores/canvas/cursor";
import { useLibraryStore } from "@/stores/library/library";
import { useLookStore } from "@/stores/settings/look";
import { useSettingsStore } from "@/stores/settings/settings";
import { useCanvasTool } from "@/stores/canvas/canvas";
import { usePanHeldStore } from "@/stores/canvas/panHeld";
import { useImageImport } from "@/engine/viewport/import/useImageImport";
import { useDefaultColors } from "@/engine/scene/defaultColors";
import { ScreenGrid, gridSteps } from "@/engine/scene/background/GridLines";
import { ImageNamesContext } from "@/engine/scene/objects/image/imageNamesContext";
import { RenameInput } from "@/engine/viewport/ui/RenameInput";
import { SpaceItems } from "@/engine/scene/objects/SpaceItems";
import { EditingContext } from "@/engine/scene/objects/text/editingContext";
import {
  GRID_CELL,
  canvasColor,
  gridColor,
  gridScale,
  minGridPx,
} from "@/engine/scene/spaceStyle";
import ZoomPanel from "@/engine/viewport/ui/ZoomPanel";
import TurnPanel from "@/engine/viewport/ui/TurnPanel";
import { useViewTurn } from "./navigation/useViewTurn";
import {
  turnCss,
  turnPoint,
  uprightAngle,
  visibleArea,
} from "@/engine/camera/turn";
import EraserCursor from "@/engine/viewport/ui/EraserCursor";
import type { ViewportBase } from "./baseTypes";
import { ZOOM_STEP } from "./constants";
import type { ViewportController } from "./controller";
import { useViewportActions } from "./hooks/useViewportActions";
import { useCanvasHandle } from "./hooks/useCanvasHandle";
import { useViewportKeys } from "./hooks/useViewportKeys";
import { useViewportSelection } from "./hooks/useViewportSelection";
import type { ViewportSlots } from "./slots";
import { useViewport } from "./useViewport";
import { useSharpAfterZoom } from "./hooks/useSharpAfterZoom";
import { useCarryInto } from "./hooks/useCarryInto";
import { useInteractionState } from "./hooks/useInteractionState";
import { useModifierKeys } from "./hooks/useModifierKeys";
import { useNavigationSync } from "./navigation/useNavigationSync";
import { useSelectionColor } from "./hooks/useSelectionColor";
import { useWheel } from "./navigation/useWheel";
import { useZoomNavigation } from "./navigation/useZoomNavigation";
import { CarryGhost } from "@/engine/scene/overlays/CarryGhost";
import { EraseHighlights } from "@/engine/scene/overlays/EraseHighlights";
import { GroupOutlines } from "@/engine/scene/overlays/GroupOutlines";
import { HoverHighlight } from "@/engine/scene/overlays/HoverHighlight";
import { LinkBadges } from "@/engine/scene/overlays/LinkBadges";
import { LiveStroke } from "@/engine/scene/overlays/LiveStroke";
import { MarqueeRect } from "./ui/MarqueeRect";
import { SelectionHandles } from "@/engine/scene/overlays/SelectionHandles";
import { SelectionOutlines } from "@/engine/scene/overlays/SelectionOutlines";
import { useCommentStore } from "@/stores/canvas/comments";
import { CommentsLayer } from "./ui/CommentsLayer";
import { TextEditOverlay } from "./ui/TextEditOverlay";
import { onContextMenu, onDoubleClick } from "./pointer/clickHandlers";
import { endPointer } from "./pointer/endPointer";
import { onPointerDown } from "./pointer/onPointerDown";
import { onPointerMove } from "./pointer/onPointerMove";
import { computeScene } from "@/engine/scene/computeScene";

export default function Viewport({
  store,
  canvasId,
  slots,
}: {
  store: SpaceStore;
  canvasId: string;
  slots?: ViewportSlots;
}) {
  const core = useViewport(store, canvasId);
  const { ref: canvasRef, navRef, sizeRef, nav, size, gliding } = core;

  const selection = useViewportSelection();
  const interaction = useInteractionState();
  const base: ViewportBase = { ...core, ...selection, ...interaction };

  useNavigationSync(base);

  const modsHeld = useModifierKeys();
  const zoom = useZoomNavigation(base, modsHeld);
  const turning = useViewTurn(base);
  useWheel(base, zoom.applyZoom, turning.rotate);

  const actions = useViewportActions(base);
  const carryInto = useCarryInto(base);
  const brush = useBrushStore();
  const library = useLibraryStore((state) => state.library);

  const c: ViewportController = {
    ...base,
    zoom,
    turning,
    actions,
    carryInto,
    brush,
    library,
  };

  useViewportKeys(c);
  useCanvasHandle(c);

  const images = useImageImport(store, canvasRef, navRef, sizeRef, canvasId);
  const tool = useCanvasTool(canvasId);
  const colors = useDefaultColors();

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

  useEffect(() => {
    if (!panMode) return;
    usePanHeldStore.setState({ canvasId });
    return () => usePanHeldStore.setState({ canvasId: null });
  }, [panMode, canvasId]);

  // The scene depends on where we are, not on the camera.
  const navPath = nav.path;

  // Scene geometry is recomputed only when scene inputs change.
  const upright = uprightAngle(turning.turn);
  const view = useMemo(
    () =>
      computeScene({
        store,
        path: navPath,
        size,
        upright,
        library,
        selected,
        linking,
        drag,
        rotPreview,
        editing,
      }),
    [
      store,
      navPath,
      size,
      upright,
      library,
      selected,
      linking,
      drag,
      rotPreview,
      editing,
    ],
  );

  const {
    path,
    space,
    zoomFloor,
    rotOf,
    shown,
    linked,
    rects,
    selectionRectsByIndex,
    groupRects,
    groupRectIds,
    selectedItems,
    handleIndex,
    groupBox,
  } = view;

  // Camera remains live even when scene geometry is memoized.
  const camera = nav.camera;

  const worldRef = useRef<HTMLDivElement>(null);
  useSharpAfterZoom(worldRef, camera.zoom);

  const { turn } = turning;
  // What can show of the turned view, for drawing the grid and skipping what is off screen
  const area = useMemo(() => visibleArea(turn, size), [turn, size]);
  const spaceCtx = useMemo(
    () => ({ store, view: camera, viewport: area }),
    [store, camera, area],
  );

  const steps = gridOn
    ? gridSteps(
        GRID_CELL * gridScale(gridLevel) * camera.zoom,
        minGridPx(gridLevel),
      )
    : null;

  const hoverIndex = hoverId
    ? space.items.findIndex((item) => item.id === hoverId)
    : -1;

  return (
    <div
      ref={canvasRef}
      data-canvas-id={canvasId}
      // Clip, not hidden: a hidden box can still be scrolled by the text caret, which shifts
      // the whole canvas
      className={`relative h-full w-full touch-none overflow-clip select-none ${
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
        cursor.canvas = null;
        cursor.space = null;
        cursor.world = null;
      }}
      onDoubleClick={(event) => onDoubleClick(c, event)}
      onContextMenu={(event) => onContextMenu(c, event)}
    >
      {/* Everything that turns and mirrors with the view */}
      <div className="absolute inset-0" style={{ transform: turnCss(turn) }}>
        {steps && size.width > 0 && (
          <ScreenGrid
            steps={steps}
            camera={camera}
            size={area}
            color={gridColor(space)}
          />
        )}

        {size.width > 0 && (
          <div
            ref={worldRef}
            className="absolute top-0 left-0 origin-top-left"
            style={{
              transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
              filter: gliding && blur ? "blur(1.5px)" : undefined,
              // Its own layer only while dragging, so zooming stays sharp
              willChange: grabbing ? "transform" : undefined,
            }}
          >
            <ImageNamesContext.Provider value={showNames}>
              <EditingContext.Provider value={editing?.id ?? null}>
                <SpaceItems
                  space={shown}
                  rects={rects}
                  ctx={spaceCtx}
                  level={0}
                />
              </EditingContext.Provider>
            </ImageNamesContext.Provider>

            <SelectionOutlines
              items={space.items}
              rects={selectionRectsByIndex}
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

            <GroupOutlines
              groupRects={groupRects}
              groupRectIds={groupRectIds}
              zoom={camera.zoom}
            />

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
                size={area}
                flat={flat}
              />
            )}

            <ShapeDraft canvasId={canvasId} />

            {live && (
              <LiveStroke
                points={live}
                color={colors.stroke(brush.color)}
                size={brush.size}
                zoom={camera.zoom}
              />
            )}

            <AreaOutline
              canvasId={canvasId}
              spaceId={space.id}
              color={selectColor}
            />

            {handleIndex !== -1 && (
              <SelectionHandles
                rect={selectionRectsByIndex[handleIndex]}
                degrees={rotOf(selectedItems[0])}
                zoom={camera.zoom}
                color={selectColor}
              />
            )}

            {groupBox && (
              <SelectionHandles
                rect={groupBox}
                degrees={upright}
                zoom={camera.zoom}
                color={selectColor}
                group
              />
            )}
          </div>
        )}

        {editing && (
          <TextEditOverlay
            space={space}
            editing={editing}
            camera={camera}
            onClose={() => setEditing(null)}
          />
        )}
      </div>

      {/* Outside the turned layer, so it stays square to the screen */}
      {marquee && <MarqueeRect marquee={marquee} />}

      <CommentsLayer
        canvasId={canvasId}
        spaceId={space.id}
        camera={camera}
        turn={turn}
        size={size}
      />

      {tool === "eraser" && <EraserCursor />}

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

      <TurnPanel
        turn={turn}
        step={turning.step}
        center={{ x: size.width / 2, y: size.height / 2 }}
        onRotate={turning.rotate}
        onFlip={turning.flip}
        onReset={turning.reset}
      />

      {menu && slots?.ContextMenu && (
        <slots.ContextMenu
          canvasId={canvasId}
          menu={menu}
          store={store}
          camera={camera}
          viewport={size}
          selectedItems={selectedItems}
          onClose={() => setMenu(null)}
          path={path}
          onNewSpace={actions.createSpaceAt}
          onNewText={(at, box) => void actions.createText(at, box)}
          onNewComment={(at) =>
            useCommentStore.getState().start(canvasId, space.id, at)
          }
          onRename={actions.startRename}
          onImportFiles={(screen) => void images.pickFilesAt(screen)}
          onImportFolder={(screen) => void images.pickFolderAt(screen)}
          onImportUrl={(screen) => images.askUrl(screen)}
        />
      )}

      {renaming && (
        <div data-overlay className="contents">
          <RenameInput
            renaming={{
              ...renaming,
              ...turnPoint(turn, size, renaming),
            }}
            // The field is shown where the turned view has it, but keeps its own place
            onChange={(next) =>
              setRenaming({ ...next, x: renaming.x, y: renaming.y })
            }
            onClose={() => setRenaming(null)}
          />
        </div>
      )}
    </div>
  );
}
