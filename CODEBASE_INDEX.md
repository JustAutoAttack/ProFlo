# Codebase Index

_Generated 2026-12-21T12:18:42.131Z: 468 files, 1401 internal imports._

> Regenerate: `node scripts/index-codebase.mjs`

## app (shell/status) (20 files, 599 LOC)

### `src/app`

- **`App.tsx`** (20 LOC)
- **`AppShell.tsx`** (47 LOC)
  - exports: `AppShell`
- **`GlobalOverlays.tsx`** (28 LOC)
  - exports: `GlobalOverlays`
- **`platform.ts`** (2 LOC)
  - exports: `isMac`
- **`RootLayout.tsx`** (35 LOC)
  - exports: `RootLayout`

### `src/app/header`

- **`AppHeader.tsx`** (125 LOC)
  - exports: `AppHeader`
- **`HeaderTitle.tsx`** (36 LOC)
  - exports: `HeaderTitle`

### `src/app/hooks`

- **`useProjectGuard.ts`** (33 LOC)
  - exports: `useProjectGuard`

### `src/app/status`

- **`clockFormat.test.ts`** (35 LOC)
- **`clockFormat.ts`** (16 LOC)
  - exports: `timeOptions`
- **`StatusBar.tsx`** (19 LOC)
  - exports: `StatusBar`
- **`StatusClock.tsx`** (36 LOC)
  - exports: `StatusClock`
- **`UpdatePill.tsx`** (20 LOC)
  - exports: `UpdatePill`
- **`useSystemHour24.ts`** (21 LOC)
  - exports: `useSystemHour24`

### `src/app/sync`

- **`PersistSync.tsx`** (16 LOC)
  - exports: `PersistSync`

### `src/app/workspace`

- **`AppDock.tsx`** (37 LOC)
  - exports: `AppDock`
- **`CanvasPanel.tsx`** (33 LOC)
  - exports: `CanvasPanel`
- **`components.ts`** (14 LOC)
  - exports: `COMPONENTS`, `DEFAULT_TAB`, `TAB_COMPONENTS`
- **`DetailsPanelHost.tsx`** (10 LOC)
  - exports: `DetailsPanelHost`
- **`LibraryPanel.tsx`** (16 LOC)
  - exports: `LibraryPanel`

## components (shared UI) (15 files, 593 LOC)

### `src/components`

- **`active.ts`** (3 LOC)
  - Look of a toggled-on control: the accent color, quiet but unmistakable.
  - exports: `ACTIVE`
- **`Check.tsx`** (33 LOC)
  - exports: `Check`
- **`ColorCircle.tsx`** (21 LOC)
  - The one color picker: a circle. Every color choice in the app uses this.
  - exports: `ColorCircle`
- **`ConfirmDialog.tsx`** (74 LOC)
  - exports: `ConfirmDialog`
- **`Label.tsx`** (7 LOC)
  - exports: `Label`
- **`Line.tsx`** (16 LOC)
  - exports: `Line`
- **`MenuItem.tsx`** (29 LOC)
  - exports: `MenuItem`
- **`MenuSeparator.tsx`** (3 LOC)
  - exports: `MenuSeparator`
- **`NumField.tsx`** (47 LOC)
  - exports: `NumField`
- **`Row.tsx`** (8 LOC)
  - exports: `Row`
- **`Section.tsx`** (41 LOC)
  - exports: `Section`
- **`Switch.tsx`** (31 LOC)
  - An on/off switch.
  - exports: `Switch`

### `src/components/ui`

- **`button.tsx`** (58 LOC)
  - exports: `Button`, `buttonVariants`
- **`dialog.tsx`** (157 LOC)
  - exports: `Dialog`, `DialogClose`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogOverlay`, `DialogPortal`, `DialogTitle`, `DialogTrigger`
- **`tooltip.tsx`** (65 LOC)
  - exports: `Tooltip`, `TooltipContent`, `TooltipProvider`, `TooltipTrigger`

## engine (81 files, 5937 LOC)

### `src/engine/camera`

- **`camera.test.ts`** (24 LOC)
- **`camera.ts`** (46 LOC)
  - exports: `Camera`, `MAX_ZOOM`, `MIN_ZOOM`, `Point`, `pan`, `screenToWorld`, `worldToScreen`, `zoomAt`
- **`glide.ts`** (34 LOC)
  - exports: `glide`, `glideDuration`
- **`nav.ts`** (54 LOC)
  - exports: `Nav`, `currentSpace`, `homeCameraFor`, `isClose`, `restoreNav`, `validChain`, `validPath`
- **`rebase.test.ts`** (95 LOC)
- **`rebase.ts`** (93 LOC)
  - exports: `Affine`, `Size`, `coverRect`, `coversViewport`, `easeInOut`, `fitRect`, `interpolateCamera`, `rebaseIn`, `rebaseOut`
- **`unfold.test.ts`** (120 LOC)
- **`unfold.ts`** (122 LOC)
  - exports: `applyAffine`, `fitAffine`, `homeCamera`, `lerpRect`, `realAffine`, `thumbAffine`, `unfoldAmount`, `visibleRect`
- **`zoomLimits.ts`** (27 LOC)
  - exports: `INNER_FLOOR`, `MAX_REL_ZOOM`, `ROOT_FLOOR`, `zoomBaseFor`, `zoomFloorFor`

### `src/engine/canvas`

- **`Canvas.tsx`** (62 LOC)
  - exports: `Canvas`

### `src/engine/geometry`

- **`constants.ts`** (4 LOC)
  - exports: `MIN_ITEM`, `ROTATE_KNOB_PX`, `ROTATE_SNAP`, `ROTATE_STEM_PX`
- **`drawing.ts`** (60 LOC)
  - exports: `drawingHit`
- **`items.ts`** (171 LOC)
  - exports: `HANDLES`, `HANDLE_PX`, `HandleId`, `MIN_SIZE`, `handlePoint`, `hitHandle`, `hitItem`, `overlaps`, `rectFromPoints`, `resizeRect`, `sameRect`, `toItemFrame`, `visibleHandles`
- **`rotate.test.ts`** (43 LOC)
- **`rotate.ts`** (34 LOC)
  - exports: `hitRotateKnob`, `itemCenter`, `unturn`

### `src/engine/scene`

- **`carry.ts`** (4 LOC)
  - exports: `Carry`
- **`computeScene.ts`** (113 LOC)
  - exports: `Scene`, `SceneInput`, `computeScene`
- **`defaultColors.ts`** (25 LOC)
  - exports: `useDefaultColors`
- **`itemQueries.ts`** (37 LOC)
  - exports: `findItem`, `withGroups`
- **`renderContext.ts`** (28 LOC)
  - exports: `RenderContext`, `isOffScreen`, `toScreen`
- **`spaceStyle.ts`** (68 LOC)
  - exports: `GRID_CELL`, `GRID_DENSITY`, `MIN_GRID_PX`, `canvasColor`, `fitGridCell`, `frameBorderColor`, `gridColor`, `gridImage`, `gridScale`, `titleColor`

### `src/engine/scene/background`

- **`GridLines.tsx`** (222 LOC)
  - exports: `FrameGrid`, `GridSteps`, `ScreenGrid`, `gridPath`, `gridSteps`

### `src/engine/scene/objects`

- **`ObjectName.tsx`** (40 LOC)
  - exports: `ObjectName`
- **`SpaceItems.tsx`** (118 LOC)
  - exports: `SpaceItems`

### `src/engine/scene/objects/drawing`

- **`DrawingObject.tsx`** (42 LOC)
  - exports: `DrawingObject`

### `src/engine/scene/objects/image`

- **`imageLibrary.ts`** (139 LOC)
  - exports: `useImageVariants`, `usePreviewProgress`
- **`imageNamesContext.ts`** (4 LOC)
  - exports: `ImageNamesContext`
- **`ImageObject.tsx`** (126 LOC)
  - exports: `ImageObject`
- **`imageVariants.test.ts`** (23 LOC)
- **`imageVariants.ts`** (17 LOC)
  - exports: `pickVariant`

### `src/engine/scene/objects/space`

- **`CoverImage.tsx`** (38 LOC)
  - exports: `CoverImage`
- **`Mosaic.tsx`** (46 LOC)
  - exports: `Mosaic`
- **`SpaceFrame.tsx`** (176 LOC)
  - exports: `SpaceFrame`

### `src/engine/scene/objects/text`

- **`fitText.ts`** (93 LOC)
  - exports: `fitFontSize`
- **`TextEditor.tsx`** (112 LOC)
  - exports: `TextEditor`
- **`TextObject.tsx`** (49 LOC)
  - exports: `TextObject`

### `src/engine/scene/overlays`

- **`CarryGhost.tsx`** (45 LOC)
  - exports: `CarryGhost`
- **`constants.ts`** (3 LOC)
  - exports: `GROUP_COLOR`, `LINK_COLOR`, `SELECT_DEFAULT`
- **`DashedRect.tsx`** (50 LOC)
  - exports: `DashedRect`
- **`DrawingHighlight.tsx`** (49 LOC)
  - exports: `DrawingHighlight`
- **`EraseHighlights.tsx`** (42 LOC)
  - exports: `EraseHighlights`
- **`gradientBorder.ts`** (20 LOC)
  - exports: `gradientBorder`
- **`GroupOutlines.tsx`** (42 LOC)
  - exports: `GroupOutlines`
- **`HoverHighlight.tsx`** (25 LOC)
  - exports: `HoverHighlight`
- **`LinkBadges.tsx`** (58 LOC)
  - exports: `LinkBadges`
- **`LiveStroke.tsx`** (29 LOC)
  - exports: `LiveStroke`
- **`SelectionHandles.tsx`** (79 LOC)
  - exports: `SelectionHandles`
- **`SelectionOutlines.tsx`** (42 LOC)
  - exports: `SelectionOutlines`

### `src/engine/viewport`

- **`baseTypes.ts`** (12 LOC)
  - exports: `ViewportBase`, `ViewportCore`, `ViewportInteraction`, `ViewportSelection`
- **`constants.ts`** (6 LOC)
  - exports: `EXIT_PADDING`, `EXIT_PRESSURE`, `HOVER_ENTER_MS`, `PRESSURE_RESET_MS`, `TRANSITION_LOCK_MS`, `ZOOM_STEP`
- **`controller.ts`** (15 LOC)
  - exports: `ViewportController`
- **`interactionTypes.ts`** (27 LOC)
  - exports: `DragState`, `Menu`, `Renaming`
- **`slots.ts`** (28 LOC)
  - exports: `ContextMenuProps`, `ViewportSlots`
- **`useViewport.ts`** (126 LOC)
  - exports: `useViewport`
- **`Viewport.tsx`** (318 LOC)
  - exports: `Viewport`

### `src/engine/viewport/hooks`

- **`useCanvasHandle.ts`** (38 LOC)
  - exports: `useCanvasHandle`
- **`useCarryInto.ts`** (89 LOC)
  - exports: `useCarryInto`
- **`useInteractionState.ts`** (99 LOC)
  - exports: `useInteractionState`
- **`useModifierKeys.ts`** (34 LOC)
  - exports: `useModifierKeys`
- **`useSelectionColor.ts`** (23 LOC)
  - exports: `useSelectionColor`
- **`useViewportActions.ts`** (135 LOC)
  - exports: `useViewportActions`
- **`useViewportKeys.ts`** (159 LOC)
  - exports: `useViewportKeys`
- **`useViewportSelection.ts`** (19 LOC)
  - exports: `useViewportSelection`

### `src/engine/viewport/import`

- **`imagePaste.ts`** (14 LOC)
  - exports: `pasteImagePaths`, `setImagePaste`
- **`useImageImport.ts`** (342 LOC)
  - exports: `useImageImport`

### `src/engine/viewport/navigation`

- **`useNavigationSync.ts`** (119 LOC)
  - exports: `useNavigationSync`
- **`useWheel.ts`** (48 LOC)
  - exports: `useWheel`
- **`useZoomNavigation.ts`** (311 LOC)
  - exports: `useZoomNavigation`

### `src/engine/viewport/pointer`

- **`clickHandlers.ts`** (64 LOC)
  - exports: `onContextMenu`, `onDoubleClick`
- **`endPointer.ts`** (133 LOC)
  - exports: `endPointer`
- **`fromOverlay.ts`** (4 LOC)
  - True when the event started inside a panel drawn over the canvas.
  - exports: `fromOverlay`
- **`onPointerDown.ts`** (173 LOC)
  - exports: `onPointerDown`
- **`onPointerMove.ts`** (171 LOC)
  - exports: `onPointerMove`

### `src/engine/viewport/tools`

- **`brushTool.ts`** (47 LOC)
  - exports: `finishStroke`
- **`eraserTool.ts`** (49 LOC)
  - exports: `eraseAt`
- **`mouseShortcuts.ts`** (70 LOC)
  - exports: `executeMouseShortcut`

### `src/engine/viewport/ui`

- **`EraserCursor.tsx`** (47 LOC)
  - exports: `EraserCursor`
- **`MarqueeRect.tsx`** (16 LOC)
  - exports: `MarqueeRect`
- **`RenameInput.tsx`** (43 LOC)
  - exports: `RenameInput`
- **`TextEditOverlay.tsx`** (27 LOC)
  - exports: `TextEditOverlay`
- **`ZoomPanel.tsx`** (138 LOC)
  - exports: `ZoomPanel`

## ipc (Tauri bridge) (16 files, 728 LOC)

### `src/ipc`

- **`app.ts`** (18 LOC)
  - exports: `getAppVersion`, `getDataFolder`, `openDataFolder`, `systemHour24`
- **`assets.ts`** (128 LOC)
  - exports: `addLibraryImages`, `clearCover`, `clearSystemClipboard`, `expandDrop`, `imageVariant`, `importImages`, `importUrl`, `listAssets`, `onFilesDropped`, `pickFolder`, `pickImages`, `readClipboardImages`, `scanFolder`, `setCover`, `stageDrop`
- **`backup.ts`** (134 LOC)
  - exports: `BackupPreview`, `SaveKind`, `backupNow`, `chooseBackupFolder`, `defaultBackupFolder`, `deleteBackup`, `exportLibrary`, `getBackupStatus`, `inspectBackup`, `listBackups`, `onBackupBlocked`, `onBackupDone`, `onBackupError`, `onBackupFileOpened`, `onBackupProgress`, `onBackupStarted`, `pickBackupFile`, `pinBackup`, `resetAllData`, `restoreBackup`, `revealBackup`, `takePendingOpen`, `verifyBackup`
- **`dashboard.ts`** (43 LOC)
  - exports: `Footprint`, `UnusedContent`, `clearPreviews`, `clearUnusedContent`, `deleteAllContent`, `lastBackupTime`, `libraryFootprint`, `unusedContent`
- **`index.ts`** (2 LOC)
  - exports: `Channel`, `convertFileSrc`, `emit`, `invoke`, `listen`
- **`kv.ts`** (10 LOC)
  - exports: `loadKv`, `saveKv`
- **`library.ts`** (196 LOC)
  - exports: `addTag`, `convertToSpace`, `createContent`, `createImage`, `createProject`, `createSpace`, `createTag`, `deletePlacement`, `deletePlacements`, `deleteProject`, `deleteTag`, `dissolveSpace`, `groupPlacements`, `loadSnapshot`, `movePlacements`, `moveToNewSpace`, `redo`, `removeTag`, `renameObject`, `renameObjects`, `renameTag`, `restackPlacements`, `seedSample`, `setHideInTree`, `setObjectBackground`, `setObjectBorder`, `setObjectData`, `setPlacementCrop`, `setPlacementRect`, `setPlacementRects`, `setPlacementRotation`, `setThumbnail`, `stackPlacements`, `undo`, `ungroupPlacements`
- **`lifecycle.ts`** (31 LOC)
  - exports: `diagnosticsSummary`, `logUiError`, `onTrayCheckUpdates`, `openLogsFolder`, `setRunOnStartup`, `takeTrayNotice`, `takeUncleanExit`
- **`organize.ts`** (27 LOC)
  - exports: `copyPlacements`, `deleteForever`, `emptyTrash`, `linkPlacements`, `restoreFromTrash`
- **`project.ts`** (47 LOC)
  - exports: `ExportSummary`, `ProjectPreview`, `exportProject`, `importProject`, `inspectProject`, `pickProjectFile`, `projectExportSummary`
- **`session.ts`** (10 LOC)
  - exports: `loadSession`, `saveSession`
- **`settings.ts`** (19 LOC)
  - exports: `SavedSettings`, `loadSettings`, `saveSettings`
- **`sync.ts`** (13 LOC)
  - exports: `announceLibraryChanged`, `onLibraryChanged`
- **`updates.ts`** (23 LOC)
  - exports: `DownloadEvent`, `Update`, `checkForUpdate`, `prepareUpdateRestart`, `restartApp`
- **`window.ts`** (9 LOC)
  - exports: `closeWindow`, `minimizeWindow`, `newWindow`, `toggleMaximizeWindow`
- **`windowLabel.ts`** (18 LOC)
  - exports: `IS_MAIN`, `WINDOW_LABEL`, `scoped`

## lib (utils) (6 files, 109 LOC)

### `src/lib`

- **`format.test.ts`** (29 LOC)
- **`format.ts`** (33 LOC)
  - "1.5 KB", "250 MB".
  - exports: `formatBytes`, `plural`, `timeAgo`
- **`parseDraft.test.ts`** (20 LOC)
- **`parseDraft.ts`** (20 LOC)
  - A number rounded to one decimal, as text.
  - exports: `parseDraft`, `show`
- **`utils.test.ts`** (6 LOC)
- **`utils.ts`** (1 LOC)
  - exports: `cn`

## model (domain logic) (53 files, 5090 LOC)

### `src/model`

- **`annotations.ts`** (102 LOC)
  - exports: `DEFAULT_TEXT`, `DrawingData`, `Stroke`, `TextData`, `parseDrawing`, `parseText`, `strokePath`
- **`autoLayout.test.ts`** (73 LOC)
- **`autoLayout.ts`** (125 LOC)
  - exports: `LayoutItem`, `LayoutMode`, `autoLayout`
- **`backupLimits.test.ts`** (139 LOC)
- **`backupLimits.ts`** (119 LOC)
  - exports: `DEFAULT_TARGET_SHARE`, `GB`, `LIMIT_HEADROOM`, `MB`, `Outlook`, `RemovalInput`, `Scale`, `bytesToMb`, `limitOutlook`, `minLimitBytes`, `previewDeletions`, `roundUp`, `sliderFloor`, `sliderScale`, `targetFor`
- **`backupRows.test.ts`** (17 LOC)
- **`backupRows.ts`** (41 LOC)
  - What kind of history entry a row is. Safety copies are made before a restore or
  - exports: `BACKUP_KINDS`, `BackupKind`, `BackupRow`, `KIND_LABEL`, `isSafety`
- **`backupSettings.test.ts`** (122 LOC)
- **`backupStatus.test.ts`** (73 LOC)
- **`backupStatus.ts`** (60 LOC)
  - What the Vault holds against its limits, as the backend reports it.
  - exports: `BackupBlocked`, `BackupStatus`, `MeterState`, `NEAR_LIMIT`, `meterFraction`, `meterState`, `totalBytes`
- **`changelog.test.ts`** (40 LOC)
- **`changelog.ts`** (33 LOC)
  - exports: `ChangelogGroup`, `ChangelogRelease`, `parseChangelog`
- **`color.test.ts`** (59 LOC)
- **`color.ts`** (71 LOC)
  - Turns "#abc", "ABC" or "#AABBCC" into "#aabbcc". Null if it is not a hex color.
  - exports: `gridOn`, `hexToRgb`, `hslToHex`, `isDark`, `luminance`, `mixHex`, `normalizeHex`, `rgbToHex`, `textOn`
- **`derivedSpaceStore.test.ts`** (123 LOC)
- **`deriveSpaceStore.ts`** (190 LOC)
  - exports: `deriveSpaceStore`, `hueFor`
- **`filter.test.ts`** (67 LOC)
- **`filter.ts`** (127 LOC)
  - exports: `EMPTY_FILTER`, `FILTER_KINDS`, `Filter`, `FilterKind`, `FilterResult`, `computeFiltered`, `isFilterActive`
- **`geometry.ts`** (4 LOC)
  - exports: `Camera`, `Point`
- **`hideInTree.test.ts`** (38 LOC)
- **`history.test.ts`** (53 LOC)
- **`history.ts`** (51 LOC)
  - One edit made this session, as the History panel lists it.
  - exports: `EMPTY_HISTORY`, `History`, `HistoryEntry`, `reconcile`, `recordAction`, `stepBack`, `stepForward`, `stepsTo`
- **`iconAccent.test.ts`** (83 LOC)
- **`iconAccent.ts`** (306 LOC)
  - The colors found in the app icon, and the CSS built from them. Pure: no DOM.
  - exports: `IconPalette`, `ctaCss`, `customAccentCss`, `hslToRgb`, `samplePalette`, `toHsl`
- **`library.test.ts`** (85 LOC)
- **`library.ts`** (337 LOC)
  - exports: `Applied`, `Edit`, `Id`, `LibraryObject`, `LibraryState`, `NewNode`, `Pile`, `Placement`, `PlacementMove`, `PlacementRect`, `ROOT_ID`, `Snapshot`, `Tag`, `TagLink`, `appearancesOf`, `applyEdits`, `createdObjectId`, `createdPlacementIds`, `emptyLibrary`, `fromSnapshot`, `isLinkPlacement`, `placementsIn`, `trashId`, `trashedPlacements`
- **`libraryColors.test.ts`** (65 LOC)
- **`notices.test.ts`** (24 LOC)
- **`notices.ts`** (65 LOC)
  - The kinds of notice that can be switched off one by one.
  - exports: `NOTICE_KINDS`, `NOTICE_LABELS`, `NoticeKind`, `ToggleNoticeKind`, `noticeKindFor`
- **`planToLibrary.ts`** (41 LOC)
  - exports: `planToLibrary`
- **`samplePlan.test.ts`** (101 LOC)
- **`samplePlan.ts`** (159 LOC)
  - exports: `DEFAULT_SAMPLE`, `SampleOptions`, `buildSamplePlan`
- **`session.test.ts`** (80 LOC)
- **`session.ts`** (75 LOC)
  - exports: `DEFAULT_SESSION`, `SavedCamera`, `SavedNav`, `Session`, `parseSession`
- **`settings.look.test.ts`** (39 LOC)
- **`settings.test.ts`** (40 LOC)
- **`settings.ts`** (376 LOC)
  - exports: `ACCENTS`, `ALL_SETTINGS_FILED`, `AUTO_BACKUP_KEEP`, `AUTO_BACKUP_MINUTES`, `AccentChoice`, `CLOCK_FORMATS`, `ClockFormat`, `DEFAULT_BACKUP_LIMIT_MB`, `DEFAULT_BACKUP_TARGET_MB`, `DEFAULT_SETTINGS`, `GRID_LEVEL_DEFAULT`, `GRID_LEVEL_MAX`, `GRID_LEVEL_MIN`, `MACHINE_LOCAL_KEYS`, `MAX_BACKUP_KEEP`, `MAX_BACKUP_LIMIT_MB`, `MAX_BACKUP_MINUTES`, `MAX_PROFILE_NAME`, `MIN_BACKUP_KEEP`, `MIN_BACKUP_LIMIT_MB`, `MIN_BACKUP_MINUTES`, `PORTABLE_KEYS`, `Settings`, `THEMES`, `ThemeChoice`, `UNLOCK_KEYS`, `UnlockKey`, `joinSettings`, `parseSettings`, `splitSettings`, `unlockKeyName`
- **`settingsSplit.test.ts`** (102 LOC)
- **`space.ts`** (114 LOC)
  - exports: `ChildSpaceItem`, `Crop`, `DrawingItem`, `ImageAsset`, `ImageItem`, `ImageVariant`, `Rect`, `Space`, `SpaceItem`, `SpaceStore`, `TextItem`, `findChildItem`, `unionRect`
- **`stats.test.ts`** (48 LOC)
- **`stats.ts`** (70 LOC)
  - exports: `Counts`, `Described`, `tally`
- **`storage.test.ts`** (50 LOC)
- **`storage.ts`** (65 LOC)
  - The kinds of thing ProFlo stores on disk, in the order they are drawn.
  - exports: `STORAGE_KINDS`, `StorageBreakdown`, `StorageBytes`, `StorageKind`, `StorageSlice`, `contentStats`, `imagesTotal`, `storageBreakdown`
- **`tags.test.ts`** (73 LOC)
- **`tags.ts`** (123 LOC)
  - exports: `TagState`, `allTags`, `applyTagEdits`, `emptyTags`, `findTagByName`, `tagsFromSnapshot`, `tagsOf`, `usageCount`
- **`thumbnailLayout.test.ts`** (46 LOC)
- **`thumbnailLayout.ts`** (56 LOC)
  - exports: `PackedThumbnail`, `packThumbnail`
- **`thumbnailMode.test.ts`** (40 LOC)
- **`thumbnailMode.ts`** (115 LOC)
  - exports: `THUMB_LAYOUTS`, `ThumbLayout`, `ThumbLayoutChoice`, `ThumbMode`, `ThumbSetting`, `ThumbSource`, `layoutThumbnail`, `parseThumbMode`, `resolveThumbMode`, `setDefaultThumbnail`, `squareMosaic`
- **`trash.test.ts`** (79 LOC)

### `src/model/shortcuts`

- **`blocked.ts`** (89 LOC)
  - Keys and combos that cannot be given to a shortcut. A combo is text like "Mod+Sh
  - exports: `blockedReason`
- **`guards.ts`** (25 LOC)
  - True when the target is somewhere text is typed.
  - exports: `dialogOpen`, `isTyping`, `mouseShortcutBlocked`
- **`registry.ts`** (392 LOC)
  - Every shortcut the user can change, and the ones that are fixed.
  - exports: `CATEGORIES`, `Category`, `DEFAULTS`, `DEFINITIONS`, `FIXED`, `ShortcutId`, `conflictFor`, `eventToCombo`, `formatCombo`, `isCombo`, `modifierLabel`, `modifiersOf`, `mouseEventToCombo`

## module: app-behavior (7 files, 452 LOC)

### `src/modules/app-behavior/lifecycle`

- **`actions.ts`** (35 LOC)
  - exports: `applyRunOnStartup`, `copyDiagnostics`, `showLogs`
- **`LifecycleEvents.tsx`** (122 LOC)
  - exports: `LifecycleEvents`

### `src/modules/app-behavior/updates`

- **`UpdateDialog.tsx`** (130 LOC)
  - exports: `UpdateDialog`
- **`UpdateEvents.tsx`** (33 LOC)
  - exports: `UpdateEvents`

### `src/modules/app-behavior/window`

- **`WindowControls.tsx`** (41 LOC)
  - exports: `WindowControls`
- **`WindowSwitcher.tsx`** (63 LOC)
  - exports: `WindowSwitcher`
- **`WindowSync.tsx`** (28 LOC)
  - exports: `WindowSync`

## module: canvas (11 files, 1328 LOC)

### `src/modules/canvas/context-menu`

- **`Flyout.tsx`** (63 LOC)
  - exports: `Flyout`
- **`Heading.tsx`** (9 LOC)
  - exports: `Heading`
- **`menuModel.ts`** (104 LOC)
  - exports: `MenuContext`, `MenuModel`, `describeMenu`
- **`ViewportContextMenu.tsx`** (85 LOC)
  - exports: `ViewportContextMenu`

### `src/modules/canvas/context-menu/sections`

- **`AddSection.tsx`** (47 LOC)
  - exports: `AddSection`
- **`ArrangeSection.tsx`** (42 LOC)
  - exports: `ArrangeSection`
- **`EditSection.tsx`** (87 LOC)
  - exports: `EditSection`
- **`SpacesSection.tsx`** (84 LOC)
  - exports: `SpacesSection`

### `src/modules/canvas/steps`

- **`StepPanel.tsx`** (244 LOC)
  - exports: `StepPanel`

### `src/modules/canvas/toolbar`

- **`Hotkeys.tsx`** (155 LOC)
  - exports: `Hotkeys`
- **`Toolbar.tsx`** (408 LOC)
  - exports: `Toolbar`

## module: content (3 files, 282 LOC)

### `src/modules/content/import`

- **`ImportDialogs.tsx`** (73 LOC)
  - exports: `ImportDialogs`
- **`UrlImportDialog.tsx`** (69 LOC)
  - exports: `UrlImportDialog`

### `src/modules/content/library`

- **`ImagePicker.tsx`** (140 LOC)
  - exports: `ImagePicker`

## module: editing (7 files, 592 LOC)

### `src/modules/editing/batch-rename`

- **`BatchRenameDialog.tsx`** (132 LOC)
  - exports: `BatchRenameDialog`

### `src/modules/editing/clipboard`

- **`clipboardActions.ts`** (182 LOC)
  - exports: `copySelection`, `cutSelection`, `duplicateSelection`, `duplicateSelectionAsLink`, `pasteAsLink`, `pasteClipboard`
- **`ClipboardShortcuts.tsx`** (96 LOC)
  - exports: `ClipboardShortcuts`
- **`pasteLayout.ts`** (38 LOC)
  - exports: `layoutRight`

### `src/modules/editing/selection`

- **`actionHelpers.ts`** (28 LOC)
  - exports: `Point`, `byStacking`, `items`, `select`, `selectedPlacements`

### `src/modules/editing/transform`

- **`transform.ts`** (65 LOC)
  - exports: `minimumRect`, `resetRotation`, `resetSize`, `stepRotation`
- **`transformSelection.ts`** (51 LOC)
  - exports: `rotateSelection`, `scaleSelection`

## module: first-use (15 files, 1247 LOC)

### `src/modules/first-use/dashboard`

- **`BackgroundMenu.tsx`** (125 LOC)
  - exports: `BackgroundMenu`
- **`Dashboard.tsx`** (58 LOC)
  - exports: `Dashboard`
- **`DashboardBackdrop.tsx`** (54 LOC)
  - exports: `DashboardBackdrop`
- **`dashboardStats.test.ts`** (23 LOC)
- **`dashboardStats.ts`** (76 LOC)
  - exports: `Kind`, `LABELS`, `NO_SIZES`, `ProjectSummary`, `countsFor`, `summarizeProjects`, `totalBytes`, `totalCount`
- **`KindIcon.tsx`** (24 LOC)
  - exports: `KindIcon`
- **`NewProjectDialog.tsx`** (63 LOC)
  - exports: `NewProjectDialog`
- **`projectActions.ts`** (16 LOC)
  - exports: `askDeleteProject`
- **`ProjectCard.tsx`** (104 LOC)
  - exports: `ProjectCard`
- **`ProjectEditor.tsx`** (117 LOC)
  - exports: `ProjectEditor`
- **`ProjectsSection.tsx`** (86 LOC)
  - exports: `ProjectsSection`
- **`ProjectStatLine.tsx`** (24 LOC)
  - exports: `ProjectStatLine`
- **`useDashboardEscape.ts`** (17 LOC)
  - exports: `useDashboardEscape`
- **`useProjectSummaries.ts`** (9 LOC)
  - exports: `useProjectSummaries`

### `src/modules/first-use/wizard`

- **`FirstRunSetup.tsx`** (451 LOC)
  - exports: `FirstRunSetup`

## module: navigation (10 files, 1078 LOC)

### `src/modules/navigation/breadcrumbs`

- **`Breadcrumbs.tsx`** (88 LOC)
  - exports: `Breadcrumbs`

### `src/modules/navigation/linked`

- **`navigateActions.ts`** (54 LOC)
  - exports: `goToOriginal`, `goToPlacement`

### `src/modules/navigation/tree`

- **`dragFeedback.ts`** (83 LOC)
  - exports: `beginDragWatch`, `holds`, `useTreeDragStore`
- **`ExpandToSelection.tsx`** (20 LOC)
  - exports: `ExpandToSelection`
- **`treeActions.ts`** (135 LOC)
  - exports: `expandToSelection`, `goHome`, `isInside`, `moveInto`, `newSpaceRect`
- **`TreeMenu.tsx`** (211 LOC)
  - exports: `TreeMenu`
- **`TreeNode.tsx`** (235 LOC)
  - exports: `TreeNode`
- **`TreePanel.tsx`** (206 LOC)
  - exports: `TreePanel`
- **`TreeRenameInput.tsx`** (32 LOC)
  - exports: `TreeRenameInput`
- **`types.ts`** (14 LOC)
  - exports: `MenuState`, `TreeControls`

## module: organization (7 files, 321 LOC)

### `src/modules/organization/auto-layout`

- **`ArrangePanel.tsx`** (39 LOC)
  - exports: `ArrangePanel`
- **`arrangeSelection.ts`** (15 LOC)
  - exports: `arrangeSelection`

### `src/modules/organization/search`

- **`SearchBar.tsx`** (139 LOC)
  - exports: `SEARCH_INPUT_ID`, `SearchBar`

### `src/modules/organization/spaces`

- **`moveContentsOut.ts`** (21 LOC)
  - exports: `moveContentsOut`
- **`removeFromSpace.ts`** (42 LOC)
  - exports: `removeFromSpace`
- **`spaceRules.test.ts`** (25 LOC)
- **`spaceRules.ts`** (40 LOC)
  - exports: `canRemoveFromSpace`, `frameIn`, `isOneGroup`

## module: personalization (33 files, 3311 LOC)

### `src/modules/personalization/appearance`

- **`IconAccentSync.tsx`** (48 LOC)
  - exports: `IconAccentSync`
- **`LookSync.tsx`** (23 LOC)
  - exports: `LookSync`
- **`PlainColorsIndicator.tsx`** (22 LOC)
  - exports: `PlainColorsIndicator`

### `src/modules/personalization/changelog`

- **`ChangelogDialog.tsx`** (30 LOC)
  - exports: `ChangelogDialog`
- **`changelogStore.ts`** (14 LOC)
  - exports: `useChangelogDialog`
- **`ChangelogView.tsx`** (136 LOC)
  - exports: `ChangelogView`

### `src/modules/personalization/notices`

- **`Notices.tsx`** (62 LOC)
  - exports: `Notices`

### `src/modules/personalization/quick-actions`

- **`quickSlotModel.tsx`** (198 LOC)
  - exports: `DescribeContext`, `Shown`, `decodeAction`, `describeSlot`, `encodeAction`, `rotateLabel`, `scaleLabel`
- **`QuickSlotPicker.tsx`** (359 LOC)
  - exports: `QuickSlotPicker`
- **`RadialMenu.tsx`** (246 LOC)
  - exports: `RadialMenu`
- **`RadialOptions.tsx`** (78 LOC)
  - exports: `RadialOptions`
- **`runQuickSlot.ts`** (87 LOC)
  - exports: `runQuickSlot`

### `src/modules/personalization/settings`

- **`index.ts`** (8 LOC)
  - exports: `IconAccentSync`, `LookSync`, `PlainColorsIndicator`, `SettingsButton`, `SettingsPage`, `SettingsSearch`, `SettingsSync`, `useSettingsPage`
- **`matching.ts`** (25 LOC)
  - exports: `matches`, `settingProps`
- **`pageStore.ts`** (26 LOC)
  - exports: `useSettingsPage`
- **`SettingRow.tsx`** (34 LOC)
  - exports: `SettingRow`
- **`SettingsButton.tsx`** (36 LOC)
  - exports: `SettingsButton`
- **`SettingsPage.tsx`** (256 LOC)
  - exports: `SettingsPage`
- **`SettingsSearch.tsx`** (45 LOC)
  - exports: `SettingsSearch`
- **`SettingsSync.tsx`** (33 LOC)
  - exports: `SettingsSync`
- **`Subsection.tsx`** (19 LOC)
  - exports: `Subsection`
- **`types.ts`** (2 LOC)
  - What every settings section is given.
  - exports: `SectionProps`

### `src/modules/personalization/settings/sections`

- **`AboutSection.tsx`** (36 LOC)
  - exports: `AboutSection`
- **`AppearanceSection.tsx`** (356 LOC)
  - exports: `AppearanceSection`
- **`DiagnosticsSection.tsx`** (42 LOC)
  - exports: `DiagnosticsSection`
- **`GeneralSection.tsx`** (114 LOC)
  - exports: `GeneralSection`
- **`LibrarySection.tsx`** (127 LOC)
  - exports: `LibrarySection`
- **`NoticesSection.tsx`** (58 LOC)
  - exports: `NoticesSection`
- **`ProfileSection.tsx`** (45 LOC)
  - exports: `ProfileSection`
- **`ShortcutsSection.tsx`** (192 LOC)
  - exports: `ShortcutsSection`
- **`TagManagerSection.tsx`** (196 LOC)
  - exports: `TagManagerSection`
- **`WorkspaceSection.tsx`** (131 LOC)
  - exports: `WorkspaceSection`

### `src/modules/personalization/shortcuts`

- **`ShortcutCaptureDialog.tsx`** (227 LOC)
  - exports: `ShortcutCaptureDialog`

## module: safety (20 files, 1622 LOC)

### `src/modules/safety/backup`

- **`BackupEvents.tsx`** (80 LOC)
  - exports: `BackupEvents`
- **`BackupLimits.tsx`** (46 LOC)
  - exports: `BackupLimits`
- **`BackupManagerDialog.tsx`** (605 LOC)
  - exports: `BackupManagerDialog`
- **`BackupMeter.tsx`** (37 LOC)
  - exports: `BackupMeter`
- **`restore.ts`** (125 LOC)
  - exports: `askReset`, `askRestore`, `noteAfterReload`, `showAfterReload`
- **`sizes.ts`** (6 LOC)
  - exports: `compactBytes`

### `src/modules/safety/project-files`

- **`projectFiles.ts`** (87 LOC)
  - exports: `askExportProject`, `askImportProject`, `isProjectFile`

### `src/modules/safety/storage`

- **`kinds.ts`** (27 LOC)
  - exports: `STORAGE_BAR`, `STORAGE_LABEL`, `STORAGE_SWATCH`
- **`StorageBar.tsx`** (31 LOC)
  - exports: `StorageBar`
- **`StorageOverview.tsx`** (38 LOC)
  - exports: `StorageOverview`
- **`StorageSummary.tsx`** (43 LOC)
  - exports: `StorageList`, `StorageSummary`
- **`StorageSwatch.tsx`** (39 LOC)
  - exports: `StorageSwatch`
- **`trash.ts`** (37 LOC)
  - exports: `TrashStats`, `trashStats`
- **`useFootprint.ts`** (31 LOC)
  - exports: `useFootprint`
- **`useStorage.ts`** (67 LOC)
  - exports: `StorageView`, `useStorage`
- **`useUnused.ts`** (28 LOC)
  - exports: `useUnused`

### `src/modules/safety/trash`

- **`deleteActions.ts`** (79 LOC)
  - exports: `countContents`, `requestDelete`
- **`DeleteShortcut.tsx`** (58 LOC)
  - exports: `DeleteShortcut`
- **`TrashButton.tsx`** (26 LOC)
  - exports: `TrashButton`
- **`TrashDialog.tsx`** (132 LOC)
  - exports: `TrashDialog`

## module: workspaces (88 files, 4569 LOC)

### `src/modules/workspaces`

- **`index.ts`** (36 LOC)
  - Logic only. No components here: see ui.ts.
  - exports: `COLLAPSED_SIZE`, `DOCK_EDGES`, `MAX_NAME`, `NewPanelKind`, `OPEN_MAX`, `OPEN_MIN`, `PANELS`, `PANEL_IDS`, `PROFLO_THEME`, `PanelId`, `SavedLayout`, `applyCollapse`, `baseId`, `closePanel`, `currentDock`, `enterNewProject`, `layoutSignature`, `layoutState`, `loadLayout`, `openCanvas`, `openInNewViewport`, `openNewPanel`, `openPanel`, `openPanelIn`, `pathToSpace`, `resetDockLayout`, `saveLayout`, `setDockGetter`, `setOpenViewportHandler`, `setResetHandler`, `toggleCollapse`, `useAppDock`, `useCollapseStore`, `useGroupCollapsed`, `useLayoutsStore`, `widthWithin`
- **`ui.ts`** (5 LOC)
  - exports: `FollowingCanvas`, `HeaderActions`, `LayoutsMenu`, `PanelTab`, `PanelsMenu`

### `src/modules/workspaces/details`

- **`DetailsPanel.tsx`** (35 LOC)
  - exports: `DetailsPanel`
- **`Developer.tsx`** (33 LOC)
  - exports: `Developer`
- **`developerRows.ts`** (60 LOC)
  - exports: `developerRows`
- **`index.ts`** (1 LOC)
  - exports: `DetailsPanel`
- **`MultiDetails.tsx`** (80 LOC)
  - exports: `MultiDetails`

### `src/modules/workspaces/details/annotation`

- **`annotationEdits.test.ts`** (44 LOC)
- **`annotationEdits.ts`** (24 LOC)
  - exports: `DrawingData`, `patchStrokes`, `patchText`, `shownTextSize`
- **`annotationShared.ts`** (7 LOC)
  - exports: `Annotation`, `ApplyText`, `FIELDSET`
- **`DrawingFields.tsx`** (50 LOC)
  - exports: `DrawingFields`
- **`TextBoxSection.tsx`** (44 LOC)
  - exports: `TextBoxSection`
- **`TextFields.tsx`** (39 LOC)
  - exports: `TextFields`
- **`TypographySection.tsx`** (138 LOC)
  - exports: `TypographySection`

### `src/modules/workspaces/details/fields`

- **`ColorField.tsx`** (57 LOC)
  - exports: `ColorField`
- **`ColorPicker.tsx`** (37 LOC)
  - exports: `ColorPicker`
- **`colorPresets.ts`** (12 LOC)
  - exports: `PRESETS`
- **`CoverField.tsx`** (60 LOC)
  - exports: `CoverField`
- **`hexEdit.test.ts`** (29 LOC)
- **`hexEdit.ts`** (14 LOC)
  - exports: `HexEdit`, `interpretHex`
- **`HexInput.tsx`** (43 LOC)
  - exports: `HexInput`
- **`ThumbnailField.tsx`** (105 LOC)
  - exports: `ThumbnailField`
- **`TitleField.tsx`** (29 LOC)
  - exports: `TitleField`
- **`useCommitOnRelease.test.ts`** (28 LOC)
- **`useCommitOnRelease.ts`** (40 LOC)
  - exports: `useCommitOnRelease`

### `src/modules/workspaces/details/item`

- **`ItemActions.tsx`** (114 LOC)
  - exports: `ItemActions`
- **`ItemDetails.test.tsx`** (149 LOC)
- **`ItemDetails.tsx`** (142 LOC)
  - exports: `ItemDetails`
- **`ItemInfo.tsx`** (57 LOC)
  - exports: `ItemInfo`
- **`itemKind.test.ts`** (15 LOC)
- **`itemKind.ts`** (19 LOC)
  - exports: `ItemKind`, `KIND_LABEL`, `itemKind`
- **`itemTypes.ts`** (6 LOC)
  - exports: `Appearances`, `Library`, `SpaceItem`
- **`KindHeader.tsx`** (29 LOC)
  - exports: `KindHeader`
- **`LinkedNotice.tsx`** (74 LOC)
  - exports: `LinkedNotice`

### `src/modules/workspaces/details/sections`

- **`cropMath.test.ts`** (36 LOC)
- **`cropMath.ts`** (51 LOC)
  - exports: `Crop`, `Edges`, `MIN_VISIBLE`, `cropFromEdges`, `edgesFromCrop`, `parsePercent`, `room`, `round`
- **`HideInTreeToggle.tsx`** (22 LOC)
  - exports: `HideInTreeToggle`
- **`ImageAdjust.tsx`** (76 LOC)
  - exports: `ImageAdjust`
- **`ImportedFrom.tsx`** (72 LOC)
  - exports: `ImportedFrom`
- **`NumberField.tsx`** (53 LOC)
  - exports: `NumberField`
- **`resizeRect.test.ts`** (27 LOC)
- **`resizeRect.ts`** (22 LOC)
  - exports: `resizeAroundCenter`
- **`SpaceAppearance.tsx`** (44 LOC)
  - exports: `SpaceAppearance`
- **`suggestTags.test.ts`** (21 LOC)
  - suggestTags.test.ts
- **`suggestTags.ts`** (17 LOC)
  - exports: `suggestTags`
- **`TagRow.tsx`** (56 LOC)
  - exports: `TagRow`
- **`TagsSection.tsx`** (112 LOC)
  - exports: `TagsSection`
- **`tagStyles.ts`** (2 LOC)
  - exports: `INPUT`
- **`TransformSection.tsx`** (132 LOC)
  - exports: `TransformSection`

### `src/modules/workspaces/dock`

- **`AddToDock.tsx`** (120 LOC)
  - exports: `AddToDock`
- **`defaultLayout.ts`** (24 LOC)
  - exports: `buildDefaultLayout`, `resetToDefaultLayout`
- **`dockAccess.ts`** (12 LOC)
  - exports: `currentDock`, `setDockGetter`
- **`dockConfig.ts`** (14 LOC)
  - exports: `DOCK_EDGES`, `PROFLO_THEME`
- **`TabOverflow.tsx`** (97 LOC)
  - exports: `TabOverflow`
- **`useAppDock.ts`** (155 LOC)
  - exports: `NewPanelKind`, `useAppDock`
- **`useDockMaximize.ts`** (36 LOC)
  - exports: `useDockMaximize`
- **`useHiddenTabs.ts`** (56 LOC)
  - exports: `useHiddenTabs`

### `src/modules/workspaces/dock/collapse`

- **`applyCollapse.ts`** (68 LOC)
  - exports: `applyCollapse`, `toggleCollapse`
- **`collapseConstants.ts`** (8 LOC)
  - How thick a collapsed dock is along the axis it collapses on.
  - exports: `COLLAPSED_SIZE`, `OPEN_MAX`, `OPEN_MIN`
- **`collapseStore.ts`** (66 LOC)
  - exports: `CollapsedMap`, `SavedSize`, `useCollapseStore`
- **`gridPlan.test.ts`** (66 LOC)
- **`gridPlan.ts`** (66 LOC)
  - exports: `GridNode`, `Limits`, `leafIds`, `openLimits`, `planLimits`
- **`useGroupCollapsed.ts`** (13 LOC)
  - exports: `useGroupCollapsed`

### `src/modules/workspaces/focus`

- **`FocusButton.tsx`** (37 LOC)
  - exports: `FocusButton`

### `src/modules/workspaces/layouts`

- **`LayoutRow.tsx`** (79 LOC)
  - exports: `LayoutRow`
- **`layoutSignature.ts`** (9 LOC)
  - exports: `layoutSignature`
- **`LayoutsMenu.tsx`** (168 LOC)
  - exports: `LayoutsMenu`
- **`layoutsStore.ts`** (179 LOC)
  - exports: `MAX_NAME`, `useLayoutsStore`
- **`layoutState.ts`** (5 LOC)
  - True while a saved layout is being put in place, so the dock's own events (panel
  - exports: `layoutState`
- **`normalizeLayout.test.ts`** (30 LOC)
- **`normalizeLayout.ts`** (20 LOC)
  - Sizes are compared in steps of this many pixels, so a rounding jitter is not a c
  - exports: `SIZE_STEP`, `normalizeLayout`
- **`parseLayouts.ts`** (61 LOC)
  - exports: `ParsedLayouts`, `parseLayoutsFile`, `readCollapsed`
- **`resetLayout.ts`** (13 LOC)
  - exports: `resetDockLayout`, `setResetHandler`
- **`SavedLayouts.tsx`** (119 LOC)
  - exports: `SavedLayouts`
- **`SaveLayoutForm.tsx`** (45 LOC)
  - exports: `SaveLayoutForm`
- **`types.ts`** (8 LOC)
  - exports: `SavedLayout`

### `src/modules/workspaces/panels`

- **`FollowingCanvas.tsx`** (32 LOC)
  - exports: `FollowingCanvas`
- **`HeaderActions.tsx`** (113 LOC)
  - exports: `HeaderActions`
- **`layoutPersistence.ts`** (16 LOC)
  - exports: `loadLayout`, `saveLayout`
- **`panelActions.test.ts`** (14 LOC)
- **`panelActions.tsx`** (118 LOC)
  - exports: `closePanel`, `openCanvas`, `openNewPanel`, `openPanel`, `openPanelIn`, `widthWithin`
- **`panelDefs.tsx`** (42 LOC)
  - exports: `PANELS`, `PANEL_IDS`, `PanelDef`, `PanelId`, `baseId`
- **`PanelsMenu.tsx`** (136 LOC)
  - exports: `PanelsMenu`
- **`PanelTab.tsx`** (62 LOC)
  - exports: `PanelTab`

### `src/modules/workspaces/viewports`

- **`newProject.ts`** (9 LOC)
  - exports: `enterNewProject`
- **`openViewport.ts`** (13 LOC)
  - exports: `openInNewViewport`, `setOpenViewportHandler`
- **`pathToSpace.test.ts`** (23 LOC)
- **`pathToSpace.ts`** (19 LOC)
  - The shortest path of space ids from the root to a space, or null if it cannot be
  - exports: `pathToSpace`

## other (3 files, 16 LOC)

### `src`

- **`main.tsx`** (10 LOC)
- **`test-setup.ts`** (5 LOC)
- **`vite-env.d.ts`** (1 LOC)
  - <reference types="vite/client" />

## stores (state) (41 files, 2931 LOC)

### `src/stores`

- **`assets.ts`** (43 LOC)
  - exports: `useAssetStore`
- **`backupUi.test.ts`** (115 LOC)
- **`backupUi.ts`** (95 LOC)
  - exports: `Saving`, `openBackupManager`, `useBackupUiStore`
- **`batchRename.ts`** (16 LOC)
  - exports: `BatchRenameItem`, `useBatchRenameStore`
- **`brush.ts`** (153 LOC)
  - exports: `BrushPreset`, `useBrushStore`
- **`canvas.ts`** (115 LOC)
  - exports: `EMPTY_PATH`, `getCanvasTool`, `setCanvasTool`, `useCanvasStore`, `useCanvasTool`
- **`canvasHandles.ts`** (22 LOC)
  - What a canvas lets quick slots do on it. Each mounted canvas registers its own.
  - exports: `CanvasHandle`, `getCanvasHandle`, `registerCanvasHandle`
- **`clipboard.ts`** (17 LOC)
  - exports: `useClipboardStore`
- **`confirm.ts`** (24 LOC)
  - exports: `ConfirmRequest`, `useConfirmStore`
- **`cursor.ts`** (5 LOC)
  - Where the pointer is over the canvas, in the current space's coordinates. Not re
  - exports: `cursor`
- **`dashboard.ts`** (64 LOC)
  - exports: `useDashboardStore`
- **`dashboardBg.ts`** (48 LOC)
  - exports: `useDashboardBgStore`
- **`eraser.ts`** (35 LOC)
  - exports: `MAX_ERASER`, `MIN_ERASER`, `useEraserStore`
- **`erasing.ts`** (7 LOC)
  - exports: `useErasingStore`
- **`feed.ts`** (81 LOC)
  - exports: `FeedEvent`, `MAX_EVENTS`, `NOTICE_MS`, `pushEvent`, `useFeedStore`
- **`filter.ts`** (102 LOC)
  - exports: `useFilterResult`, `useFilterStore`, `useFiltered`
- **`focus.ts`** (83 LOC)
  - exports: `SelectionColor`, `selectionCss`, `useFocusStore`
- **`iconPalette.ts`** (70 LOC)
  - exports: `useIconPaletteStore`
- **`imagePicker.ts`** (30 LOC)
  - exports: `useImagePicker`
- **`importUi.ts`** (11 LOC)
  - exports: `useImportUiStore`
- **`library.test.ts`** (114 LOC)
- **`library.ts`** (313 LOC)
  - exports: `noteNext`, `useLibraryStore`
- **`libraryQueue.ts`** (28 LOC)
  - exports: `enqueue`, `noteNext`, `takeNote`
- **`libraryRunner.ts`** (121 LOC)
  - exports: `RunOptions`, `createRunner`
- **`libraryTypes.ts`** (129 LOC)
  - exports: `LibraryStore`
- **`look.ts`** (24 LOC)
  - exports: `Look`, `useLookStore`
- **`navigation.ts`** (40 LOC)
  - exports: `useNavigationStore`
- **`persisted.ts`** (62 LOC)
  - exports: `freezeWrites`, `loadJson`, `saveJson`, `unfreezeWrites`
- **`plainColors.ts`** (20 LOC)
  - exports: `usePlainColorsStore`
- **`quickSlots.ts`** (115 LOC)
  - exports: `CREATE_KINDS`, `CreateKind`, `ERASER_SIZES`, `OPEN_TARGETS`, `OpenTarget`, `QUICK_SLOTS`, `ROTATE_DEGREES`, `SCALE_FACTORS`, `SlotAction`, `ZOOM_PERCENTS`, `useQuickSlots`
- **`radial.ts`** (141 LOC)
  - exports: `RADIAL_SIZES`, `RadialSize`, `RadialTrigger`, `buttonMask`, `pointer`, `triggerOf`, `useRadialStore`
- **`selection.ts`** (23 LOC)
  - exports: `useSelectionStore`
- **`session.ts`** (130 LOC)
  - exports: `useSessionStore`
- **`settings.ts`** (93 LOC)
  - exports: `useSettingsStore`
- **`shortcuts.ts`** (141 LOC)
  - exports: `idForEvent`, `idForMouseEvent`, `matches`, `matchesMouse`, `useShortcutLabel`, `useShortcutStore`
- **`steps.ts`** (27 LOC)
  - exports: `useStepStore`
- **`tool.ts`** (26 LOC)
  - exports: `Tool`, `useToolStore`
- **`trashUi.ts`** (15 LOC)
  - exports: `openTrash`, `useTrashUiStore`
- **`tree.ts`** (80 LOC)
  - exports: `NO_ROWS`, `useTreeStore`
- **`updates.ts`** (140 LOC)
  - exports: `UpdateStatus`, `useUpdateStore`
- **`urlImport.ts`** (13 LOC)
  - exports: `useUrlImportStore`

## tauri (Rust) (32 files, 13476 LOC)

### `src-tauri/src`

- **`autobackup.rs`** (241 LOC)
  - exports: `Plan`, `backup_before_quit`, `due_now`, `file_name`, `is_due`, `plan_from`, `running`, `start`
  - items: `DEFAULT_KEEP`, `DEFAULT_MINUTES`, `MAX_MINUTES`, `MIN_MINUTES`, `Plan`, `RUNNING`, `UNLIMITED`, `a_backup_is_due_only_when_on_changed_and_the_interval_has_passed`, `a_saved_size_limit_is_ignored`, `backup_before_quit`, `due_now`, `file_name`, `is_due`, `plan`, `plan_from`, `read_state`, `running`, `saved_choices_are_read_and_kept_inside_sensible_limits`, `start`, `tests`
- **`diagnostics.rs`** (258 LOC)
  - exports: `KEEP_DAYS`, `Unclean`, `init`, `log`, `logs_dir`, `mark_clean_exit`, `mark_started`, `prune`, `recent_errors`, `scrub`, `scrub_with`, `summary`, `write_line`
  - items: `KEEP_DAYS`, `LOG_DIR`, `MARKER`, `MAX_LOG_BYTES`, `Unclean`, `a_written_line_contains_no_path`, `init`, `is_path_like`, `log`, `logs_dir`, `mark_clean_exit`, `mark_started`, `ordinary_words_and_urls_stay`, `paths_and_names_are_removed`, `prune`, `recent_errors`, `scrub`, `scrub_with`, `stamp`, `summary`
- **`lib.rs`** (202 LOC)
  - exports: `run`
  - items: `archive`, `assets`, `autobackup`, `backup`, `diagnostics`, `edits`, `ipc`, `lifecycle`, `model`, `project`, `run`, `storage`, `vault`
- **`lifecycle.rs`** (249 LOC)
  - exports: `close_to_tray`, `emit_windows_except`, `flag`, `focus_window`, `hide_main`, `list_windows`, `new_window`, `on_close`, `open_window`, `quit`, `setup_tray`, `show_main`, `take_tray_notice`, `window_labels`
  - items: `TRAY_NOTICE_KEY`, `back_up_from_tray`, `close_to_tray`, `emit_windows_except`, `flag`, `focus_window`, `hide_main`, `list_windows`, `new_window`, `note_first_hide`, `on_close`, `open_window`, `primary`, `quit`, `setup_tray`, `show_main`, `take_tray_notice`, `window_labels`
- **`main.rs`** (6 LOC)
  - items: `main`

### `src-tauri/src/archive`

- **`mod.rs`** (462 LOC)
  - exports: `ASSETS_DIR`, `ArchiveError`, `Counts`, `Header`, `MANIFEST`, `Manifest`, `Opened`, `check_assets`, `entry`, `extract_assets`, `fail`, `is_safe`, `open`, `sha256_hex`, `write`
  - items: `ASSETS_DIR`, `ArchiveError`, `Counts`, `Header`, `MANIFEST`, `MAX_ENTRY_BYTES`, `Manifest`, `Opened`, `a_changed_entry_is_detected`, `a_changed_image_is_detected_before_anything_is_written`, `a_file_of_another_kind_is_refused_whatever_it_is_called`, `a_manifest_without_a_format_is_refused`, `a_missing_image_is_detected`, `a_truncated_file_is_refused`, `an_entry_without_a_checksum_is_refused`, `check_assets`, `entry`, `extract_assets`, `fail`, `fmt`

### `src-tauri/src/assets`

- **`mod.rs`** (173 LOC)
  - exports: `import`, `remove`, `variant`
  - items: `SIZES`, `a_missing_file_says_what_happened`, `a_smaller_copy_is_made_once_and_reused`, `import`, `remove`, `tests`, `variant`

### `src-tauri/src/backup`

- **`mod.rs`** (456 LOC)
  - exports: `Backup`, `BackupError`, `FORMAT`, `FORMAT_VERSION`, `LibraryData`, `PortableSettings`, `portable_blob`, `portable_settings`, `read_archive`, `restorable_ui`, `validate_tags`, `write_archive`
  - items: `Backup`, `BackupError`, `FORMAT`, `FORMAT_VERSION`, `LIBRARY`, `LibraryData`, `PortableSettings`, `SETTINGS`, `a_backup_from_a_newer_format_is_refused`, `a_backup_missing_its_library_is_refused`, `a_backup_without_checksums_is_refused`, `a_library_and_its_settings_survive_a_round_trip`, `a_restore_only_writes_interface_keys`, `a_truncated_backup_is_refused`, `an_altered_library_is_caught_by_its_checksum`, `archive_of`, `image_files_survive_a_round_trip`, `parse`, `portable_blob`, `portable_settings`

### `src-tauri/src/edits`

- **`library.rs`** (3474 LOC)
  - exports: `Applied`, `Library`, `Snapshot`, `add_asset`, `assets`, `can_redo`, `can_undo`, `commit`, `compact`, `convert_to_space`, `copy_placements`, `create_content`, `create_image`, `create_project`, `create_space`, `create_tag`, `create_tree`, `delete_forever`, `delete_placement`, `delete_placements`, `delete_project`, `delete_tag`, `dissolve_space`, `empty_trash`, `export_project`, `group`, `import_project`, `link_placements`, `move_placements`, `move_to_new_space`, `new`, `pile_up`, `put_setting`, `redo`, `rename`, `rename_many`, `rename_tag`, `restack`, `restore`, `restore_all`, `restore_from_trash`, `revision`, `seed`, `set_background`, `set_border`, `set_cover`, `set_crop`, `set_data`, `set_hide_in_tree`, `set_rect`, `set_rects`, `set_rotation`, `set_thumbnail`, `setting`, `settings_with_prefix`, `snapshot`, `storage`, `sweep_assets`, `tag_objects`, `undo`, `ungroup`, `untag_objects`, `validate_library`
  - items: `Applied`, `FRAME_MAX_ASPECT`, `FRAME_PAD`, `Library`, `MAX_ID`, `MAX_TAG_NAME`, `Snapshot`, `Transaction`, `a_bad_node_deep_in_a_tree_creates_nothing`, `a_deleted_space_keeps_its_colors_through_the_trash_and_a_restore`, `a_failed_action_changes_nothing`, `a_new_action_clears_redo`, `a_space_linked_into_itself_copies_and_trashes_cleanly`, `a_tall_line_is_widened_the_same_way`, `a_thin_line_of_contents_gets_a_frame_that_is_not_a_sliver`, `a_title_change_keeps_the_colors`, `a_tree_is_created_nested_and_undoes_in_one_step`, `add_asset`, `an_object_in_use_cannot_be_removed`, `an_ordinary_selection_is_only_padded`
- **`mod.rs`** (644 LOC)
  - exports: `Edit`, `EditError`, `apply`, `inverse`
  - items: `Edit`, `EditError`, `apply`, `fmt`, `from`, `inverse`, `inverse_of_inverse_is_the_original`, `library`, `rect`, `set_space_color`, `tests`

### `src-tauri/src/ipc`

- **`app.rs`** (79 LOC)
  - exports: `app_version`, `data_folder`, `open_data_folder`, `system_hour24`
  - items: `CREATE_NO_WINDOW`, `app_version`, `data_folder`, `open_data_folder`, `read_hour24`, `returns_a_version`, `system_hour24`, `tests`
- **`assets.rs`** (801 LOC)
  - exports: `AssetInfo`, `DropScan`, `FolderScan`, `ImportResult`, `Point`, `Progress`, `add_library_images`, `clear_clipboard`, `clear_cover`, `clear_staged`, `expand_drop`, `image_variant`, `import_images`, `import_url`, `list_assets`, `pick_folder`, `pick_images`, `read_clipboard_images`, `scan_folder`, `set_cover`, `stage_drop`
  - items: `AssetInfo`, `BROWSER`, `CLIPBOARD_IMAGE_EXTENSIONS`, `DropScan`, `FolderScan`, `ImportResult`, `MAX_DOWNLOAD`, `Point`, `Progress`, `STAGED`, `a_staged_file_keeps_its_name_and_is_cleaned_up`, `a_staged_picture_imports_under_its_own_name`, `add_library_images`, `assets_dir`, `clear_clipboard`, `clear_cover`, `clear_staged`, `clipboard_files`, `decode_base64`, `download`
- **`backup.rs`** (1104 LOC)
  - exports: `BACKUP_REVISION_KEY`, `BackupRow`, `ExportSummary`, `Gathered`, `PendingOpen`, `Preview`, `ProjectPreview`, `UnusedContent`, `app_settings`, `assets_dir`, `backup_folder`, `backup_into_folder`, `backup_now`, `backup_status`, `backup_to`, `choose_backup_folder`, `current_folder`, `default_backup_folder`, `default_folder`, `delete_all_content`, `delete_backup`, `export_library`, `export_project`, `gather`, `import_project`, `inspect_backup`, `inspect_project`, `list_backups`, `now`, `offer_file`, `pick_backup_file`, `pick_project_file`, `pin_backup`, `project_export_summary`, `reset_all_data`, `restore_backup`, `reveal_backup`, `take_pending_open`, `unused_content`, `verify_backup`, `write_backup`
  - items: `BACKUP_REVISION_KEY`, `BackupRow`, `ExportSummary`, `Gathered`, `Lib`, `PendingOpen`, `Preview`, `ProjectPreview`, `UnusedContent`, `a_snapshot_finds_its_pool_only_inside_a_vault`, `app_dir`, `app_settings`, `assets_dir`, `backup_folder`, `backup_into_folder`, `backup_now`, `backup_status`, `backup_to`, `choose_backup_folder`, `current_folder`
- **`dashboard.rs`** (147 LOC)
  - exports: `Footprint`, `LAST_BACKUP_KEY`, `clear_previews`, `clear_unused_content`, `last_backup_time`, `library_footprint`
  - items: `Footprint`, `LAST_BACKUP_KEY`, `a_folder_size_counts_nested_files`, `clear_previews`, `clear_unused_content`, `empty_folder`, `file_bytes`, `folder_bytes`, `last_backup_time`, `library_footprint`, `tests`
- **`diagnostics.rs`** (79 LOC)
  - exports: `diagnostics_summary`, `log_ui_error`, `open_logs_folder`, `prepare_update_restart`, `set_run_on_startup`, `take_tray_notice`, `take_unclean_exit`
  - items: `MAX_MESSAGE`, `diagnostics_summary`, `err`, `log_ui_error`, `open_logs_folder`, `prepare_update_restart`, `set_run_on_startup`, `take_tray_notice`, `take_unclean_exit`
- **`kv.rs`** (38 LOC)
  - exports: `load_kv`, `save_kv`
  - items: `MAX_BYTES`, `load_kv`, `save_kv`, `valid`
- **`library.rs`** (407 LOC)
  - exports: `ObjectTitle`, `SharedLibrary`, `add_tag`, `convert_to_space`, `copy_placements`, `create_content`, `create_image`, `create_project`, `create_space`, `create_tag`, `delete_forever`, `delete_placement`, `delete_placements`, `delete_project`, `delete_tag`, `dissolve_space`, `empty_trash`, `group_placements`, `link_placements`, `load_snapshot`, `move_placements`, `move_to_new_space`, `reclaim`, `redo`, `remove_tag`, `rename_object`, `rename_objects`, `rename_tag`, `restack_placements`, `restore_from_trash`, `run`, `seed_sample`, `set_hide_in_tree`, `set_object_background`, `set_object_border`, `set_object_data`, `set_placement_crop`, `set_placement_rect`, `set_placement_rects`, `set_placement_rotation`, `set_thumbnail`, `stack_placements`, `undo`, `ungroup_placements`
  - items: `ObjectTitle`, `SharedLibrary`, `add_tag`, `convert_to_space`, `copy_placements`, `create_content`, `create_image`, `create_project`, `create_space`, `create_tag`, `delete_forever`, `delete_placement`, `delete_placements`, `delete_project`, `delete_tag`, `dissolve_space`, `empty_trash`, `group_placements`, `link_placements`, `load_snapshot`
- **`mod.rs`** (9 LOC)
  - items: `app`, `assets`, `backup`, `dashboard`, `diagnostics`, `kv`, `library`, `session`, `settings`
- **`session.rs`** (47 LOC)
  - exports: `load_session`, `save_session`
  - items: `KEY`, `MAX_BYTES`, `key_for`, `load_session`, `save_session`, `unavailable`
- **`settings.rs`** (55 LOC)
  - exports: `LOCAL_KEY`, `PORTABLE_KEY`, `SavedSettings`, `load_settings`, `save_settings`
  - items: `LEGACY_KEY`, `LOCAL_KEY`, `PORTABLE_KEY`, `SavedSettings`, `load_settings`, `save_settings`

### `src-tauri/src/model`

- **`mod.rs`** (369 LOC)
  - exports: `Asset`, `Crop`, `FULL`, `Id`, `NewKind`, `NewNode`, `Object`, `ObjectKind`, `Pile`, `Placement`, `PlacementMove`, `PlacementRect`, `ROOT_ID`, `Rect`, `Tag`, `TagLink`, `ThumbSetting`, `is_full`, `is_valid`, `is_valid_color`, `new`, `normalize_color`, `stack`
  - items: `Asset`, `Crop`, `FULL`, `Id`, `NewKind`, `NewNode`, `Object`, `ObjectKind`, `Pile`, `Placement`, `PlacementMove`, `PlacementRect`, `ROOT_ID`, `Rect`, `Tag`, `TagLink`, `ThumbSetting`, `a_space_without_children_is_allowed`, `a_tree_reads_from_the_json_the_interface_sends`, `an_object_from_before_colors_existed_still_reads`

### `src-tauri/src/project`

- **`mod.rs`** (433 LOC)
  - exports: `FORMAT`, `FORMAT_VERSION`, `Project`, `ProjectData`, `free_name`, `read_archive`, `validate`, `write_archive`
  - items: `FORMAT`, `FORMAT_VERSION`, `PROJECT`, `Project`, `ProjectData`, `a_backup_is_refused_as_a_project`, `a_free_name_is_numbered`, `a_project_survives_a_round_trip`, `a_project_with_an_image_and_a_cover_carries_both_into_a_clean_library`, `an_import_is_a_new_independent_project_and_one_undo_removes_it`, `data_that_breaks_the_rules_is_refused`, `free_name`, `project_named`, `read_archive`, `rect`, `sample`, `tests`, `validate`, `write_archive`

### `src-tauri/src/storage`

- **`memory.rs`** (250 LOC)
  - exports: `MemoryStorage`, `new`
  - items: `MemoryStorage`, `add_tag_link`, `all_assets`, `all_objects`, `all_placements`, `all_tag_links`, `all_tags`, `bump_revision`, `default`, `has_tag_link`, `mark_seeded`, `new`, `next_id`, `object`, `objects_tagged`, `placement`, `placements_in`, `placements_of`, `put_asset`, `put_object`
- **`mod.rs`** (144 LOC)
  - exports: `Storage`, `StorageError`, `StorageResult`, `highest_id`
  - items: `Storage`, `StorageError`, `StorageResult`, `add_tag_link`, `all_assets`, `all_objects`, `all_placements`, `all_tag_links`, `all_tags`, `begin`, `bump_revision`, `commit`, `compact`, `fmt`, `has_tag_link`, `highest_id`, `mark_seeded`, `memory`, `next_id`, `object`
- **`sqlite.rs`** (999 LOC)
  - exports: `SqliteStorage`, `in_memory`, `open`
  - items: `MIGRATIONS`, `SELECT_OBJECT`, `SELECT_PLACEMENT`, `SETTINGS`, `SqliteStorage`, `a_failed_restore_leaves_the_library_alone`, `a_fresh_database_is_at_the_latest_schema`, `a_library_from_a_newer_version_is_refused`, `a_restore_keeps_the_tags`, `add_tag_link`, `all_assets`, `all_objects`, `all_placements`, `all_tag_links`, `all_tags`, `an_older_library_is_upgraded_and_kept_aside`, `an_unfinished_action_is_not_saved`, `backup_before_migrating`, `begin`, `bump_revision`

### `src-tauri/src/vault`

- **`mod.rs`** (153 LOC)
  - exports: `ALL`, `FOLDER`, `Kind`, `MARKER`, `PIN_EXT`, `POOL`, `SNAPSHOTS`, `SNAPSHOT_EXT`, `file_name`, `from_name`, `is_safety`, `pinned_by_default`, `prefix`, `utc_stamp`
  - items: `ALL`, `FOLDER`, `Kind`, `MARKER`, `PIN_EXT`, `POOL`, `SNAPSHOTS`, `SNAPSHOT_EXT`, `a_name_says_its_kind_and_only_ours_are_recognized`, `file_name`, `from_name`, `is_safety`, `names_are_utc_with_seconds_and_never_collide`, `pinned_by_default`, `pool`, `prefix`, `prune`, `run`, `snapshot`, `status`
- **`pool.rs`** (355 LOC)
  - exports: `PoolFile`, `add`, `add_missing`, `check`, `clear_partials`, `missing`, `parse_name`, `path_for`, `plan_cleanup`, `remove`, `scan`, `sizes`
  - items: `EXTENSIONS`, `PoolFile`, `a_damaged_library_file_is_not_copied_into_the_pool`, `a_hostile_name_cannot_point_outside_the_pool`, `add`, `add_missing`, `add_missing_reports_progress_and_skips_what_is_there`, `an_image_is_copied_into_the_pool_once`, `asset_of`, `check`, `check_finds_a_missing_or_changed_image`, `clear_partials`, `half_copied_files_are_cleared_and_real_ones_are_not`, `missing`, `only_recognized_files_are_listed_and_only_unreferenced_ones_can_go`, `parse_name`, `path_for`, `plan_cleanup`, `remove`, `scan`
- **`prune.rs`** (548 LOC)
  - exports: `Entry`, `Incoming`, `Limits`, `MAX_KEEP`, `PoolSizes`, `Prune`, `Room`, `SAFETY_KEEP`, `backups_that_fit`, `can_back_up_at_all`, `cost`, `min_limit`, `plan_make_room`, `plan_prune`, `slider_minimum`, `used`
  - items: `BACKUP`, `Entry`, `GB`, `Incoming`, `Limits`, `MAX_KEEP`, `PoolSizes`, `Prune`, `Room`, `SAFETY_KEEP`, `a_preview_with_lower_limits_plans_deletions_without_deleting_anything`, `a_shared_image_is_freed_only_with_its_last_snapshot`, `an_image_the_incoming_snapshot_needs_is_not_counted_as_freed`, `an_unreadable_snapshot_is_never_touched_and_stops_pool_savings`, `backups_that_fit`, `can_back_up_at_all`, `candidates`, `cost`, `entry`, `freed`
- **`run.rs`** (290 LOC)
  - exports: `backup`, `safety_copy`
  - items: `Blocked`, `Failure`, `Progress`, `Started`, `backup`, `from`, `label`, `portable_blob`, `prune_after`, `safety_copy`, `write_snapshot`
- **`snapshot.rs`** (303 LOC)
  - exports: `FORMAT`, `FORMAT_VERSION`, `SnapshotData`, `SnapshotFile`, `open`, `read_archive`, `refs`, `validate`, `verify`, `write_archive`
  - items: `DATA`, `FORMAT`, `FORMAT_VERSION`, `MAX_SETTINGS_BYTES`, `SnapshotData`, `SnapshotFile`, `a_backup_or_project_is_refused_as_a_snapshot`, `a_snapshot_survives_a_round_trip_and_holds_no_image_bytes`, `a_snapshot_that_breaks_the_rules_is_refused`, `a_truncated_snapshot_is_refused`, `asset_of`, `bytes_of`, `open`, `read_archive`, `refs`, `sample`, `tests`, `validate`, `verify`, `verify_needs_every_image_in_the_pool`
- **`status.rs`** (220 LOC)
  - exports: `Status`, `read`, `same_drive`
  - items: `MB`, `Status`, `a_drive_that_is_not_there_is_unavailable_but_the_default_folder_is_ready`, `a_folder_with_no_vault_yet_is_ready_and_empty`, `a_vault_folder_without_its_marker_is_unavailable`, `a_vault_reports_what_it_holds`, `folders_on_one_drive_are_the_same_drive`, `plan`, `read`, `same_drive`, `tests`, `volume`, `write_snap`
- **`store.rs`** (481 LOC)
  - exports: `MARGIN`, `Marker`, `Scan`, `Vault`, `check_free_space`, `cleanup_with`, `clear_partials`, `delete_snapshot`, `existing`, `file_names`, `free_space`, `human`, `marker_in`, `open`, `pin_path`, `pool_dir`, `read_marker`, `root`, `scan`, `set_pinned`, `snapshot_path`, `snapshots_dir`, `write_atomic`, `write_marker`
  - items: `MARGIN`, `Marker`, `Scan`, `Vault`, `a_new_folder_gets_a_vault_and_a_missing_drive_gets_nothing`, `a_scan_reads_kinds_pins_and_readability_and_ignores_strangers`, `a_vault_folder_without_its_marker_is_not_trusted_or_repaired`, `asset_of`, `check_free_space`, `checked_name`, `cleanup_with`, `clear_partials`, `delete_snapshot`, `existing`, `file_names`, `free_space`, `half_written_snapshots_are_cleared_and_real_ones_are_not`, `human`, `low_disk_space_fails_clearly_and_sizes_read_well`, `marker_in`

## Orphaned TS modules (no non-test importers)

- `src/lib/utils.ts`
- `src/model/backupLimits.ts`
- `src/model/changelog.ts`
- `src/model/planToLibrary.ts`
- `src/model/samplePlan.ts`
- `src/modules/workspaces/details/index.ts`

## Refactor hotspots (most-imported TS modules)

- `src/stores/library.ts`: imported by 68 files
- `src/model/library.ts`: imported by 64 files
- `src/model/space.ts`: imported by 63 files
- `src/components/ui/button.tsx`: imported by 52 files
- `src/engine/camera/camera.ts`: imported by 32 files
- `src/stores/settings.ts`: imported by 25 files
- `src/stores/selection.ts`: imported by 24 files
- `src/stores/dashboard.ts`: imported by 22 files
- `src/stores/feed.ts`: imported by 22 files
- `src/model/annotations.ts`: imported by 19 files
- `src/stores/canvas.ts`: imported by 18 files
- `src/ipc/index.ts`: imported by 15 files
- `src/engine/camera/rebase.ts`: imported by 14 files
- `src/stores/persisted.ts`: imported by 14 files
- `src/stores/shortcuts.ts`: imported by 13 files
- `src/modules/workspaces/index.ts`: imported by 12 files
- `src/engine/camera/nav.ts`: imported by 12 files
- `src/stores/assets.ts`: imported by 12 files
- `src/engine/geometry/items.ts`: imported by 12 files
- `src/stores/navigation.ts`: imported by 11 files
- `src/model/settings.ts`: imported by 10 files
- `src/stores/confirm.ts`: imported by 10 files
- `src/engine/viewport/controller.ts`: imported by 10 files
- `src/model/shortcuts/registry.ts`: imported by 10 files
- `src/modules/personalization/settings/SettingRow.tsx`: imported by 10 files
