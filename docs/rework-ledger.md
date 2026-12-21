# Rework Ledger (Frontend)

_Generated 2026-12-21T11:57:36.349Z by scripts/ledger.mjs. Do not edit: decisions live in scripts/triage.json._

Limits: .tsx 250 lines, other TS and Rust (non-test lines) 400. Tests are exempt. A second component under 40 lines may stay in its host file.
Importers count non-test files only. Cross-layer counts importers in a different top-level layer.
Flags: over N = size limit; split = secondary components worth their own file; fn-in-tsx = exported non-component functions inside a component file; ipc = component imports src/ipc (R4 baseline); no-jsx = .tsx with no JSX (rename to .ts in R2).
Triage: Keep, Fence (moves as-is, not reworked), Cut (delete), Review (undecided).

| File | LOC | Non-test LOC | Flags | Importers | Cross-layer | Triage | Note |
| --- | ---: | ---: | --- | ---: | ---: | --- | --- |
| `src/app/App.tsx` | 21 | 21 | ipc | 1 | 1 | Keep |  |
| `src/app/AppShell.tsx` | 48 | 48 | - | 1 | 0 | Keep |  |
| `src/app/GlobalOverlays.tsx` | 29 | 29 | - | 1 | 0 | Keep |  |
| `src/app/RootLayout.tsx` | 36 | 36 | - | 1 | 0 | Keep |  |
| `src/app/header/AppHeader.tsx` | 126 | 126 | - | 1 | 0 | Keep |  |
| `src/app/header/HeaderTitle.tsx` | 37 | 37 | - | 1 | 0 | Keep |  |
| `src/app/hooks/useProjectGuard.ts` | 34 | 34 | - | 1 | 0 | Keep |  |
| `src/app/platform.ts` | 3 | 3 | - | 1 | 0 | Keep |  |
| `src/app/status/StatusBar.tsx` | 20 | 20 | - | 1 | 0 | Keep |  |
| `src/app/status/StatusClock.tsx` | 37 | 37 | - | 1 | 0 | Keep |  |
| `src/app/status/UpdatePill.tsx` | 21 | 21 | - | 1 | 0 | Keep |  |
| `src/app/status/clockFormat.test.ts` | 36 | 36 | - | 0 | 0 | Keep |  |
| `src/app/status/clockFormat.ts` | 17 | 17 | - | 1 | 0 | Keep |  |
| `src/app/status/useSystemHour24.ts` | 22 | 22 | - | 1 | 0 | Keep |  |
| `src/app/sync/PersistSync.tsx` | 17 | 17 | no-jsx | 1 | 0 | Keep |  |
| `src/app/workspace/AppDock.tsx` | 38 | 38 | - | 1 | 0 | Keep |  |
| `src/app/workspace/CanvasPanel.tsx` | 34 | 34 | - | 1 | 0 | Keep |  |
| `src/app/workspace/DetailsPanelHost.tsx` | 11 | 11 | - | 1 | 0 | Keep |  |
| `src/app/workspace/LibraryPanel.tsx` | 17 | 17 | - | 1 | 0 | Keep |  |
| `src/app/workspace/components.ts` | 15 | 15 | - | 1 | 0 | Keep |  |
| `src/components/Check.tsx` | 34 | 34 | - | 1 | 1 | Keep |  |
| `src/components/ColorCircle.tsx` | 22 | 22 | - | 3 | 3 | Keep |  |
| `src/components/ConfirmDialog.tsx` | 75 | 75 | - | 2 | 2 | Keep |  |
| `src/components/Label.tsx` | 8 | 8 | - | 6 | 6 | Keep |  |
| `src/components/Line.tsx` | 17 | 17 | - | 1 | 1 | Keep |  |
| `src/components/MenuItem.tsx` | 30 | 30 | - | 5 | 5 | Keep |  |
| `src/components/MenuSeparator.tsx` | 4 | 4 | - | 3 | 3 | Keep |  |
| `src/components/NumField.tsx` | 48 | 48 | - | 1 | 1 | Keep |  |
| `src/components/Row.tsx` | 9 | 9 | - | 1 | 1 | Keep |  |
| `src/components/Section.tsx` | 42 | 42 | - | 4 | 4 | Keep |  |
| `src/components/Switch.tsx` | 32 | 32 | - | 8 | 8 | Keep |  |
| `src/components/active.ts` | 4 | 4 | - | 2 | 2 | Keep |  |
| `src/components/ui/button.tsx` | 59 | 59 | - | 52 | 50 | Keep | shadcn, vendored. Never hand-edit (R3). Nothing imports cn from lib/utils, so check whether these were edited. |
| `src/components/ui/dialog.tsx` | 158 | 158 | - | 9 | 8 | Keep | shadcn, vendored. Never hand-edit (R3). Nothing imports cn from lib/utils, so check whether these were edited. |
| `src/components/ui/tooltip.tsx` | 66 | 66 | - | 1 | 1 | Keep | shadcn, vendored. Never hand-edit (R3). Nothing imports cn from lib/utils, so check whether these were edited. |
| `src/engine/camera/camera.test.ts` | 25 | 25 | - | 0 | 0 | Keep |  |
| `src/engine/camera/camera.ts` | 47 | 47 | - | 32 | 28 | Keep |  |
| `src/engine/camera/glide.ts` | 35 | 35 | - | 1 | 1 | Keep |  |
| `src/engine/camera/nav.ts` | 55 | 55 | - | 12 | 11 | Keep |  |
| `src/engine/camera/rebase.test.ts` | 96 | 96 | - | 0 | 0 | Keep |  |
| `src/engine/camera/rebase.ts` | 94 | 94 | - | 14 | 10 | Keep |  |
| `src/engine/camera/unfold.test.ts` | 121 | 121 | - | 0 | 0 | Keep |  |
| `src/engine/camera/unfold.ts` | 123 | 123 | - | 4 | 3 | Keep |  |
| `src/engine/camera/zoomLimits.ts` | 28 | 28 | - | 2 | 2 | Keep |  |
| `src/engine/canvas/Canvas.tsx` | 63 | 63 | - | 1 | 1 | Keep |  |
| `src/engine/geometry/constants.ts` | 5 | 5 | - | 3 | 2 | Keep |  |
| `src/engine/geometry/drawing.ts` | 61 | 61 | - | 1 | 1 | Keep |  |
| `src/engine/geometry/items.ts` | 172 | 172 | - | 12 | 11 | Keep |  |
| `src/engine/geometry/rotate.test.ts` | 44 | 44 | - | 0 | 0 | Keep |  |
| `src/engine/geometry/rotate.ts` | 35 | 35 | - | 1 | 1 | Keep |  |
| `src/engine/scene/background/GridLines.tsx` | 223 | 223 | split: ScreenGrid(40); fn-in-tsx: gridSteps, gridPath | 2 | 1 | Keep |  |
| `src/engine/scene/carry.ts` | 5 | 5 | - | 2 | 1 | Keep |  |
| `src/engine/scene/computeScene.ts` | 114 | 114 | - | 1 | 1 | Keep |  |
| `src/engine/scene/defaultColors.ts` | 26 | 26 | - | 4 | 1 | Keep |  |
| `src/engine/scene/itemQueries.ts` | 38 | 38 | - | 4 | 4 | Keep |  |
| `src/engine/scene/objects/ObjectName.tsx` | 41 | 41 | - | 1 | 0 | Keep |  |
| `src/engine/scene/objects/SpaceItems.tsx` | 119 | 119 | - | 3 | 1 | Keep |  |
| `src/engine/scene/objects/drawing/DrawingObject.tsx` | 43 | 43 | - | 1 | 0 | Keep |  |
| `src/engine/scene/objects/image/ImageObject.tsx` | 127 | 127 | - | 1 | 0 | Keep |  |
| `src/engine/scene/objects/image/imageLibrary.ts` | 140 | 140 | - | 3 | 1 | Keep |  |
| `src/engine/scene/objects/image/imageNamesContext.ts` | 5 | 5 | - | 4 | 1 | Keep |  |
| `src/engine/scene/objects/image/imageVariants.test.ts` | 24 | 24 | - | 0 | 0 | Keep |  |
| `src/engine/scene/objects/image/imageVariants.ts` | 18 | 18 | - | 2 | 0 | Keep |  |
| `src/engine/scene/objects/space/CoverImage.tsx` | 39 | 39 | - | 8 | 6 | Keep |  |
| `src/engine/scene/objects/space/Mosaic.tsx` | 47 | 47 | - | 1 | 0 | Keep |  |
| `src/engine/scene/objects/space/SpaceFrame.tsx` | 177 | 177 | - | 1 | 0 | Keep |  |
| `src/engine/scene/objects/text/TextEditor.tsx` | 113 | 113 | - | 1 | 1 | Keep |  |
| `src/engine/scene/objects/text/TextObject.tsx` | 50 | 50 | - | 1 | 0 | Keep |  |
| `src/engine/scene/objects/text/fitText.ts` | 94 | 94 | - | 3 | 1 | Keep |  |
| `src/engine/scene/overlays/CarryGhost.tsx` | 46 | 46 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/DashedRect.tsx` | 51 | 51 | - | 2 | 0 | Keep |  |
| `src/engine/scene/overlays/DrawingHighlight.tsx` | 50 | 50 | - | 1 | 0 | Keep |  |
| `src/engine/scene/overlays/EraseHighlights.tsx` | 43 | 43 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/GroupOutlines.tsx` | 43 | 43 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/HoverHighlight.tsx` | 26 | 26 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/LinkBadges.tsx` | 59 | 59 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/LiveStroke.tsx` | 30 | 30 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/SelectionHandles.tsx` | 80 | 80 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/SelectionOutlines.tsx` | 43 | 43 | - | 1 | 1 | Keep |  |
| `src/engine/scene/overlays/constants.ts` | 4 | 4 | - | 3 | 1 | Keep |  |
| `src/engine/scene/overlays/gradientBorder.ts` | 21 | 21 | - | 2 | 0 | Keep |  |
| `src/engine/scene/renderContext.ts` | 29 | 29 | - | 2 | 0 | Keep |  |
| `src/engine/scene/spaceStyle.ts` | 69 | 69 | - | 4 | 1 | Keep |  |
| `src/engine/viewport/Viewport.tsx` | 319 | 319 | over 250 | 1 | 1 | Keep |  |
| `src/engine/viewport/baseTypes.ts` | 13 | 13 | - | 7 | 0 | Keep |  |
| `src/engine/viewport/constants.ts` | 7 | 7 | - | 6 | 0 | Keep |  |
| `src/engine/viewport/controller.ts` | 16 | 16 | - | 10 | 0 | Keep |  |
| `src/engine/viewport/hooks/useCanvasHandle.ts` | 39 | 39 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/hooks/useCarryInto.ts` | 90 | 90 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/hooks/useInteractionState.ts` | 100 | 100 | - | 2 | 0 | Keep |  |
| `src/engine/viewport/hooks/useModifierKeys.ts` | 35 | 35 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/hooks/useSelectionColor.ts` | 24 | 24 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/hooks/useViewportActions.ts` | 136 | 136 | - | 2 | 0 | Keep |  |
| `src/engine/viewport/hooks/useViewportKeys.ts` | 160 | 160 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/hooks/useViewportSelection.ts` | 20 | 20 | - | 2 | 0 | Keep |  |
| `src/engine/viewport/import/imagePaste.ts` | 15 | 15 | - | 2 | 1 | Keep |  |
| `src/engine/viewport/import/useImageImport.ts` | 343 | 343 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/interactionTypes.ts` | 28 | 28 | - | 3 | 0 | Keep |  |
| `src/engine/viewport/navigation/useNavigationSync.ts` | 120 | 120 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/navigation/useWheel.ts` | 49 | 49 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/navigation/useZoomNavigation.ts` | 312 | 312 | - | 2 | 0 | Keep |  |
| `src/engine/viewport/pointer/clickHandlers.ts` | 65 | 65 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/pointer/endPointer.ts` | 134 | 134 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/pointer/fromOverlay.ts` | 5 | 5 | - | 3 | 0 | Keep |  |
| `src/engine/viewport/pointer/onPointerDown.ts` | 174 | 174 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/pointer/onPointerMove.ts` | 172 | 172 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/slots.ts` | 29 | 29 | - | 5 | 4 | Keep |  |
| `src/engine/viewport/tools/brushTool.ts` | 48 | 48 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/tools/eraserTool.ts` | 50 | 50 | - | 2 | 0 | Keep |  |
| `src/engine/viewport/tools/mouseShortcuts.ts` | 71 | 71 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/ui/EraserCursor.tsx` | 48 | 48 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/ui/MarqueeRect.tsx` | 17 | 17 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/ui/RenameInput.tsx` | 44 | 44 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/ui/TextEditOverlay.tsx` | 28 | 28 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/ui/ZoomPanel.tsx` | 139 | 139 | - | 1 | 0 | Keep |  |
| `src/engine/viewport/useViewport.ts` | 127 | 127 | - | 2 | 0 | Keep |  |
| `src/ipc/app.ts` | 19 | 19 | - | 3 | 3 | Keep |  |
| `src/ipc/assets.ts` | 129 | 129 | - | 7 | 7 | Keep |  |
| `src/ipc/backup.ts` | 135 | 135 | - | 8 | 8 | Keep |  |
| `src/ipc/dashboard.ts` | 44 | 44 | - | 5 | 5 | Keep |  |
| `src/ipc/index.ts` | 3 | 3 | - | 15 | 1 | Keep |  |
| `src/ipc/kv.ts` | 11 | 11 | - | 1 | 1 | Keep |  |
| `src/ipc/library.ts` | 197 | 197 | - | 2 | 2 | Keep |  |
| `src/ipc/lifecycle.ts` | 32 | 32 | - | 2 | 2 | Keep |  |
| `src/ipc/organize.ts` | 28 | 28 | - | 1 | 1 | Keep |  |
| `src/ipc/project.ts` | 48 | 48 | - | 2 | 2 | Keep |  |
| `src/ipc/session.ts` | 11 | 11 | - | 1 | 1 | Keep |  |
| `src/ipc/settings.ts` | 20 | 20 | - | 1 | 1 | Keep |  |
| `src/ipc/sync.ts` | 14 | 14 | - | 2 | 2 | Keep |  |
| `src/ipc/updates.ts` | 24 | 24 | - | 1 | 1 | Keep |  |
| `src/ipc/window.ts` | 10 | 10 | - | 2 | 2 | Keep |  |
| `src/ipc/windowLabel.ts` | 19 | 19 | - | 5 | 5 | Keep |  |
| `src/lib/format.test.ts` | 30 | 30 | - | 0 | 0 | Keep |  |
| `src/lib/format.ts` | 34 | 34 | - | 8 | 8 | Keep |  |
| `src/lib/parseDraft.test.ts` | 21 | 21 | - | 0 | 0 | Keep |  |
| `src/lib/parseDraft.ts` | 21 | 21 | - | 1 | 1 | Keep |  |
| `src/lib/utils.test.ts` | 7 | 7 | - | 0 | 0 | Keep |  |
| `src/lib/utils.ts` | 2 | 2 | - | 0 | 0 | Keep | Orphan until R3 (cn). See the ui/ note. |
| `src/main.tsx` | 11 | 11 | - | 0 | 0 | Keep |  |
| `src/model/annotations.ts` | 103 | 103 | - | 19 | 16 | Keep |  |
| `src/model/autoLayout.test.ts` | 74 | 74 | - | 0 | 0 | Keep |  |
| `src/model/autoLayout.ts` | 126 | 126 | - | 2 | 2 | Keep |  |
| `src/model/backupLimits.test.ts` | 140 | 140 | - | 0 | 0 | Fence | Goes with backupLimits. |
| `src/model/backupLimits.ts` | 120 | 120 | - | 0 | 0 | Fence | Orphan. Size-limit feature looks half-removed (Rust prune.rs still plans by size; autobackup ignores a saved limit). Decide before R2. |
| `src/model/backupRows.test.ts` | 18 | 18 | - | 0 | 0 | Keep |  |
| `src/model/backupRows.ts` | 42 | 42 | - | 4 | 3 | Keep |  |
| `src/model/backupSettings.test.ts` | 123 | 123 | - | 0 | 0 | Keep |  |
| `src/model/backupStatus.test.ts` | 74 | 74 | - | 0 | 0 | Keep |  |
| `src/model/backupStatus.ts` | 61 | 61 | - | 3 | 3 | Keep |  |
| `src/model/changelog.test.ts` | 41 | 41 | - | 0 | 0 | Review | Goes with changelog.ts. |
| `src/model/changelog.ts` | 34 | 34 | - | 0 | 0 | Review | Orphan, tested. ChangelogView probably parses on its own. Reconcile or remove. |
| `src/model/color.test.ts` | 60 | 60 | - | 0 | 0 | Keep |  |
| `src/model/color.ts` | 72 | 72 | - | 4 | 3 | Keep |  |
| `src/model/deriveSpaceStore.ts` | 191 | 191 | - | 2 | 2 | Keep |  |
| `src/model/derivedSpaceStore.test.ts` | 124 | 124 | - | 0 | 0 | Keep |  |
| `src/model/filter.test.ts` | 68 | 68 | - | 0 | 0 | Keep |  |
| `src/model/filter.ts` | 128 | 128 | - | 2 | 2 | Keep |  |
| `src/model/geometry.ts` | 5 | 5 | - | 2 | 2 | Keep |  |
| `src/model/hideInTree.test.ts` | 39 | 39 | - | 0 | 0 | Fence | Goes with HideInTreeToggle. |
| `src/model/history.test.ts` | 54 | 54 | - | 0 | 0 | Keep |  |
| `src/model/history.ts` | 52 | 52 | - | 3 | 3 | Keep |  |
| `src/model/iconAccent.test.ts` | 84 | 84 | - | 0 | 0 | Keep |  |
| `src/model/iconAccent.ts` | 307 | 307 | - | 2 | 2 | Keep |  |
| `src/model/library.test.ts` | 86 | 86 | - | 0 | 0 | Keep |  |
| `src/model/library.ts` | 338 | 338 | - | 64 | 59 | Keep |  |
| `src/model/libraryColors.test.ts` | 66 | 66 | - | 0 | 0 | Keep |  |
| `src/model/notices.test.ts` | 25 | 25 | - | 0 | 0 | Keep |  |
| `src/model/notices.ts` | 66 | 66 | - | 4 | 3 | Keep |  |
| `src/model/planToLibrary.ts` | 42 | 42 | - | 0 | 0 | Fence | Example project (section 5.11). Orphan because nothing calls it yet, not because it is dead. |
| `src/model/samplePlan.test.ts` | 102 | 102 | - | 0 | 0 | Fence | Example project. |
| `src/model/samplePlan.ts` | 160 | 160 | - | 0 | 0 | Fence | Example project. See planToLibrary. |
| `src/model/session.test.ts` | 81 | 81 | - | 0 | 0 | Keep |  |
| `src/model/session.ts` | 76 | 76 | - | 2 | 2 | Keep |  |
| `src/model/settings.look.test.ts` | 40 | 40 | - | 0 | 0 | Keep |  |
| `src/model/settings.test.ts` | 41 | 41 | - | 0 | 0 | Keep |  |
| `src/model/settings.ts` | 377 | 377 | - | 10 | 9 | Keep |  |
| `src/model/settingsSplit.test.ts` | 103 | 103 | - | 0 | 0 | Keep |  |
| `src/model/shortcuts/blocked.ts` | 90 | 90 | - | 2 | 2 | Keep |  |
| `src/model/shortcuts/guards.ts` | 26 | 26 | - | 3 | 3 | Keep |  |
| `src/model/shortcuts/registry.ts` | 393 | 393 | - | 10 | 10 | Keep |  |
| `src/model/space.ts` | 115 | 115 | - | 63 | 57 | Keep |  |
| `src/model/stats.test.ts` | 49 | 49 | - | 0 | 0 | Keep |  |
| `src/model/stats.ts` | 71 | 71 | - | 2 | 2 | Keep |  |
| `src/model/storage.test.ts` | 51 | 51 | - | 0 | 0 | Keep |  |
| `src/model/storage.ts` | 66 | 66 | - | 5 | 5 | Keep |  |
| `src/model/tags.test.ts` | 74 | 74 | - | 0 | 0 | Keep |  |
| `src/model/tags.ts` | 124 | 124 | - | 8 | 7 | Keep |  |
| `src/model/thumbnailLayout.test.ts` | 47 | 47 | - | 0 | 0 | Keep |  |
| `src/model/thumbnailLayout.ts` | 57 | 57 | - | 1 | 0 | Keep |  |
| `src/model/thumbnailMode.test.ts` | 41 | 41 | - | 0 | 0 | Keep |  |
| `src/model/thumbnailMode.ts` | 116 | 116 | - | 9 | 6 | Keep |  |
| `src/model/trash.test.ts` | 80 | 80 | - | 0 | 0 | Keep |  |
| `src/modules/app-behavior/lifecycle/LifecycleEvents.tsx` | 123 | 123 | ipc | 1 | 1 | Keep |  |
| `src/modules/app-behavior/lifecycle/actions.ts` | 36 | 36 | - | 4 | 0 | Keep |  |
| `src/modules/app-behavior/updates/UpdateDialog.tsx` | 131 | 131 | - | 1 | 1 | Keep |  |
| `src/modules/app-behavior/updates/UpdateEvents.tsx` | 34 | 34 | no-jsx | 1 | 1 | Keep |  |
| `src/modules/app-behavior/window/WindowControls.tsx` | 42 | 42 | ipc | 2 | 1 | Keep |  |
| `src/modules/app-behavior/window/WindowSwitcher.tsx` | 64 | 64 | ipc | 1 | 1 | Fence | Separate OS windows are After 1.0 (section 7). |
| `src/modules/app-behavior/window/WindowSync.tsx` | 29 | 29 | no-jsx; ipc | 1 | 1 | Review | Multi-window plumbing. Decide together with WindowSwitcher. |
| `src/modules/canvas/context-menu/Flyout.tsx` | 64 | 64 | - | 1 | 0 | Keep |  |
| `src/modules/canvas/context-menu/Heading.tsx` | 10 | 10 | - | 4 | 0 | Keep |  |
| `src/modules/canvas/context-menu/ViewportContextMenu.tsx` | 86 | 86 | - | 1 | 1 | Keep |  |
| `src/modules/canvas/context-menu/menuModel.ts` | 102 | 102 | - | 5 | 0 | Keep |  |
| `src/modules/canvas/context-menu/sections/AddSection.tsx` | 48 | 48 | - | 1 | 0 | Keep |  |
| `src/modules/canvas/context-menu/sections/ArrangeSection.tsx` | 43 | 43 | - | 1 | 0 | Keep |  |
| `src/modules/canvas/context-menu/sections/EditSection.tsx` | 88 | 88 | - | 1 | 0 | Keep |  |
| `src/modules/canvas/context-menu/sections/SpacesSection.tsx` | 87 | 87 | - | 1 | 0 | Keep |  |
| `src/modules/canvas/steps/StepPanel.tsx` | 245 | 245 | split: Snap(97) | 1 | 0 | Fence | Not in the Product Doc. |
| `src/modules/canvas/toolbar/Hotkeys.tsx` | 156 | 156 | no-jsx; ipc | 1 | 1 | Keep |  |
| `src/modules/canvas/toolbar/Toolbar.tsx` | 409 | 409 | over 250; split: BrushPresets(68), BrushOptions(112), EraserOptions(56) | 1 | 1 | Keep |  |
| `src/modules/content/import/ImportDialogs.tsx` | 74 | 74 | - | 1 | 1 | Keep |  |
| `src/modules/content/import/UrlImportDialog.tsx` | 70 | 70 | split: UrlForm(60) | 1 | 1 | Fence | URL import is not in the Product Doc. |
| `src/modules/content/library/ImagePicker.tsx` | 141 | 141 | split: Picker(119); ipc | 1 | 1 | Keep |  |
| `src/modules/editing/actions.ts` | 28 | 28 | - | 13 | 0 | Keep |  |
| `src/modules/editing/batch-rename/BatchRenameDialog.tsx` | 133 | 133 | split: Body(92) | 1 | 1 | Fence | Not in the Product Doc. |
| `src/modules/editing/clipboard/ClipboardShortcuts.tsx` | 97 | 97 | no-jsx; ipc | 1 | 1 | Keep |  |
| `src/modules/editing/clipboard/clipboardActions.ts` | 183 | 183 | - | 1 | 0 | Keep |  |
| `src/modules/editing/clipboard/pasteLayout.ts` | 39 | 39 | - | 1 | 0 | Keep |  |
| `src/modules/editing/selection/actionHelpers.ts` | 29 | 29 | - | 6 | 0 | Keep |  |
| `src/modules/editing/transform/transform.ts` | 66 | 66 | - | 2 | 0 | Keep |  |
| `src/modules/first-use/dashboard/BackgroundMenu.tsx` | 126 | 126 | - | 1 | 0 | Fence | Dashboard backgrounds are not in the Product Doc. |
| `src/modules/first-use/dashboard/Dashboard.tsx` | 59 | 59 | - | 1 | 1 | Keep |  |
| `src/modules/first-use/dashboard/DashboardBackdrop.tsx` | 55 | 55 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/KindIcon.tsx` | 25 | 25 | - | 2 | 0 | Keep |  |
| `src/modules/first-use/dashboard/NewProjectDialog.tsx` | 64 | 64 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/ProjectCard.tsx` | 105 | 105 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/ProjectEditor.tsx` | 118 | 118 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/ProjectStatLine.tsx` | 25 | 25 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/ProjectsSection.tsx` | 87 | 87 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/dashboardStats.test.ts` | 24 | 24 | - | 0 | 0 | Keep |  |
| `src/modules/first-use/dashboard/dashboardStats.ts` | 77 | 77 | - | 5 | 0 | Keep |  |
| `src/modules/first-use/dashboard/projectActions.ts` | 17 | 17 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/useDashboardEscape.ts` | 18 | 18 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/dashboard/useProjectSummaries.ts` | 10 | 10 | - | 1 | 0 | Keep |  |
| `src/modules/first-use/wizard/FirstRunSetup.tsx` | 452 | 452 | over 250; split: Progress(48), Welcome(325); ipc | 1 | 1 | Keep |  |
| `src/modules/navigation/breadcrumbs/Breadcrumbs.tsx` | 89 | 89 | - | 1 | 1 | Keep |  |
| `src/modules/navigation/linked/navigateActions.ts` | 55 | 55 | - | 1 | 0 | Keep |  |
| `src/modules/navigation/tree/ExpandToSelection.tsx` | 21 | 21 | - | 1 | 1 | Keep |  |
| `src/modules/navigation/tree/TreeMenu.tsx` | 212 | 212 | - | 1 | 0 | Keep |  |
| `src/modules/navigation/tree/TreeNode.tsx` | 236 | 236 | - | 1 | 0 | Keep |  |
| `src/modules/navigation/tree/TreePanel.tsx` | 207 | 207 | - | 1 | 1 | Keep |  |
| `src/modules/navigation/tree/TreeRenameInput.tsx` | 33 | 33 | - | 1 | 0 | Keep |  |
| `src/modules/navigation/tree/dragFeedback.ts` | 84 | 84 | - | 1 | 0 | Keep |  |
| `src/modules/navigation/tree/treeActions.ts` | 136 | 136 | - | 2 | 0 | Keep |  |
| `src/modules/navigation/tree/types.ts` | 15 | 15 | - | 3 | 0 | Keep |  |
| `src/modules/organization/auto-layout/ArrangePanel.tsx` | 40 | 40 | - | 1 | 0 | Keep |  |
| `src/modules/organization/search/SearchBar.tsx` | 140 | 140 | - | 1 | 1 | Keep |  |
| `src/modules/organization/spaces/arrangeSelection.ts` | 16 | 16 | - | 1 | 0 | Keep |  |
| `src/modules/organization/spaces/removeFromSpace.ts` | 43 | 43 | - | 1 | 0 | Keep |  |
| `src/modules/organization/spaces/spaceActions.ts` | 4 | 4 | - | 1 | 0 | Keep |  |
| `src/modules/organization/spaces/spaceRules.test.ts` | 26 | 26 | - | 0 | 0 | Keep |  |
| `src/modules/organization/spaces/spaceRules.ts` | 41 | 41 | - | 2 | 0 | Keep |  |
| `src/modules/organization/spaces/transformSelection.ts` | 52 | 52 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/appearance/IconAccentSync.tsx` | 49 | 49 | no-jsx | 1 | 0 | Keep |  |
| `src/modules/personalization/appearance/LookSync.tsx` | 24 | 24 | no-jsx | 1 | 0 | Keep |  |
| `src/modules/personalization/appearance/PlainColorsIndicator.tsx` | 23 | 23 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/changelog/ChangelogDialog.tsx` | 31 | 31 | - | 1 | 1 | Keep |  |
| `src/modules/personalization/changelog/ChangelogView.tsx` | 137 | 137 | - | 1 | 0 | Review | Check for inline parsing that duplicates model/changelog.ts. |
| `src/modules/personalization/changelog/changelogStore.ts` | 15 | 15 | - | 4 | 1 | Keep |  |
| `src/modules/personalization/notices/Notices.tsx` | 63 | 63 | - | 2 | 1 | Keep |  |
| `src/modules/personalization/quick-actions/QuickSlotPicker.tsx` | 360 | 360 | over 250 | 1 | 0 | Keep |  |
| `src/modules/personalization/quick-actions/RadialMenu.tsx` | 247 | 247 | - | 1 | 1 | Keep |  |
| `src/modules/personalization/quick-actions/RadialOptions.tsx` | 79 | 79 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/quick-actions/quickSlotModel.tsx` | 199 | 199 | - | 2 | 0 | Keep |  |
| `src/modules/personalization/quick-actions/runQuickSlot.ts` | 85 | 85 | - | 2 | 0 | Keep |  |
| `src/modules/personalization/settings/SettingRow.tsx` | 35 | 35 | - | 10 | 0 | Keep |  |
| `src/modules/personalization/settings/SettingsButton.tsx` | 37 | 37 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/SettingsPage.tsx` | 257 | 257 | over 250 | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/SettingsSearch.tsx` | 46 | 46 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/SettingsSync.tsx` | 34 | 34 | no-jsx | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/Subsection.tsx` | 20 | 20 | - | 9 | 0 | Keep |  |
| `src/modules/personalization/settings/index.ts` | 9 | 9 | - | 3 | 3 | Keep |  |
| `src/modules/personalization/settings/matching.ts` | 26 | 26 | - | 3 | 0 | Keep |  |
| `src/modules/personalization/settings/pageStore.ts` | 27 | 27 | - | 9 | 1 | Keep |  |
| `src/modules/personalization/settings/sections/AboutSection.tsx` | 37 | 37 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/AppearanceSection.tsx` | 357 | 357 | over 250 | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/DiagnosticsSection.tsx` | 43 | 43 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/GeneralSection.tsx` | 115 | 115 | ipc | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/LibrarySection.tsx` | 128 | 128 | ipc | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/NoticesSection.tsx` | 59 | 59 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/ProfileSection.tsx` | 46 | 46 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/ShortcutsSection.tsx` | 193 | 193 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/TagManagerSection.tsx` | 197 | 197 | split: CreateTag(47), TagRow(100) | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/sections/WorkspaceSection.tsx` | 132 | 132 | - | 1 | 0 | Keep |  |
| `src/modules/personalization/settings/types.ts` | 3 | 3 | - | 2 | 0 | Keep |  |
| `src/modules/personalization/shortcuts/ShortcutCaptureDialog.tsx` | 228 | 228 | split: Capture(173) | 1 | 0 | Keep |  |
| `src/modules/safety/backup/BackupEvents.tsx` | 81 | 81 | no-jsx; ipc | 1 | 1 | Keep |  |
| `src/modules/safety/backup/BackupLimits.tsx` | 47 | 47 | - | 1 | 0 | Keep |  |
| `src/modules/safety/backup/BackupManagerDialog.tsx` | 606 | 606 | over 250; ipc | 1 | 1 | Keep |  |
| `src/modules/safety/backup/BackupMeter.tsx` | 38 | 38 | - | 1 | 1 | Keep |  |
| `src/modules/safety/backup/restore.ts` | 126 | 126 | - | 2 | 0 | Keep |  |
| `src/modules/safety/backup/sizes.ts` | 7 | 7 | - | 1 | 0 | Keep |  |
| `src/modules/safety/project-files/projectFiles.ts` | 88 | 88 | - | 5 | 0 | Keep |  |
| `src/modules/safety/storage/StorageBar.tsx` | 32 | 32 | - | 2 | 0 | Keep |  |
| `src/modules/safety/storage/StorageOverview.tsx` | 39 | 39 | ipc | 1 | 0 | Keep |  |
| `src/modules/safety/storage/StorageSummary.tsx` | 44 | 44 | split: StorageList(20) | 2 | 0 | Keep |  |
| `src/modules/safety/storage/StorageSwatch.tsx` | 40 | 40 | - | 2 | 0 | Keep |  |
| `src/modules/safety/storage/kinds.ts` | 28 | 28 | - | 4 | 0 | Keep |  |
| `src/modules/safety/storage/trash.ts` | 38 | 38 | - | 1 | 0 | Keep |  |
| `src/modules/safety/storage/useFootprint.ts` | 32 | 32 | - | 3 | 0 | Keep |  |
| `src/modules/safety/storage/useStorage.ts` | 68 | 68 | - | 3 | 0 | Keep |  |
| `src/modules/safety/storage/useUnused.ts` | 29 | 29 | - | 1 | 0 | Keep |  |
| `src/modules/safety/trash/DeleteShortcut.tsx` | 59 | 59 | no-jsx | 1 | 1 | Keep |  |
| `src/modules/safety/trash/TrashButton.tsx` | 27 | 27 | - | 1 | 1 | Keep |  |
| `src/modules/safety/trash/TrashDialog.tsx` | 133 | 133 | - | 1 | 1 | Keep |  |
| `src/modules/safety/trash/deleteActions.ts` | 82 | 82 | - | 1 | 0 | Keep |  |
| `src/modules/safety/trash/moveContentsOut.ts` | 22 | 22 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/DetailsPanel.tsx` | 36 | 36 | - | 2 | 1 | Keep |  |
| `src/modules/workspaces/details/Developer.tsx` | 34 | 34 | - | 2 | 0 | Fence | Imported by ItemDetails. Move as-is. |
| `src/modules/workspaces/details/MultiDetails.tsx` | 81 | 81 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/annotation/DrawingFields.tsx` | 51 | 51 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/annotation/TextBoxSection.tsx` | 45 | 45 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/annotation/TextFields.tsx` | 40 | 40 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/annotation/TypographySection.tsx` | 139 | 139 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/annotation/annotationEdits.test.ts` | 45 | 45 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/annotation/annotationEdits.ts` | 25 | 25 | - | 2 | 0 | Keep |  |
| `src/modules/workspaces/details/annotation/annotationShared.ts` | 8 | 8 | - | 4 | 0 | Keep |  |
| `src/modules/workspaces/details/developerRows.ts` | 61 | 61 | - | 1 | 0 | Fence | Goes with Developer. |
| `src/modules/workspaces/details/fields/ColorField.tsx` | 58 | 58 | - | 4 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/ColorPicker.tsx` | 38 | 38 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/CoverField.tsx` | 61 | 61 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/HexInput.tsx` | 44 | 44 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/ThumbnailField.tsx` | 106 | 106 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/TitleField.tsx` | 30 | 30 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/colorPresets.ts` | 13 | 13 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/hexEdit.test.ts` | 30 | 30 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/hexEdit.ts` | 15 | 15 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/useCommitOnRelease.test.ts` | 29 | 29 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/fields/useCommitOnRelease.ts` | 41 | 41 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/index.ts` | 2 | 2 | - | 0 | 0 | Keep | Unused barrel. DetailsPanelHost should import from it (R2). |
| `src/modules/workspaces/details/item/ItemActions.tsx` | 117 | 117 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/item/ItemDetails.test.tsx` | 142 | 142 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/item/ItemDetails.tsx` | 143 | 143 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/item/ItemInfo.tsx` | 58 | 58 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/item/KindHeader.tsx` | 30 | 30 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/item/LinkedNotice.tsx` | 72 | 72 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/item/itemKind.test.ts` | 16 | 16 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/item/itemKind.ts` | 20 | 20 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/item/itemTypes.ts` | 7 | 7 | - | 6 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/HideInTreeToggle.tsx` | 23 | 23 | - | 1 | 0 | Fence | Not in the Product Doc. Rust set_hide_in_tree is live. |
| `src/modules/workspaces/details/sections/ImageAdjust.tsx` | 77 | 77 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/ImportedFrom.tsx` | 73 | 73 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/NumberField.tsx` | 54 | 54 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/SpaceAppearance.tsx` | 45 | 45 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/TagRow.tsx` | 57 | 57 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/TagsSection.tsx` | 113 | 113 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/TransformSection.tsx` | 133 | 133 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/cropMath.test.ts` | 37 | 37 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/cropMath.ts` | 52 | 52 | - | 2 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/resizeRect.test.ts` | 28 | 28 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/resizeRect.ts` | 23 | 23 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/suggestTags.test.ts` | 22 | 22 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/suggestTags.ts` | 18 | 18 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/details/sections/tagStyles.ts` | 3 | 3 | - | 2 | 0 | Keep |  |
| `src/modules/workspaces/dock/AddToDock.tsx` | 121 | 121 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/TabOverflow.tsx` | 98 | 98 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/collapse/applyCollapse.ts` | 69 | 69 | - | 4 | 0 | Keep |  |
| `src/modules/workspaces/dock/collapse/collapseConstants.ts` | 9 | 9 | - | 3 | 0 | Keep |  |
| `src/modules/workspaces/dock/collapse/collapseStore.ts` | 67 | 67 | - | 9 | 0 | Keep |  |
| `src/modules/workspaces/dock/collapse/gridPlan.test.ts` | 67 | 67 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/dock/collapse/gridPlan.ts` | 67 | 67 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/collapse/useGroupCollapsed.ts` | 14 | 14 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/defaultLayout.ts` | 25 | 25 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/dockAccess.ts` | 13 | 13 | - | 2 | 0 | Keep |  |
| `src/modules/workspaces/dock/dockConfig.ts` | 15 | 15 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/useAppDock.ts` | 156 | 156 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/useDockMaximize.ts` | 37 | 37 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/dock/useHiddenTabs.ts` | 57 | 57 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/focus/FocusButton.tsx` | 38 | 38 | - | 1 | 1 | Keep |  |
| `src/modules/workspaces/index.ts` | 37 | 37 | - | 12 | 4 | Keep |  |
| `src/modules/workspaces/layouts/LayoutRow.tsx` | 80 | 80 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/layouts/LayoutsMenu.tsx` | 169 | 169 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/layouts/SaveLayoutForm.tsx` | 46 | 46 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/layouts/SavedLayouts.tsx` | 120 | 120 | split: LayoutRow(87) | 1 | 0 | Keep |  |
| `src/modules/workspaces/layouts/layoutSignature.ts` | 10 | 10 | - | 2 | 0 | Keep |  |
| `src/modules/workspaces/layouts/layoutState.ts` | 6 | 6 | - | 3 | 0 | Keep |  |
| `src/modules/workspaces/layouts/layoutsStore.ts` | 180 | 180 | - | 6 | 0 | Keep |  |
| `src/modules/workspaces/layouts/normalizeLayout.test.ts` | 31 | 31 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/layouts/normalizeLayout.ts` | 21 | 21 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/layouts/parseLayouts.ts` | 62 | 62 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/layouts/resetLayout.ts` | 14 | 14 | - | 3 | 0 | Keep |  |
| `src/modules/workspaces/layouts/types.ts` | 9 | 9 | - | 3 | 0 | Keep |  |
| `src/modules/workspaces/panels/FollowingCanvas.tsx` | 33 | 33 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/panels/HeaderActions.tsx` | 114 | 114 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/panels/PanelTab.tsx` | 63 | 63 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/panels/PanelsMenu.tsx` | 137 | 137 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/panels/layoutPersistence.ts` | 17 | 17 | - | 2 | 0 | Keep |  |
| `src/modules/workspaces/panels/panelActions.test.ts` | 15 | 15 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/panels/panelActions.tsx` | 119 | 119 | no-jsx | 5 | 0 | Keep |  |
| `src/modules/workspaces/panels/panelDefs.tsx` | 43 | 43 | - | 8 | 0 | Keep |  |
| `src/modules/workspaces/ui.ts` | 6 | 6 | - | 4 | 4 | Keep |  |
| `src/modules/workspaces/viewports/newProject.ts` | 10 | 10 | - | 1 | 0 | Keep |  |
| `src/modules/workspaces/viewports/openViewport.ts` | 14 | 14 | - | 2 | 0 | Keep |  |
| `src/modules/workspaces/viewports/pathToSpace.test.ts` | 24 | 24 | - | 0 | 0 | Keep |  |
| `src/modules/workspaces/viewports/pathToSpace.ts` | 20 | 20 | - | 1 | 0 | Keep |  |
| `src/stores/assets.ts` | 44 | 44 | - | 12 | 10 | Keep |  |
| `src/stores/backupUi.test.ts` | 116 | 116 | - | 0 | 0 | Keep |  |
| `src/stores/backupUi.ts` | 96 | 96 | - | 8 | 8 | Keep |  |
| `src/stores/batchRename.ts` | 17 | 17 | - | 2 | 2 | Fence | Goes with BatchRenameDialog. |
| `src/stores/brush.ts` | 154 | 154 | - | 9 | 9 | Keep |  |
| `src/stores/canvas.ts` | 116 | 116 | - | 18 | 18 | Keep |  |
| `src/stores/canvasHandles.ts` | 23 | 23 | - | 2 | 2 | Keep |  |
| `src/stores/clipboard.ts` | 18 | 18 | - | 5 | 5 | Keep |  |
| `src/stores/confirm.ts` | 25 | 25 | - | 10 | 10 | Keep |  |
| `src/stores/cursor.ts` | 6 | 6 | - | 4 | 4 | Keep |  |
| `src/stores/dashboard.ts` | 65 | 65 | - | 22 | 22 | Keep |  |
| `src/stores/dashboardBg.ts` | 49 | 49 | - | 2 | 2 | Fence | Goes with BackgroundMenu. |
| `src/stores/eraser.ts` | 36 | 36 | - | 4 | 4 | Keep |  |
| `src/stores/erasing.ts` | 8 | 8 | - | 3 | 3 | Keep |  |
| `src/stores/feed.ts` | 82 | 82 | - | 22 | 17 | Keep |  |
| `src/stores/filter.ts` | 103 | 103 | - | 5 | 5 | Keep |  |
| `src/stores/focus.ts` | 84 | 84 | - | 6 | 5 | Keep |  |
| `src/stores/iconPalette.ts` | 71 | 71 | - | 1 | 1 | Keep |  |
| `src/stores/imagePicker.ts` | 31 | 31 | - | 3 | 2 | Keep |  |
| `src/stores/importUi.ts` | 12 | 12 | - | 2 | 2 | Keep |  |
| `src/stores/library.test.ts` | 115 | 115 | - | 0 | 0 | Keep |  |
| `src/stores/library.ts` | 314 | 314 | - | 68 | 67 | Keep |  |
| `src/stores/libraryQueue.ts` | 29 | 29 | - | 2 | 0 | Keep |  |
| `src/stores/libraryRunner.ts` | 122 | 122 | - | 1 | 0 | Keep |  |
| `src/stores/libraryTypes.ts` | 130 | 130 | - | 2 | 0 | Keep |  |
| `src/stores/look.ts` | 25 | 25 | - | 4 | 4 | Keep |  |
| `src/stores/navigation.ts` | 41 | 41 | - | 11 | 11 | Keep |  |
| `src/stores/persisted.ts` | 63 | 63 | - | 14 | 5 | Keep |  |
| `src/stores/plainColors.ts` | 21 | 21 | - | 7 | 7 | Keep |  |
| `src/stores/quickSlots.ts` | 116 | 116 | - | 5 | 5 | Keep |  |
| `src/stores/radial.ts` | 142 | 142 | - | 4 | 4 | Keep |  |
| `src/stores/selection.ts` | 24 | 24 | - | 24 | 23 | Keep |  |
| `src/stores/session.ts` | 131 | 131 | - | 5 | 5 | Keep |  |
| `src/stores/settings.ts` | 94 | 94 | - | 25 | 23 | Keep |  |
| `src/stores/shortcuts.ts` | 142 | 142 | - | 13 | 12 | Keep |  |
| `src/stores/steps.ts` | 28 | 28 | - | 3 | 3 | Fence | Goes with StepPanel. |
| `src/stores/tool.ts` | 27 | 27 | - | 5 | 4 | Keep |  |
| `src/stores/trashUi.ts` | 16 | 16 | - | 3 | 3 | Keep |  |
| `src/stores/tree.ts` | 81 | 81 | - | 3 | 3 | Keep |  |
| `src/stores/updates.ts` | 141 | 141 | - | 5 | 5 | Keep |  |
| `src/stores/urlImport.ts` | 14 | 14 | - | 2 | 2 | Fence | Goes with UrlImportDialog. |
| `src/test-setup.ts` | 6 | 6 | - | 0 | 0 | Keep |  |
| `src/vite-env.d.ts` | 2 | 2 | - | 0 | 0 | Keep |  |
