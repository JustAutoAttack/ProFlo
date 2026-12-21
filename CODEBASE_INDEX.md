# Codebase Index

_Generated 2026-12-21T11:42:43.209Z — 466 files, 0 internal imports._

> Regenerate: `node scripts/index-codebase.mjs`

## app (shell/status) — 20 files, 619 LOC

### `src/app`

- **`App.tsx`** (21 LOC)
- **`AppShell.tsx`** (48 LOC)
- **`GlobalOverlays.tsx`** (29 LOC)
- **`platform.ts`** (3 LOC)
  - exports: `isMac`
- **`RootLayout.tsx`** (36 LOC)

### `src/app/header`

- **`AppHeader.tsx`** (126 LOC)
- **`HeaderTitle.tsx`** (37 LOC)

### `src/app/hooks`

- **`useProjectGuard.ts`** (34 LOC)
  - exports: `useProjectGuard`

### `src/app/status`

- **`clockFormat.test.ts`** (36 LOC)
- **`clockFormat.ts`** (17 LOC)
  - exports: `timeOptions`
- **`StatusBar.tsx`** (20 LOC)
- **`StatusClock.tsx`** (37 LOC)
- **`UpdatePill.tsx`** (21 LOC)
- **`useSystemHour24.ts`** (22 LOC)
  - exports: `useSystemHour24`

### `src/app/sync`

- **`PersistSync.tsx`** (17 LOC)

### `src/app/workspace`

- **`AppDock.tsx`** (38 LOC)
- **`CanvasPanel.tsx`** (34 LOC)
- **`components.ts`** (15 LOC)
  - exports: `COMPONENTS`, `DEFAULT_TAB`, `TAB_COMPONENTS`
- **`DetailsPanelHost.tsx`** (11 LOC)
- **`LibraryPanel.tsx`** (17 LOC)

## components (shared UI) — 15 files, 608 LOC

### `src/components`

- **`active.ts`** (4 LOC)
  - * Look of a toggled-on control: the accent color, quiet but unmistakable. */
  - exports: `ACTIVE`
- **`Check.tsx`** (34 LOC)
  - exports: `Check`
- **`ColorCircle.tsx`** (22 LOC)
  - * The one color picker: a circle. Every color choice in the app uses this. */
- **`ConfirmDialog.tsx`** (75 LOC)
- **`Label.tsx`** (8 LOC)
  - exports: `Label`
- **`Line.tsx`** (17 LOC)
  - exports: `Line`
- **`MenuItem.tsx`** (30 LOC)
  - exports: `MenuItem`
- **`MenuSeparator.tsx`** (4 LOC)
  - exports: `MenuSeparator`
- **`NumField.tsx`** (48 LOC)
  - exports: `NumField`
- **`Row.tsx`** (9 LOC)
  - exports: `Row`
- **`Section.tsx`** (42 LOC)
  - exports: `Section`
- **`Switch.tsx`** (32 LOC)
  - * An on/off switch. */
  - exports: `Switch`

### `src/components/ui`

- **`button.tsx`** (59 LOC)
  - exports: `Button`, `buttonVariants`
- **`dialog.tsx`** (158 LOC)
  - exports: `Dialog`, `DialogClose`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogOverlay`, `DialogPortal`, `DialogTitle`, `DialogTrigger`
- **`tooltip.tsx`** (66 LOC)
  - exports: `Tooltip`, `TooltipContent`, `TooltipProvider`, `TooltipTrigger`

## engine — 81 files, 6018 LOC

### `src/engine/camera`

- **`camera.test.ts`** (25 LOC)
- **`camera.ts`** (47 LOC)
  - exports: `MAX_ZOOM`, `MIN_ZOOM`, `pan`, `screenToWorld`, `worldToScreen`, `zoomAt`
- **`glide.ts`** (35 LOC)
  - exports: `glide`, `glideDuration`
- **`nav.ts`** (55 LOC)
  - exports: `Nav`, `currentSpace`, `homeCameraFor`, `isClose`, `restoreNav`, `validChain`, `validPath`
- **`rebase.test.ts`** (96 LOC)
- **`rebase.ts`** (94 LOC)
  - exports: `Affine`, `Size`, `coverRect`, `coversViewport`, `easeInOut`, `fitRect`, `interpolateCamera`, `rebaseIn`, `rebaseOut`
- **`unfold.test.ts`** (121 LOC)
- **`unfold.ts`** (123 LOC)
  - exports: `applyAffine`, `fitAffine`, `homeCamera`, `lerpRect`, `realAffine`, `thumbAffine`, `unfoldAmount`, `visibleRect`
- **`zoomLimits.ts`** (28 LOC)
  - exports: `INNER_FLOOR`, `MAX_REL_ZOOM`, `ROOT_FLOOR`, `zoomBaseFor`, `zoomFloorFor`

### `src/engine/canvas`

- **`Canvas.tsx`** (63 LOC)

### `src/engine/geometry`

- **`constants.ts`** (5 LOC)
  - exports: `MIN_ITEM`, `ROTATE_KNOB_PX`, `ROTATE_SNAP`, `ROTATE_STEM_PX`
- **`drawing.ts`** (61 LOC)
  - exports: `drawingHit`
- **`items.ts`** (172 LOC)
  - exports: `HANDLES`, `HANDLE_PX`, `HandleId`, `MIN_SIZE`, `handlePoint`, `hitHandle`, `hitItem`, `overlaps`, `rectFromPoints`, `resizeRect`, `sameRect`, `toItemFrame`, `visibleHandles`
- **`rotate.test.ts`** (44 LOC)
- **`rotate.ts`** (35 LOC)
  - exports: `hitRotateKnob`, `itemCenter`, `unturn`

### `src/engine/scene`

- **`carry.ts`** (5 LOC)
  - exports: `Carry`
- **`computeScene.ts`** (114 LOC)
  - exports: `Scene`, `SceneInput`, `computeScene`
- **`defaultColors.ts`** (26 LOC)
  - exports: `useDefaultColors`
- **`itemQueries.ts`** (38 LOC)
  - exports: `findItem`, `withGroups`
- **`renderContext.ts`** (29 LOC)
  - exports: `RenderContext`, `isOffScreen`, `toScreen`
- **`spaceStyle.ts`** (69 LOC)
  - exports: `GRID_CELL`, `GRID_DENSITY`, `MIN_GRID_PX`, `canvasColor`, `fitGridCell`, `frameBorderColor`, `gridColor`, `gridImage`, `gridScale`, `titleColor`

### `src/engine/scene/background`

- **`GridLines.tsx`** (223 LOC)
  - exports: `FrameGrid`, `GridSteps`, `ScreenGrid`, `gridPath`, `gridSteps`

### `src/engine/scene/objects`

- **`ObjectName.tsx`** (41 LOC)
  - exports: `ObjectName`
- **`SpaceItems.tsx`** (119 LOC)
  - exports: `SpaceItems`

### `src/engine/scene/objects/drawing`

- **`DrawingObject.tsx`** (43 LOC)

### `src/engine/scene/objects/image`

- **`imageLibrary.ts`** (140 LOC)
  - exports: `useImageVariants`, `usePreviewProgress`
- **`imageNamesContext.ts`** (5 LOC)
  - exports: `ImageNamesContext`
- **`ImageObject.tsx`** (127 LOC)
- **`imageVariants.test.ts`** (24 LOC)
- **`imageVariants.ts`** (18 LOC)
  - exports: `pickVariant`

### `src/engine/scene/objects/space`

- **`CoverImage.tsx`** (39 LOC)
  - exports: `CoverImage`
- **`Mosaic.tsx`** (47 LOC)
  - exports: `Mosaic`
- **`SpaceFrame.tsx`** (177 LOC)
  - exports: `SpaceFrame`

### `src/engine/scene/objects/text`

- **`fitText.ts`** (94 LOC)
  - exports: `fitFontSize`
- **`TextEditor.tsx`** (113 LOC)
  - exports: `TextEditor`
- **`TextObject.tsx`** (50 LOC)

### `src/engine/scene/overlays`

- **`CarryGhost.tsx`** (46 LOC)
  - exports: `CarryGhost`
- **`constants.ts`** (4 LOC)
  - exports: `GROUP_COLOR`, `LINK_COLOR`, `SELECT_DEFAULT`
- **`DashedRect.tsx`** (51 LOC)
  - exports: `DashedRect`
- **`DrawingHighlight.tsx`** (50 LOC)
- **`EraseHighlights.tsx`** (43 LOC)
  - exports: `EraseHighlights`
- **`gradientBorder.ts`** (21 LOC)
  - exports: `gradientBorder`
- **`GroupOutlines.tsx`** (43 LOC)
  - exports: `GroupOutlines`
- **`HoverHighlight.tsx`** (26 LOC)
  - exports: `HoverHighlight`
- **`LinkBadges.tsx`** (59 LOC)
  - exports: `LinkBadges`
- **`LiveStroke.tsx`** (30 LOC)
  - exports: `LiveStroke`
- **`SelectionHandles.tsx`** (80 LOC)
  - exports: `SelectionHandles`
- **`SelectionOutlines.tsx`** (43 LOC)
  - exports: `SelectionOutlines`

### `src/engine/viewport`

- **`baseTypes.ts`** (13 LOC)
  - exports: `ViewportBase`, `ViewportCore`, `ViewportInteraction`, `ViewportSelection`
- **`constants.ts`** (7 LOC)
  - exports: `EXIT_PADDING`, `EXIT_PRESSURE`, `HOVER_ENTER_MS`, `PRESSURE_RESET_MS`, `TRANSITION_LOCK_MS`, `ZOOM_STEP`
- **`controller.ts`** (16 LOC)
  - exports: `ViewportController`
- **`interactionTypes.ts`** (28 LOC)
  - exports: `DragState`, `Menu`, `Renaming`
- **`slots.ts`** (29 LOC)
  - exports: `ContextMenuProps`, `ViewportSlots`
- **`useViewport.ts`** (127 LOC)
  - exports: `useViewport`
- **`Viewport.tsx`** (319 LOC)

### `src/engine/viewport/hooks`

- **`useCanvasHandle.ts`** (39 LOC)
  - exports: `useCanvasHandle`
- **`useCarryInto.ts`** (90 LOC)
  - exports: `useCarryInto`
- **`useInteractionState.ts`** (100 LOC)
  - exports: `useInteractionState`
- **`useModifierKeys.ts`** (35 LOC)
  - exports: `useModifierKeys`
- **`useSelectionColor.ts`** (24 LOC)
  - exports: `useSelectionColor`
- **`useViewportActions.ts`** (136 LOC)
  - exports: `useViewportActions`
- **`useViewportKeys.ts`** (160 LOC)
  - exports: `useViewportKeys`
- **`useViewportSelection.ts`** (20 LOC)
  - exports: `useViewportSelection`

### `src/engine/viewport/import`

- **`imagePaste.ts`** (15 LOC)
  - exports: `pasteImagePaths`, `setImagePaste`
- **`useImageImport.ts`** (343 LOC)
  - exports: `useImageImport`

### `src/engine/viewport/navigation`

- **`useNavigationSync.ts`** (120 LOC)
  - exports: `useNavigationSync`
- **`useWheel.ts`** (49 LOC)
  - exports: `useWheel`
- **`useZoomNavigation.ts`** (312 LOC)
  - exports: `useZoomNavigation`

### `src/engine/viewport/pointer`

- **`clickHandlers.ts`** (65 LOC)
  - exports: `onContextMenu`, `onDoubleClick`
- **`endPointer.ts`** (134 LOC)
  - exports: `endPointer`
- **`fromOverlay.ts`** (5 LOC)
  - * True when the event started inside a panel drawn over the canvas. */
  - exports: `fromOverlay`
- **`onPointerDown.ts`** (174 LOC)
  - exports: `onPointerDown`
- **`onPointerMove.ts`** (172 LOC)
  - exports: `onPointerMove`

### `src/engine/viewport/tools`

- **`brushTool.ts`** (48 LOC)
  - exports: `finishStroke`
- **`eraserTool.ts`** (50 LOC)
  - exports: `eraseAt`
- **`mouseShortcuts.ts`** (71 LOC)
  - exports: `executeMouseShortcut`

### `src/engine/viewport/ui`

- **`EraserCursor.tsx`** (48 LOC)
- **`MarqueeRect.tsx`** (17 LOC)
  - exports: `MarqueeRect`
- **`RenameInput.tsx`** (44 LOC)
  - exports: `RenameInput`
- **`TextEditOverlay.tsx`** (28 LOC)
  - exports: `TextEditOverlay`
- **`ZoomPanel.tsx`** (139 LOC)

## feature: other — 111 files, 10360 LOC

### `src/features/app-behavior/lifecycle`

- **`actions.ts`** (36 LOC)
  - exports: `applyRunOnStartup`, `copyDiagnostics`, `showLogs`
- **`LifecycleEvents.tsx`** (123 LOC)

### `src/features/app-behavior/updates`

- **`UpdateDialog.tsx`** (131 LOC)
- **`UpdateEvents.tsx`** (34 LOC)

### `src/features/app-behavior/window`

- **`WindowControls.tsx`** (42 LOC)
- **`WindowSwitcher.tsx`** (64 LOC)
- **`WindowSync.tsx`** (29 LOC)

### `src/features/canvas/context-menu`

- **`Flyout.tsx`** (64 LOC)
  - exports: `Flyout`
- **`Heading.tsx`** (10 LOC)
  - exports: `Heading`
- **`menuModel.ts`** (102 LOC)
  - exports: `MenuContext`, `MenuModel`, `describeMenu`
- **`ViewportContextMenu.tsx`** (86 LOC)
  - exports: `ViewportContextMenu`

### `src/features/canvas/context-menu/sections`

- **`AddSection.tsx`** (48 LOC)
  - exports: `AddSection`
- **`ArrangeSection.tsx`** (43 LOC)
  - exports: `ArrangeSection`
- **`EditSection.tsx`** (88 LOC)
  - exports: `EditSection`
- **`SpacesSection.tsx`** (87 LOC)
  - exports: `SpacesSection`

### `src/features/canvas/steps`

- **`StepPanel.tsx`** (245 LOC)

### `src/features/canvas/toolbar`

- **`Hotkeys.tsx`** (156 LOC)
- **`Toolbar.tsx`** (409 LOC)

### `src/features/content/import`

- **`ImportDialogs.tsx`** (74 LOC)
- **`UrlImportDialog.tsx`** (70 LOC)

### `src/features/content/library`

- **`ImagePicker.tsx`** (141 LOC)

### `src/features/editing`

- **`actions.ts`** (28 LOC)
  - exports: `arrangeSelection`, `canRemoveFromSpace`, `copySelection`, `countContents`, `cutSelection`, `duplicateSelection`, `duplicateSelectionAsLink`, `goToOriginal`, `goToPlacement`, `isOneGroup`, `moveContentsOut`, `pasteAsLink`, `pasteClipboard`, `removeFromSpace`, `requestDelete`, `rotateSelection`, `scaleSelection`

### `src/features/editing/batch-rename`

- **`BatchRenameDialog.tsx`** (133 LOC)

### `src/features/editing/clipboard`

- **`clipboardActions.ts`** (183 LOC)
  - exports: `copySelection`, `cutSelection`, `duplicateSelection`, `duplicateSelectionAsLink`, `pasteAsLink`, `pasteClipboard`
- **`ClipboardShortcuts.tsx`** (97 LOC)
- **`pasteLayout.ts`** (39 LOC)
  - exports: `layoutRight`

### `src/features/editing/selection`

- **`actionHelpers.ts`** (29 LOC)
  - exports: `Point`, `byStacking`, `items`, `select`, `selectedPlacements`

### `src/features/editing/transform`

- **`transform.ts`** (66 LOC)
  - exports: `minimumRect`, `resetRotation`, `resetSize`, `stepRotation`

### `src/features/first-use/dashboard`

- **`BackgroundMenu.tsx`** (126 LOC)
- **`Dashboard.tsx`** (59 LOC)
- **`DashboardBackdrop.tsx`** (55 LOC)
  - exports: `DashboardBackdrop`
- **`dashboardStats.test.ts`** (24 LOC)
- **`dashboardStats.ts`** (77 LOC)
  - exports: `Kind`, `LABELS`, `NO_SIZES`, `ProjectSummary`, `countsFor`, `summarizeProjects`, `totalBytes`, `totalCount`
- **`KindIcon.tsx`** (25 LOC)
  - exports: `KindIcon`
- **`NewProjectDialog.tsx`** (64 LOC)
  - exports: `NewProjectDialog`
- **`projectActions.ts`** (17 LOC)
  - exports: `askDeleteProject`
- **`ProjectCard.tsx`** (105 LOC)
  - exports: `ProjectCard`
- **`ProjectEditor.tsx`** (118 LOC)
- **`ProjectsSection.tsx`** (87 LOC)
  - exports: `ProjectsSection`
- **`ProjectStatLine.tsx`** (25 LOC)
  - exports: `ProjectStatLine`
- **`useDashboardEscape.ts`** (18 LOC)
  - exports: `useDashboardEscape`
- **`useProjectSummaries.ts`** (10 LOC)
  - exports: `useProjectSummaries`

### `src/features/first-use/wizard`

- **`FirstRunSetup.tsx`** (452 LOC)

### `src/features/navigation/breadcrumbs`

- **`Breadcrumbs.tsx`** (89 LOC)

### `src/features/navigation/linked`

- **`navigateActions.ts`** (55 LOC)
  - exports: `goToOriginal`, `goToPlacement`

### `src/features/navigation/tree`

- **`dragFeedback.ts`** (84 LOC)
  - exports: `beginDragWatch`, `holds`, `useTreeDragStore`
- **`ExpandToSelection.tsx`** (21 LOC)
- **`treeActions.ts`** (136 LOC)
  - exports: `expandToSelection`, `goHome`, `isInside`, `moveInto`, `newSpaceRect`
- **`TreeMenu.tsx`** (212 LOC)
  - exports: `TreeMenu`
- **`TreeNode.tsx`** (236 LOC)
  - exports: `TreeNode`
- **`TreePanel.tsx`** (207 LOC)
- **`TreeRenameInput.tsx`** (33 LOC)
  - exports: `TreeRenameInput`
- **`types.ts`** (15 LOC)
  - exports: `MenuState`, `TreeControls`

### `src/features/organization/auto-layout`

- **`ArrangePanel.tsx`** (40 LOC)

### `src/features/organization/search`

- **`SearchBar.tsx`** (140 LOC)
  - exports: `SEARCH_INPUT_ID`

### `src/features/organization/spaces`

- **`spaceActions.ts`** (105 LOC)
  - exports: `arrangeSelection`, `removeFromSpace`, `rotateSelection`, `scaleSelection`
- **`spaceRules.test.ts`** (26 LOC)
- **`spaceRules.ts`** (41 LOC)
  - exports: `canRemoveFromSpace`, `frameIn`, `isOneGroup`

### `src/features/personalization/appearance`

- **`IconAccentSync.tsx`** (49 LOC)
- **`LookSync.tsx`** (24 LOC)
- **`PlainColorsIndicator.tsx`** (23 LOC)

### `src/features/personalization/changelog`

- **`ChangelogDialog.tsx`** (31 LOC)
- **`changelogStore.ts`** (15 LOC)
  - exports: `useChangelogDialog`
- **`ChangelogView.tsx`** (137 LOC)

### `src/features/personalization/notices`

- **`Notices.tsx`** (63 LOC)

### `src/features/personalization/quick-actions`

- **`quickSlotModel.tsx`** (199 LOC)
  - exports: `DescribeContext`, `Shown`, `decodeAction`, `describeSlot`, `encodeAction`, `rotateLabel`, `scaleLabel`
- **`QuickSlotPicker.tsx`** (360 LOC)
- **`RadialMenu.tsx`** (247 LOC)
- **`RadialOptions.tsx`** (79 LOC)
- **`runQuickSlot.ts`** (85 LOC)
  - exports: `runQuickSlot`

### `src/features/personalization/settings`

- **`index.ts`** (9 LOC)
  - exports: `default as IconAccentSync`, `default as LookSync`, `default as PlainColorsIndicator`, `default as SettingsButton`, `default as SettingsPage`, `default as SettingsSearch`, `default as SettingsSync`, `useSettingsPage`
- **`matching.ts`** (26 LOC)
  - exports: `matches`, `settingProps`
- **`pageStore.ts`** (27 LOC)
  - exports: `useSettingsPage`
- **`SettingRow.tsx`** (35 LOC)
- **`SettingsButton.tsx`** (37 LOC)
- **`SettingsPage.tsx`** (257 LOC)
- **`SettingsSearch.tsx`** (46 LOC)
- **`SettingsSync.tsx`** (34 LOC)
- **`Subsection.tsx`** (20 LOC)
- **`types.ts`** (3 LOC)
  - * What every settings section is given. */
  - exports: `SectionProps`

### `src/features/personalization/settings/sections`

- **`AboutSection.tsx`** (37 LOC)
- **`AppearanceSection.tsx`** (357 LOC)
- **`DiagnosticsSection.tsx`** (43 LOC)
- **`GeneralSection.tsx`** (115 LOC)
- **`LibrarySection.tsx`** (128 LOC)
- **`NoticesSection.tsx`** (59 LOC)
- **`ProfileSection.tsx`** (46 LOC)
- **`ShortcutsSection.tsx`** (193 LOC)
  - exports: `ShortcutsSection`
- **`TagManagerSection.tsx`** (197 LOC)
- **`WorkspaceSection.tsx`** (132 LOC)

### `src/features/personalization/shortcuts`

- **`ShortcutCaptureDialog.tsx`** (228 LOC)

### `src/features/safety/backup`

- **`BackupEvents.tsx`** (81 LOC)
- **`BackupLimits.tsx`** (47 LOC)
- **`BackupManagerDialog.tsx`** (606 LOC)
- **`BackupMeter.tsx`** (38 LOC)
- **`restore.ts`** (126 LOC)
  - exports: `askReset`, `askRestore`, `noteAfterReload`, `showAfterReload`
- **`sizes.ts`** (7 LOC)
  - exports: `compactBytes`

### `src/features/safety/project-files`

- **`projectFiles.ts`** (88 LOC)
  - exports: `askExportProject`, `askImportProject`, `isProjectFile`

### `src/features/safety/storage`

- **`kinds.ts`** (28 LOC)
  - exports: `STORAGE_BAR`, `STORAGE_LABEL`, `STORAGE_SWATCH`
- **`StorageBar.tsx`** (32 LOC)
- **`StorageOverview.tsx`** (39 LOC)
- **`StorageSummary.tsx`** (44 LOC)
  - exports: `StorageList`
- **`StorageSwatch.tsx`** (40 LOC)
- **`trash.ts`** (38 LOC)
  - exports: `TrashStats`, `trashStats`
- **`useFootprint.ts`** (32 LOC)
  - exports: `useFootprint`
- **`useStorage.ts`** (68 LOC)
  - exports: `StorageView`, `useStorage`
- **`useUnused.ts`** (29 LOC)
  - exports: `useUnused`

### `src/features/safety/trash`

- **`deleteActions.ts`** (98 LOC)
  - exports: `countContents`, `moveContentsOut`, `requestDelete`
- **`DeleteShortcut.tsx`** (59 LOC)
- **`TrashButton.tsx`** (27 LOC)
- **`TrashDialog.tsx`** (133 LOC)

## feature: workspaces — 88 files, 4648 LOC

### `src/features/workspaces`

- **`index.ts`** (37 LOC)
  - Logic only. No components here: see ui.ts.
  - exports: `COLLAPSED_SIZE`, `DOCK_EDGES`, `MAX_NAME`, `OPEN_MAX`, `OPEN_MIN`, `PANELS`, `PANEL_IDS`, `PROFLO_THEME`, `applyCollapse`, `baseId`, `closePanel`, `currentDock`, `enterNewProject`, `layoutSignature`, `layoutState`, `loadLayout`, `openCanvas`, `openInNewViewport`, `openNewPanel`, `openPanel`, `openPanelIn`, `pathToSpace`, `resetDockLayout`, `saveLayout`, `setDockGetter`, `setOpenViewportHandler`, `setResetHandler`, `toggleCollapse`, `type NewPanelKind`, `type PanelId`, `useAppDock`, `useCollapseStore`, `useGroupCollapsed`, `useLayoutsStore`, `widthWithin`
- **`ui.ts`** (6 LOC)
  - exports: `default as FollowingCanvas`, `default as HeaderActions`, `default as LayoutsMenu`, `default as PanelTab`, `default as PanelsMenu`

### `src/features/workspaces/details`

- **`DetailsPanel.tsx`** (36 LOC)
- **`Developer.tsx`** (34 LOC)
  - exports: `Developer`
- **`developerRows.ts`** (61 LOC)
  - exports: `developerRows`
- **`index.ts`** (2 LOC)
  - exports: `default as DetailsPanel`
- **`MultiDetails.tsx`** (81 LOC)
  - exports: `MultiDetails`

### `src/features/workspaces/details/annotation`

- **`annotationEdits.test.ts`** (45 LOC)
- **`annotationEdits.ts`** (25 LOC)
  - exports: `DrawingData`, `patchStrokes`, `patchText`, `shownTextSize`
- **`annotationShared.ts`** (8 LOC)
  - exports: `Annotation`, `ApplyText`, `FIELDSET`
- **`DrawingFields.tsx`** (51 LOC)
  - exports: `DrawingFields`
- **`TextBoxSection.tsx`** (45 LOC)
  - exports: `TextBoxSection`
- **`TextFields.tsx`** (40 LOC)
  - exports: `TextFields`
- **`TypographySection.tsx`** (139 LOC)
  - exports: `TypographySection`

### `src/features/workspaces/details/fields`

- **`ColorField.tsx`** (58 LOC)
- **`ColorPicker.tsx`** (38 LOC)
  - exports: `ColorPicker`
- **`colorPresets.ts`** (13 LOC)
  - exports: `PRESETS`
- **`CoverField.tsx`** (61 LOC)
  - exports: `CoverField`
- **`hexEdit.test.ts`** (30 LOC)
- **`hexEdit.ts`** (15 LOC)
  - exports: `HexEdit`, `interpretHex`
- **`HexInput.tsx`** (44 LOC)
  - exports: `HexInput`
- **`ThumbnailField.tsx`** (106 LOC)
  - exports: `ThumbnailField`
- **`TitleField.tsx`** (30 LOC)
  - exports: `TitleField`
- **`useCommitOnRelease.test.ts`** (29 LOC)
- **`useCommitOnRelease.ts`** (41 LOC)
  - exports: `useCommitOnRelease`

### `src/features/workspaces/details/item`

- **`ItemActions.tsx`** (117 LOC)
  - exports: `ItemActions`
- **`ItemDetails.test.tsx`** (142 LOC)
- **`ItemDetails.tsx`** (143 LOC)
  - exports: `ItemDetails`
- **`ItemInfo.tsx`** (58 LOC)
  - exports: `ItemInfo`
- **`itemKind.test.ts`** (16 LOC)
- **`itemKind.ts`** (20 LOC)
  - exports: `ItemKind`, `KIND_LABEL`, `itemKind`
- **`itemTypes.ts`** (7 LOC)
  - exports: `Appearances`, `Library`, `SpaceItem`
- **`KindHeader.tsx`** (30 LOC)
  - exports: `KindHeader`
- **`LinkedNotice.tsx`** (72 LOC)
  - exports: `LinkedNotice`

### `src/features/workspaces/details/sections`

- **`cropMath.test.ts`** (37 LOC)
- **`cropMath.ts`** (52 LOC)
  - exports: `Crop`, `Edges`, `MIN_VISIBLE`, `cropFromEdges`, `edgesFromCrop`, `parsePercent`, `room`, `round`
- **`HideInTreeToggle.tsx`** (23 LOC)
  - exports: `HideInTreeToggle`
- **`ImageAdjust.tsx`** (77 LOC)
  - exports: `ImageAdjust`
- **`ImportedFrom.tsx`** (73 LOC)
  - exports: `ImportedFrom`
- **`NumberField.tsx`** (54 LOC)
  - exports: `NumberField`
- **`resizeRect.test.ts`** (28 LOC)
- **`resizeRect.ts`** (23 LOC)
  - exports: `resizeAroundCenter`
- **`SpaceAppearance.tsx`** (45 LOC)
  - exports: `SpaceAppearance`
- **`suggestTags.test.ts`** (22 LOC)
  - suggestTags.test.ts
- **`suggestTags.ts`** (18 LOC)
  - exports: `suggestTags`
- **`TagRow.tsx`** (57 LOC)
  - exports: `TagRow`
- **`TagsSection.tsx`** (113 LOC)
  - exports: `TagsSection`
- **`tagStyles.ts`** (3 LOC)
  - exports: `INPUT`
- **`TransformSection.tsx`** (133 LOC)
  - exports: `TransformSection`

### `src/features/workspaces/dock`

- **`AddToDock.tsx`** (121 LOC)
- **`defaultLayout.ts`** (25 LOC)
  - exports: `buildDefaultLayout`, `resetToDefaultLayout`
- **`dockAccess.ts`** (13 LOC)
  - exports: `currentDock`, `setDockGetter`
- **`dockConfig.ts`** (15 LOC)
  - exports: `DOCK_EDGES`, `PROFLO_THEME`
- **`TabOverflow.tsx`** (98 LOC)
- **`useAppDock.ts`** (156 LOC)
  - exports: `NewPanelKind`, `useAppDock`
- **`useDockMaximize.ts`** (37 LOC)
  - exports: `useDockMaximize`
- **`useHiddenTabs.ts`** (57 LOC)
  - exports: `useHiddenTabs`

### `src/features/workspaces/dock/collapse`

- **`applyCollapse.ts`** (69 LOC)
  - exports: `applyCollapse`, `toggleCollapse`
- **`collapseConstants.ts`** (9 LOC)
  - * How thick a collapsed dock is along the axis it collapses on. */
  - exports: `COLLAPSED_SIZE`, `OPEN_MAX`, `OPEN_MIN`
- **`collapseStore.ts`** (67 LOC)
  - exports: `CollapsedMap`, `SavedSize`, `useCollapseStore`
- **`gridPlan.test.ts`** (67 LOC)
- **`gridPlan.ts`** (67 LOC)
  - exports: `GridNode`, `Limits`, `leafIds`, `openLimits`, `planLimits`
- **`useGroupCollapsed.ts`** (14 LOC)
  - exports: `useGroupCollapsed`

### `src/features/workspaces/focus`

- **`FocusButton.tsx`** (38 LOC)

### `src/features/workspaces/layouts`

- **`LayoutRow.tsx`** (80 LOC)
- **`layoutSignature.ts`** (10 LOC)
  - exports: `layoutSignature`
- **`LayoutsMenu.tsx`** (169 LOC)
- **`layoutsStore.ts`** (180 LOC)
  - exports: `MAX_NAME`, `useLayoutsStore`
- **`layoutState.ts`** (6 LOC)
  - *
  - exports: `layoutState`
- **`normalizeLayout.test.ts`** (31 LOC)
- **`normalizeLayout.ts`** (21 LOC)
  - * Sizes are compared in steps of this many pixels, so a rounding jitter is not a
  - exports: `SIZE_STEP`, `normalizeLayout`
- **`parseLayouts.ts`** (62 LOC)
  - exports: `ParsedLayouts`, `parseLayoutsFile`, `readCollapsed`
- **`resetLayout.ts`** (14 LOC)
  - exports: `resetDockLayout`, `setResetHandler`
- **`SavedLayouts.tsx`** (120 LOC)
- **`SaveLayoutForm.tsx`** (46 LOC)
- **`types.ts`** (9 LOC)
  - exports: `SavedLayout`

### `src/features/workspaces/panels`

- **`FollowingCanvas.tsx`** (33 LOC)
- **`HeaderActions.tsx`** (114 LOC)
- **`layoutPersistence.ts`** (17 LOC)
  - exports: `loadLayout`, `saveLayout`
- **`panelActions.test.ts`** (15 LOC)
- **`panelActions.tsx`** (119 LOC)
  - exports: `closePanel`, `openCanvas`, `openNewPanel`, `openPanel`, `openPanelIn`, `widthWithin`
- **`panelDefs.tsx`** (43 LOC)
  - exports: `PANELS`, `PANEL_IDS`, `PanelDef`, `PanelId`, `baseId`
- **`PanelsMenu.tsx`** (137 LOC)
- **`PanelTab.tsx`** (63 LOC)

### `src/features/workspaces/viewports`

- **`newProject.ts`** (10 LOC)
  - exports: `enterNewProject`
- **`openViewport.ts`** (14 LOC)
  - exports: `openInNewViewport`, `setOpenViewportHandler`
- **`pathToSpace.test.ts`** (24 LOC)
- **`pathToSpace.ts`** (20 LOC)
  - * The shortest path of space ids from the root to a space, or null if it cannot 
  - exports: `pathToSpace`

## ipc (Tauri bridge) — 16 files, 744 LOC

### `src/ipc`

- **`app.ts`** (19 LOC)
  - exports: `getAppVersion`, `getDataFolder`, `openDataFolder`, `systemHour24`
- **`assets.ts`** (129 LOC)
  - exports: `addLibraryImages`, `clearCover`, `clearSystemClipboard`, `expandDrop`, `imageVariant`, `importImages`, `importUrl`, `listAssets`, `onFilesDropped`, `pickFolder`, `pickImages`, `readClipboardImages`, `scanFolder`, `setCover`, `stageDrop`
- **`backup.ts`** (135 LOC)
  - exports: `BackupPreview`, `SaveKind`, `backupNow`, `chooseBackupFolder`, `defaultBackupFolder`, `deleteBackup`, `exportLibrary`, `getBackupStatus`, `inspectBackup`, `listBackups`, `onBackupBlocked`, `onBackupDone`, `onBackupError`, `onBackupFileOpened`, `onBackupProgress`, `onBackupStarted`, `pickBackupFile`, `pinBackup`, `resetAllData`, `restoreBackup`, `revealBackup`, `takePendingOpen`, `verifyBackup`
- **`dashboard.ts`** (44 LOC)
  - exports: `Footprint`, `UnusedContent`, `clearPreviews`, `clearUnusedContent`, `deleteAllContent`, `lastBackupTime`, `libraryFootprint`, `unusedContent`
- **`index.ts`** (3 LOC)
  - exports: `Channel`, `convertFileSrc`, `emit`, `invoke`, `listen`
- **`kv.ts`** (11 LOC)
  - exports: `loadKv`, `saveKv`
- **`library.ts`** (197 LOC)
  - exports: `addTag`, `convertToSpace`, `createContent`, `createImage`, `createProject`, `createSpace`, `createTag`, `deletePlacement`, `deletePlacements`, `deleteProject`, `deleteTag`, `dissolveSpace`, `groupPlacements`, `loadSnapshot`, `movePlacements`, `moveToNewSpace`, `redo`, `removeTag`, `renameObject`, `renameObjects`, `renameTag`, `restackPlacements`, `seedSample`, `setHideInTree`, `setObjectBackground`, `setObjectBorder`, `setObjectData`, `setPlacementCrop`, `setPlacementRect`, `setPlacementRects`, `setPlacementRotation`, `setThumbnail`, `stackPlacements`, `undo`, `ungroupPlacements`
- **`lifecycle.ts`** (32 LOC)
  - exports: `diagnosticsSummary`, `logUiError`, `onTrayCheckUpdates`, `openLogsFolder`, `setRunOnStartup`, `takeTrayNotice`, `takeUncleanExit`
- **`organize.ts`** (28 LOC)
  - exports: `copyPlacements`, `deleteForever`, `emptyTrash`, `linkPlacements`, `restoreFromTrash`
- **`project.ts`** (48 LOC)
  - exports: `ExportSummary`, `ProjectPreview`, `exportProject`, `importProject`, `inspectProject`, `pickProjectFile`, `projectExportSummary`
- **`session.ts`** (11 LOC)
  - exports: `loadSession`, `saveSession`
- **`settings.ts`** (20 LOC)
  - exports: `SavedSettings`, `loadSettings`, `saveSettings`
- **`sync.ts`** (14 LOC)
  - exports: `announceLibraryChanged`, `onLibraryChanged`
- **`updates.ts`** (24 LOC)
  - exports: `checkForUpdate`, `prepareUpdateRestart`, `restartApp`
- **`window.ts`** (10 LOC)
  - exports: `closeWindow`, `minimizeWindow`, `newWindow`, `toggleMaximizeWindow`
- **`windowLabel.ts`** (19 LOC)
  - exports: `IS_MAIN`, `WINDOW_LABEL`, `scoped`

## lib (utils) — 6 files, 115 LOC

### `src/lib`

- **`format.test.ts`** (30 LOC)
- **`format.ts`** (34 LOC)
  - * "1.5 KB", "250 MB". */
  - exports: `formatBytes`, `plural`, `timeAgo`
- **`parseDraft.test.ts`** (21 LOC)
- **`parseDraft.ts`** (21 LOC)
  - * A number rounded to one decimal, as text. */
  - exports: `parseDraft`, `show`
- **`utils.test.ts`** (7 LOC)
- **`utils.ts`** (2 LOC)
  - exports: `cn`

## model (domain logic) — 53 files, 5143 LOC

### `src/model`

- **`annotations.ts`** (103 LOC)
  - exports: `DEFAULT_TEXT`, `DrawingData`, `Stroke`, `TextData`, `parseDrawing`, `parseText`, `strokePath`
- **`autoLayout.test.ts`** (74 LOC)
- **`autoLayout.ts`** (126 LOC)
  - exports: `LayoutItem`, `LayoutMode`, `autoLayout`
- **`backupLimits.test.ts`** (140 LOC)
- **`backupLimits.ts`** (120 LOC)
  - exports: `DEFAULT_TARGET_SHARE`, `GB`, `LIMIT_HEADROOM`, `MB`, `Outlook`, `RemovalInput`, `Scale`, `bytesToMb`, `limitOutlook`, `minLimitBytes`, `previewDeletions`, `roundUp`, `sliderFloor`, `sliderScale`, `targetFor`
- **`backupRows.test.ts`** (18 LOC)
- **`backupRows.ts`** (42 LOC)
  - * What kind of history entry a row is. Safety copies are made before a restore o
  - exports: `BACKUP_KINDS`, `BackupKind`, `BackupRow`, `KIND_LABEL`, `isSafety`
- **`backupSettings.test.ts`** (123 LOC)
- **`backupStatus.test.ts`** (74 LOC)
- **`backupStatus.ts`** (61 LOC)
  - * What the Vault holds against its limits, as the backend reports it. */
  - exports: `BackupBlocked`, `BackupStatus`, `MeterState`, `NEAR_LIMIT`, `meterFraction`, `meterState`, `totalBytes`
- **`changelog.test.ts`** (41 LOC)
- **`changelog.ts`** (34 LOC)
  - exports: `ChangelogGroup`, `ChangelogRelease`, `parseChangelog`
- **`color.test.ts`** (60 LOC)
- **`color.ts`** (72 LOC)
  - * Turns "#abc", "ABC" or "#AABBCC" into "#aabbcc". Null if it is not a hex color
  - exports: `gridOn`, `hexToRgb`, `hslToHex`, `isDark`, `luminance`, `mixHex`, `normalizeHex`, `rgbToHex`, `textOn`
- **`derivedSpaceStore.test.ts`** (124 LOC)
- **`deriveSpaceStore.ts`** (191 LOC)
  - exports: `deriveSpaceStore`, `hueFor`
- **`filter.test.ts`** (68 LOC)
- **`filter.ts`** (128 LOC)
  - exports: `EMPTY_FILTER`, `FILTER_KINDS`, `Filter`, `FilterKind`, `FilterResult`, `computeFiltered`, `isFilterActive`
- **`geometry.ts`** (5 LOC)
  - exports: `Camera`, `Point`
- **`hideInTree.test.ts`** (39 LOC)
- **`history.test.ts`** (54 LOC)
- **`history.ts`** (52 LOC)
  - * One edit made this session, as the History panel lists it. */
  - exports: `EMPTY_HISTORY`, `History`, `HistoryEntry`, `reconcile`, `recordAction`, `stepBack`, `stepForward`, `stepsTo`
- **`iconAccent.test.ts`** (84 LOC)
- **`iconAccent.ts`** (307 LOC)
  - * The colors found in the app icon, and the CSS built from them. Pure: no DOM. *
  - exports: `IconPalette`, `ctaCss`, `customAccentCss`, `hslToRgb`, `samplePalette`, `toHsl`
- **`library.test.ts`** (86 LOC)
- **`library.ts`** (338 LOC)
  - exports: `Applied`, `Edit`, `Id`, `LibraryObject`, `LibraryState`, `NewNode`, `Pile`, `Placement`, `PlacementMove`, `PlacementRect`, `ROOT_ID`, `Snapshot`, `Tag`, `TagLink`, `appearancesOf`, `applyEdits`, `createdObjectId`, `createdPlacementIds`, `emptyLibrary`, `fromSnapshot`, `isLinkPlacement`, `placementsIn`, `trashId`, `trashedPlacements`
- **`libraryColors.test.ts`** (66 LOC)
- **`notices.test.ts`** (25 LOC)
- **`notices.ts`** (66 LOC)
  - * The kinds of notice that can be switched off one by one. */
  - exports: `NOTICE_KINDS`, `NOTICE_LABELS`, `NoticeKind`, `ToggleNoticeKind`, `noticeKindFor`
- **`planToLibrary.ts`** (42 LOC)
  - exports: `planToLibrary`
- **`samplePlan.test.ts`** (102 LOC)
- **`samplePlan.ts`** (160 LOC)
  - exports: `DEFAULT_SAMPLE`, `SampleOptions`, `buildSamplePlan`
- **`session.test.ts`** (81 LOC)
- **`session.ts`** (76 LOC)
  - exports: `DEFAULT_SESSION`, `SavedCamera`, `SavedNav`, `Session`, `parseSession`
- **`settings.look.test.ts`** (40 LOC)
- **`settings.test.ts`** (41 LOC)
- **`settings.ts`** (377 LOC)
  - exports: `ACCENTS`, `ALL_SETTINGS_FILED`, `AUTO_BACKUP_KEEP`, `AUTO_BACKUP_MINUTES`, `AccentChoice`, `CLOCK_FORMATS`, `ClockFormat`, `DEFAULT_BACKUP_LIMIT_MB`, `DEFAULT_BACKUP_TARGET_MB`, `DEFAULT_SETTINGS`, `GRID_LEVEL_DEFAULT`, `GRID_LEVEL_MAX`, `GRID_LEVEL_MIN`, `MACHINE_LOCAL_KEYS`, `MAX_BACKUP_KEEP`, `MAX_BACKUP_LIMIT_MB`, `MAX_BACKUP_MINUTES`, `MAX_PROFILE_NAME`, `MIN_BACKUP_KEEP`, `MIN_BACKUP_LIMIT_MB`, `MIN_BACKUP_MINUTES`, `PORTABLE_KEYS`, `Settings`, `THEMES`, `ThemeChoice`, `UNLOCK_KEYS`, `UnlockKey`, `joinSettings`, `parseSettings`, `splitSettings`, `unlockKeyName`
- **`settingsSplit.test.ts`** (103 LOC)
- **`space.ts`** (115 LOC)
  - exports: `ChildSpaceItem`, `Crop`, `DrawingItem`, `ImageAsset`, `ImageItem`, `ImageVariant`, `Rect`, `Space`, `SpaceItem`, `SpaceStore`, `TextItem`, `findChildItem`, `unionRect`
- **`stats.test.ts`** (49 LOC)
- **`stats.ts`** (71 LOC)
  - exports: `Counts`, `Described`, `tally`
- **`storage.test.ts`** (51 LOC)
- **`storage.ts`** (66 LOC)
  - * The kinds of thing ProFlo stores on disk, in the order they are drawn. */
  - exports: `STORAGE_KINDS`, `StorageBreakdown`, `StorageBytes`, `StorageKind`, `StorageSlice`, `contentStats`, `imagesTotal`, `storageBreakdown`
- **`tags.test.ts`** (74 LOC)
- **`tags.ts`** (124 LOC)
  - exports: `TagState`, `allTags`, `applyTagEdits`, `emptyTags`, `findTagByName`, `tagsFromSnapshot`, `tagsOf`, `usageCount`
- **`thumbnailLayout.test.ts`** (47 LOC)
- **`thumbnailLayout.ts`** (57 LOC)
  - exports: `PackedThumbnail`, `packThumbnail`
- **`thumbnailMode.test.ts`** (41 LOC)
- **`thumbnailMode.ts`** (116 LOC)
  - exports: `THUMB_LAYOUTS`, `ThumbLayout`, `ThumbLayoutChoice`, `ThumbMode`, `ThumbSetting`, `ThumbSource`, `layoutThumbnail`, `parseThumbMode`, `resolveThumbMode`, `setDefaultThumbnail`, `squareMosaic`
- **`trash.test.ts`** (80 LOC)

### `src/model/shortcuts`

- **`blocked.ts`** (90 LOC)
  - *
  - exports: `blockedReason`
- **`guards.ts`** (26 LOC)
  - * True when the target is somewhere text is typed. */
  - exports: `dialogOpen`, `isTyping`, `mouseShortcutBlocked`
- **`registry.ts`** (393 LOC)
  - *
  - exports: `CATEGORIES`, `Category`, `DEFAULTS`, `DEFINITIONS`, `FIXED`, `ShortcutId`, `conflictFor`, `eventToCombo`, `formatCombo`, `isCombo`, `modifierLabel`, `modifiersOf`, `mouseEventToCombo`

## other — 3 files, 19 LOC

### `src`

- **`main.tsx`** (11 LOC)
- **`test-setup.ts`** (6 LOC)
- **`vite-env.d.ts`** (2 LOC)
  - / <reference types="vite/client" />

## stores (state) — 41 files, 2972 LOC

### `src/stores`

- **`assets.ts`** (44 LOC)
  - exports: `useAssetStore`
- **`backupUi.test.ts`** (116 LOC)
- **`backupUi.ts`** (96 LOC)
  - exports: `Saving`, `openBackupManager`, `useBackupUiStore`
- **`batchRename.ts`** (17 LOC)
  - exports: `BatchRenameItem`, `useBatchRenameStore`
- **`brush.ts`** (154 LOC)
  - exports: `BrushPreset`, `useBrushStore`
- **`canvas.ts`** (116 LOC)
  - exports: `EMPTY_PATH`, `getCanvasTool`, `setCanvasTool`, `useCanvasStore`, `useCanvasTool`
- **`canvasHandles.ts`** (23 LOC)
  - * What a canvas lets quick slots do on it. Each mounted canvas registers its own
  - exports: `CanvasHandle`, `getCanvasHandle`, `registerCanvasHandle`
- **`clipboard.ts`** (18 LOC)
  - exports: `useClipboardStore`
- **`confirm.ts`** (25 LOC)
  - exports: `ConfirmRequest`, `useConfirmStore`
- **`cursor.ts`** (6 LOC)
  - * Where the pointer is over the canvas, in the current space's coordinates. Not 
  - exports: `cursor`
- **`dashboard.ts`** (65 LOC)
  - exports: `useDashboardStore`
- **`dashboardBg.ts`** (49 LOC)
  - exports: `useDashboardBgStore`
- **`eraser.ts`** (36 LOC)
  - exports: `MAX_ERASER`, `MIN_ERASER`, `useEraserStore`
- **`erasing.ts`** (8 LOC)
  - exports: `useErasingStore`
- **`feed.ts`** (82 LOC)
  - exports: `FeedEvent`, `MAX_EVENTS`, `NOTICE_MS`, `pushEvent`, `useFeedStore`
- **`filter.ts`** (103 LOC)
  - exports: `useFilterResult`, `useFilterStore`, `useFiltered`
- **`focus.ts`** (84 LOC)
  - exports: `SelectionColor`, `selectionCss`, `useFocusStore`
- **`iconPalette.ts`** (71 LOC)
  - exports: `useIconPaletteStore`
- **`imagePicker.ts`** (31 LOC)
  - exports: `useImagePicker`
- **`importUi.ts`** (12 LOC)
  - exports: `useImportUiStore`
- **`library.test.ts`** (115 LOC)
- **`library.ts`** (314 LOC)
  - exports: `noteNext`, `useLibraryStore`
- **`libraryQueue.ts`** (29 LOC)
  - exports: `enqueue`, `noteNext`, `takeNote`
- **`libraryRunner.ts`** (122 LOC)
  - exports: `RunOptions`, `createRunner`
- **`libraryTypes.ts`** (130 LOC)
  - exports: `LibraryStore`
- **`look.ts`** (25 LOC)
  - exports: `Look`, `useLookStore`
- **`navigation.ts`** (41 LOC)
  - exports: `useNavigationStore`
- **`persisted.ts`** (63 LOC)
  - exports: `freezeWrites`, `loadJson`, `saveJson`, `unfreezeWrites`
- **`plainColors.ts`** (21 LOC)
  - exports: `usePlainColorsStore`
- **`quickSlots.ts`** (116 LOC)
  - exports: `CREATE_KINDS`, `CreateKind`, `ERASER_SIZES`, `OPEN_TARGETS`, `OpenTarget`, `QUICK_SLOTS`, `ROTATE_DEGREES`, `SCALE_FACTORS`, `SlotAction`, `ZOOM_PERCENTS`, `useQuickSlots`
- **`radial.ts`** (142 LOC)
  - exports: `RADIAL_SIZES`, `RadialSize`, `RadialTrigger`, `buttonMask`, `pointer`, `triggerOf`, `useRadialStore`
- **`selection.ts`** (24 LOC)
  - exports: `useSelectionStore`
- **`session.ts`** (131 LOC)
  - exports: `useSessionStore`
- **`settings.ts`** (94 LOC)
  - exports: `useSettingsStore`
- **`shortcuts.ts`** (142 LOC)
  - exports: `idForEvent`, `idForMouseEvent`, `matches`, `matchesMouse`, `useShortcutLabel`, `useShortcutStore`
- **`steps.ts`** (28 LOC)
  - exports: `useStepStore`
- **`tool.ts`** (27 LOC)
  - exports: `Tool`, `useToolStore`
- **`trashUi.ts`** (16 LOC)
  - exports: `openTrash`, `useTrashUiStore`
- **`tree.ts`** (81 LOC)
  - exports: `NO_ROWS`, `useTreeStore`
- **`updates.ts`** (141 LOC)
  - exports: `UpdateStatus`, `useUpdateStore`
- **`urlImport.ts`** (14 LOC)
  - exports: `useUrlImportStore`

## tauri (Rust) — 32 files, 13507 LOC

### `src-tauri/src`

- **`autobackup.rs`** (242 LOC)
  - exports: `Plan`, `backup_before_quit`, `due_now`, `file_name`, `is_due`, `plan_from`, `running`, `start`
  - items: `DEFAULT_KEEP`, `DEFAULT_MINUTES`, `MAX_MINUTES`, `MIN_MINUTES`, `Plan`, `RUNNING`, `UNLIMITED`, `a_backup_is_due_only_when_on_changed_and_the_interval_has_passed`, `a_saved_size_limit_is_ignored`, `backup_before_quit`, `due_now`, `file_name`, `is_due`, `plan`, `plan_from`, `read_state`, `running`, `saved_choices_are_read_and_kept_inside_sensible_limits`, `start`, `tests`
- **`diagnostics.rs`** (259 LOC)
  - exports: `KEEP_DAYS`, `Unclean`, `init`, `log`, `logs_dir`, `mark_clean_exit`, `mark_started`, `prune`, `recent_errors`, `scrub`, `scrub_with`, `summary`, `write_line`
  - items: `KEEP_DAYS`, `LOG_DIR`, `MARKER`, `MAX_LOG_BYTES`, `Unclean`, `a_written_line_contains_no_path`, `init`, `is_path_like`, `log`, `logs_dir`, `mark_clean_exit`, `mark_started`, `ordinary_words_and_urls_stay`, `paths_and_names_are_removed`, `prune`, `recent_errors`, `scrub`, `scrub_with`, `stamp`, `summary`
- **`lib.rs`** (203 LOC)
  - exports: `run`
  - items: `archive`, `assets`, `autobackup`, `backup`, `diagnostics`, `edits`, `ipc`, `lifecycle`, `model`, `project`, `run`, `storage`, `vault`
- **`lifecycle.rs`** (250 LOC)
  - exports: `close_to_tray`, `emit_windows_except`, `flag`, `focus_window`, `hide_main`, `list_windows`, `new_window`, `on_close`, `open_window`, `quit`, `setup_tray`, `show_main`, `take_tray_notice`, `window_labels`
  - items: `TRAY_NOTICE_KEY`, `back_up_from_tray`, `close_to_tray`, `emit_windows_except`, `flag`, `focus_window`, `hide_main`, `list_windows`, `new_window`, `note_first_hide`, `on_close`, `open_window`, `primary`, `quit`, `setup_tray`, `show_main`, `take_tray_notice`, `window_labels`
- **`main.rs`** (7 LOC)
  - items: `main`

### `src-tauri/src/archive`

- **`mod.rs`** (463 LOC)
  - exports: `ASSETS_DIR`, `ArchiveError`, `Counts`, `Header`, `MANIFEST`, `Manifest`, `Opened`, `check_assets`, `entry`, `extract_assets`, `fail`, `is_safe`, `open`, `sha256_hex`, `write`
  - items: `ASSETS_DIR`, `ArchiveError`, `Counts`, `Header`, `MANIFEST`, `MAX_ENTRY_BYTES`, `Manifest`, `Opened`, `a_changed_entry_is_detected`, `a_changed_image_is_detected_before_anything_is_written`, `a_file_of_another_kind_is_refused_whatever_it_is_called`, `a_manifest_without_a_format_is_refused`, `a_missing_image_is_detected`, `a_truncated_file_is_refused`, `an_entry_without_a_checksum_is_refused`, `check_assets`, `entry`, `extract_assets`, `fail`, `fmt`

### `src-tauri/src/assets`

- **`mod.rs`** (174 LOC)
  - exports: `import`, `remove`, `variant`
  - items: `SIZES`, `a_missing_file_says_what_happened`, `a_smaller_copy_is_made_once_and_reused`, `import`, `remove`, `tests`, `variant`

### `src-tauri/src/backup`

- **`mod.rs`** (457 LOC)
  - exports: `Backup`, `BackupError`, `FORMAT`, `FORMAT_VERSION`, `LibraryData`, `PortableSettings`, `portable_blob`, `portable_settings`, `read_archive`, `restorable_ui`, `validate_tags`, `write_archive`
  - items: `Backup`, `BackupError`, `FORMAT`, `FORMAT_VERSION`, `LIBRARY`, `LibraryData`, `PortableSettings`, `SETTINGS`, `a_backup_from_a_newer_format_is_refused`, `a_backup_missing_its_library_is_refused`, `a_backup_without_checksums_is_refused`, `a_library_and_its_settings_survive_a_round_trip`, `a_restore_only_writes_interface_keys`, `a_truncated_backup_is_refused`, `an_altered_library_is_caught_by_its_checksum`, `archive_of`, `image_files_survive_a_round_trip`, `parse`, `portable_blob`, `portable_settings`

### `src-tauri/src/edits`

- **`library.rs`** (3475 LOC)
  - exports: `Applied`, `Library`, `Snapshot`, `add_asset`, `assets`, `can_redo`, `can_undo`, `commit`, `compact`, `convert_to_space`, `copy_placements`, `create_content`, `create_image`, `create_project`, `create_space`, `create_tag`, `create_tree`, `delete_forever`, `delete_placement`, `delete_placements`, `delete_project`, `delete_tag`, `dissolve_space`, `empty_trash`, `export_project`, `group`, `import_project`, `link_placements`, `move_placements`, `move_to_new_space`, `new`, `pile_up`, `put_setting`, `redo`, `rename`, `rename_many`, `rename_tag`, `restack`, `restore`, `restore_all`, `restore_from_trash`, `revision`, `seed`, `set_background`, `set_border`, `set_cover`, `set_crop`, `set_data`, `set_hide_in_tree`, `set_rect`, `set_rects`, `set_rotation`, `set_thumbnail`, `setting`, `settings_with_prefix`, `snapshot`, `storage`, `sweep_assets`, `tag_objects`, `undo`, `ungroup`, `untag_objects`, `validate_library`
  - items: `Applied`, `FRAME_MAX_ASPECT`, `FRAME_PAD`, `Library`, `MAX_ID`, `MAX_TAG_NAME`, `Snapshot`, `Transaction`, `a_bad_node_deep_in_a_tree_creates_nothing`, `a_deleted_space_keeps_its_colors_through_the_trash_and_a_restore`, `a_failed_action_changes_nothing`, `a_new_action_clears_redo`, `a_space_linked_into_itself_copies_and_trashes_cleanly`, `a_tall_line_is_widened_the_same_way`, `a_thin_line_of_contents_gets_a_frame_that_is_not_a_sliver`, `a_title_change_keeps_the_colors`, `a_tree_is_created_nested_and_undoes_in_one_step`, `add_asset`, `an_object_in_use_cannot_be_removed`, `an_ordinary_selection_is_only_padded`
- **`mod.rs`** (645 LOC)
  - exports: `Edit`, `EditError`, `apply`, `inverse`
  - items: `Edit`, `EditError`, `apply`, `fmt`, `from`, `inverse`, `inverse_of_inverse_is_the_original`, `library`, `rect`, `set_space_color`, `tests`

### `src-tauri/src/ipc`

- **`app.rs`** (80 LOC)
  - exports: `app_version`, `data_folder`, `open_data_folder`, `system_hour24`
  - items: `CREATE_NO_WINDOW`, `app_version`, `data_folder`, `open_data_folder`, `read_hour24`, `returns_a_version`, `system_hour24`, `tests`
- **`assets.rs`** (802 LOC)
  - exports: `AssetInfo`, `DropScan`, `FolderScan`, `ImportResult`, `Point`, `Progress`, `add_library_images`, `clear_clipboard`, `clear_cover`, `clear_staged`, `expand_drop`, `image_variant`, `import_images`, `import_url`, `list_assets`, `pick_folder`, `pick_images`, `read_clipboard_images`, `scan_folder`, `set_cover`, `stage_drop`
  - items: `AssetInfo`, `BROWSER`, `CLIPBOARD_IMAGE_EXTENSIONS`, `DropScan`, `FolderScan`, `ImportResult`, `MAX_DOWNLOAD`, `Point`, `Progress`, `STAGED`, `a_staged_file_keeps_its_name_and_is_cleaned_up`, `a_staged_picture_imports_under_its_own_name`, `add_library_images`, `assets_dir`, `clear_clipboard`, `clear_cover`, `clear_staged`, `clipboard_files`, `decode_base64`, `download`
- **`backup.rs`** (1105 LOC)
  - exports: `BACKUP_REVISION_KEY`, `BackupRow`, `ExportSummary`, `Gathered`, `PendingOpen`, `Preview`, `ProjectPreview`, `UnusedContent`, `app_settings`, `assets_dir`, `backup_folder`, `backup_into_folder`, `backup_now`, `backup_status`, `backup_to`, `choose_backup_folder`, `current_folder`, `default_backup_folder`, `default_folder`, `delete_all_content`, `delete_backup`, `export_library`, `export_project`, `gather`, `import_project`, `inspect_backup`, `inspect_project`, `list_backups`, `now`, `offer_file`, `pick_backup_file`, `pick_project_file`, `pin_backup`, `project_export_summary`, `reset_all_data`, `restore_backup`, `reveal_backup`, `take_pending_open`, `unused_content`, `verify_backup`, `write_backup`
  - items: `BACKUP_REVISION_KEY`, `BackupRow`, `ExportSummary`, `Gathered`, `Lib`, `PendingOpen`, `Preview`, `ProjectPreview`, `UnusedContent`, `a_snapshot_finds_its_pool_only_inside_a_vault`, `app_dir`, `app_settings`, `assets_dir`, `backup_folder`, `backup_into_folder`, `backup_now`, `backup_status`, `backup_to`, `choose_backup_folder`, `current_folder`
- **`dashboard.rs`** (148 LOC)
  - exports: `Footprint`, `LAST_BACKUP_KEY`, `clear_previews`, `clear_unused_content`, `last_backup_time`, `library_footprint`
  - items: `Footprint`, `LAST_BACKUP_KEY`, `a_folder_size_counts_nested_files`, `clear_previews`, `clear_unused_content`, `empty_folder`, `file_bytes`, `folder_bytes`, `last_backup_time`, `library_footprint`, `tests`
- **`diagnostics.rs`** (80 LOC)
  - exports: `diagnostics_summary`, `log_ui_error`, `open_logs_folder`, `prepare_update_restart`, `set_run_on_startup`, `take_tray_notice`, `take_unclean_exit`
  - items: `MAX_MESSAGE`, `diagnostics_summary`, `err`, `log_ui_error`, `open_logs_folder`, `prepare_update_restart`, `set_run_on_startup`, `take_tray_notice`, `take_unclean_exit`
- **`kv.rs`** (39 LOC)
  - exports: `load_kv`, `save_kv`
  - items: `MAX_BYTES`, `load_kv`, `save_kv`, `valid`
- **`library.rs`** (408 LOC)
  - exports: `ObjectTitle`, `SharedLibrary`, `add_tag`, `convert_to_space`, `copy_placements`, `create_content`, `create_image`, `create_project`, `create_space`, `create_tag`, `delete_forever`, `delete_placement`, `delete_placements`, `delete_project`, `delete_tag`, `dissolve_space`, `empty_trash`, `group_placements`, `link_placements`, `load_snapshot`, `move_placements`, `move_to_new_space`, `reclaim`, `redo`, `remove_tag`, `rename_object`, `rename_objects`, `rename_tag`, `restack_placements`, `restore_from_trash`, `run`, `seed_sample`, `set_hide_in_tree`, `set_object_background`, `set_object_border`, `set_object_data`, `set_placement_crop`, `set_placement_rect`, `set_placement_rects`, `set_placement_rotation`, `set_thumbnail`, `stack_placements`, `undo`, `ungroup_placements`
  - items: `ObjectTitle`, `SharedLibrary`, `add_tag`, `convert_to_space`, `copy_placements`, `create_content`, `create_image`, `create_project`, `create_space`, `create_tag`, `delete_forever`, `delete_placement`, `delete_placements`, `delete_project`, `delete_tag`, `dissolve_space`, `empty_trash`, `group_placements`, `link_placements`, `load_snapshot`
- **`mod.rs`** (9 LOC)
  - items: `app`, `assets`, `backup`, `dashboard`, `diagnostics`, `kv`, `library`, `session`, `settings`
- **`session.rs`** (48 LOC)
  - exports: `load_session`, `save_session`
  - items: `KEY`, `MAX_BYTES`, `key_for`, `load_session`, `save_session`, `unavailable`
- **`settings.rs`** (56 LOC)
  - exports: `LOCAL_KEY`, `PORTABLE_KEY`, `SavedSettings`, `load_settings`, `save_settings`
  - items: `LEGACY_KEY`, `LOCAL_KEY`, `PORTABLE_KEY`, `SavedSettings`, `load_settings`, `save_settings`

### `src-tauri/src/model`

- **`mod.rs`** (370 LOC)
  - exports: `Asset`, `Crop`, `FULL`, `Id`, `NewKind`, `NewNode`, `Object`, `ObjectKind`, `Pile`, `Placement`, `PlacementMove`, `PlacementRect`, `ROOT_ID`, `Rect`, `Tag`, `TagLink`, `ThumbSetting`, `is_full`, `is_valid`, `is_valid_color`, `new`, `normalize_color`, `stack`
  - items: `Asset`, `Crop`, `FULL`, `Id`, `NewKind`, `NewNode`, `Object`, `ObjectKind`, `Pile`, `Placement`, `PlacementMove`, `PlacementRect`, `ROOT_ID`, `Rect`, `Tag`, `TagLink`, `ThumbSetting`, `a_space_without_children_is_allowed`, `a_tree_reads_from_the_json_the_interface_sends`, `an_object_from_before_colors_existed_still_reads`

### `src-tauri/src/project`

- **`mod.rs`** (434 LOC)
  - exports: `FORMAT`, `FORMAT_VERSION`, `Project`, `ProjectData`, `free_name`, `read_archive`, `validate`, `write_archive`
  - items: `FORMAT`, `FORMAT_VERSION`, `PROJECT`, `Project`, `ProjectData`, `a_backup_is_refused_as_a_project`, `a_free_name_is_numbered`, `a_project_survives_a_round_trip`, `a_project_with_an_image_and_a_cover_carries_both_into_a_clean_library`, `an_import_is_a_new_independent_project_and_one_undo_removes_it`, `data_that_breaks_the_rules_is_refused`, `free_name`, `project_named`, `read_archive`, `rect`, `sample`, `tests`, `validate`, `write_archive`

### `src-tauri/src/storage`

- **`memory.rs`** (251 LOC)
  - exports: `MemoryStorage`, `new`
  - items: `MemoryStorage`, `add_tag_link`, `all_assets`, `all_objects`, `all_placements`, `all_tag_links`, `all_tags`, `bump_revision`, `default`, `has_tag_link`, `mark_seeded`, `new`, `next_id`, `object`, `objects_tagged`, `placement`, `placements_in`, `placements_of`, `put_asset`, `put_object`
- **`mod.rs`** (145 LOC)
  - exports: `Storage`, `StorageError`, `StorageResult`, `highest_id`
  - items: `Storage`, `StorageError`, `StorageResult`, `add_tag_link`, `all_assets`, `all_objects`, `all_placements`, `all_tag_links`, `all_tags`, `begin`, `bump_revision`, `commit`, `compact`, `fmt`, `has_tag_link`, `highest_id`, `mark_seeded`, `memory`, `next_id`, `object`
- **`sqlite.rs`** (1000 LOC)
  - exports: `SqliteStorage`, `in_memory`, `open`
  - items: `MIGRATIONS`, `SELECT_OBJECT`, `SELECT_PLACEMENT`, `SETTINGS`, `SqliteStorage`, `a_failed_restore_leaves_the_library_alone`, `a_fresh_database_is_at_the_latest_schema`, `a_library_from_a_newer_version_is_refused`, `a_restore_keeps_the_tags`, `add_tag_link`, `all_assets`, `all_objects`, `all_placements`, `all_tag_links`, `all_tags`, `an_older_library_is_upgraded_and_kept_aside`, `an_unfinished_action_is_not_saved`, `backup_before_migrating`, `begin`, `bump_revision`

### `src-tauri/src/vault`

- **`mod.rs`** (154 LOC)
  - exports: `ALL`, `FOLDER`, `Kind`, `MARKER`, `PIN_EXT`, `POOL`, `SNAPSHOTS`, `SNAPSHOT_EXT`, `file_name`, `from_name`, `is_safety`, `pinned_by_default`, `prefix`, `utc_stamp`
  - items: `ALL`, `FOLDER`, `Kind`, `MARKER`, `PIN_EXT`, `POOL`, `SNAPSHOTS`, `SNAPSHOT_EXT`, `a_name_says_its_kind_and_only_ours_are_recognized`, `file_name`, `from_name`, `is_safety`, `names_are_utc_with_seconds_and_never_collide`, `pinned_by_default`, `pool`, `prefix`, `prune`, `run`, `snapshot`, `status`
- **`pool.rs`** (356 LOC)
  - exports: `PoolFile`, `add`, `add_missing`, `check`, `clear_partials`, `missing`, `parse_name`, `path_for`, `plan_cleanup`, `remove`, `scan`, `sizes`
  - items: `EXTENSIONS`, `PoolFile`, `a_damaged_library_file_is_not_copied_into_the_pool`, `a_hostile_name_cannot_point_outside_the_pool`, `add`, `add_missing`, `add_missing_reports_progress_and_skips_what_is_there`, `an_image_is_copied_into_the_pool_once`, `asset_of`, `check`, `check_finds_a_missing_or_changed_image`, `clear_partials`, `half_copied_files_are_cleared_and_real_ones_are_not`, `missing`, `only_recognized_files_are_listed_and_only_unreferenced_ones_can_go`, `parse_name`, `path_for`, `plan_cleanup`, `remove`, `scan`
- **`prune.rs`** (549 LOC)
  - exports: `Entry`, `Incoming`, `Limits`, `MAX_KEEP`, `PoolSizes`, `Prune`, `Room`, `SAFETY_KEEP`, `backups_that_fit`, `can_back_up_at_all`, `cost`, `min_limit`, `plan_make_room`, `plan_prune`, `slider_minimum`, `used`
  - items: `BACKUP`, `Entry`, `GB`, `Incoming`, `Limits`, `MAX_KEEP`, `PoolSizes`, `Prune`, `Room`, `SAFETY_KEEP`, `a_preview_with_lower_limits_plans_deletions_without_deleting_anything`, `a_shared_image_is_freed_only_with_its_last_snapshot`, `an_image_the_incoming_snapshot_needs_is_not_counted_as_freed`, `an_unreadable_snapshot_is_never_touched_and_stops_pool_savings`, `backups_that_fit`, `can_back_up_at_all`, `candidates`, `cost`, `entry`, `freed`
- **`run.rs`** (291 LOC)
  - exports: `backup`, `safety_copy`
  - items: `Blocked`, `Failure`, `Progress`, `Started`, `backup`, `from`, `label`, `portable_blob`, `prune_after`, `safety_copy`, `write_snapshot`
- **`snapshot.rs`** (304 LOC)
  - exports: `FORMAT`, `FORMAT_VERSION`, `SnapshotData`, `SnapshotFile`, `open`, `read_archive`, `refs`, `validate`, `verify`, `write_archive`
  - items: `DATA`, `FORMAT`, `FORMAT_VERSION`, `MAX_SETTINGS_BYTES`, `SnapshotData`, `SnapshotFile`, `a_backup_or_project_is_refused_as_a_snapshot`, `a_snapshot_survives_a_round_trip_and_holds_no_image_bytes`, `a_snapshot_that_breaks_the_rules_is_refused`, `a_truncated_snapshot_is_refused`, `asset_of`, `bytes_of`, `open`, `read_archive`, `refs`, `sample`, `tests`, `validate`, `verify`, `verify_needs_every_image_in_the_pool`
- **`status.rs`** (221 LOC)
  - exports: `Status`, `read`, `same_drive`
  - items: `MB`, `Status`, `a_drive_that_is_not_there_is_unavailable_but_the_default_folder_is_ready`, `a_folder_with_no_vault_yet_is_ready_and_empty`, `a_vault_folder_without_its_marker_is_unavailable`, `a_vault_reports_what_it_holds`, `folders_on_one_drive_are_the_same_drive`, `plan`, `read`, `same_drive`, `tests`, `volume`, `write_snap`
- **`store.rs`** (482 LOC)
  - exports: `MARGIN`, `Marker`, `Scan`, `Vault`, `check_free_space`, `cleanup_with`, `clear_partials`, `delete_snapshot`, `existing`, `file_names`, `free_space`, `human`, `marker_in`, `open`, `pin_path`, `pool_dir`, `read_marker`, `root`, `scan`, `set_pinned`, `snapshot_path`, `snapshots_dir`, `write_atomic`, `write_marker`
  - items: `MARGIN`, `Marker`, `Scan`, `Vault`, `a_new_folder_gets_a_vault_and_a_missing_drive_gets_nothing`, `a_scan_reads_kinds_pins_and_readability_and_ignores_strangers`, `a_vault_folder_without_its_marker_is_not_trusted_or_repaired`, `asset_of`, `check_free_space`, `checked_name`, `cleanup_with`, `clear_partials`, `delete_snapshot`, `existing`, `file_names`, `free_space`, `half_written_snapshots_are_cleared_and_real_ones_are_not`, `human`, `low_disk_space_fails_clearly_and_sizes_read_well`, `marker_in`

## Orphaned TS modules (no internal importers)

_Candidates for dead-code review or entrypoints._

- `src/app/AppShell.tsx`
- `src/app/GlobalOverlays.tsx`
- `src/app/header/AppHeader.tsx`
- `src/app/header/HeaderTitle.tsx`
- `src/app/hooks/useProjectGuard.ts`
- `src/app/platform.ts`
- `src/app/RootLayout.tsx`
- `src/app/status/clockFormat.ts`
- `src/app/status/StatusBar.tsx`
- `src/app/status/StatusClock.tsx`
- `src/app/status/UpdatePill.tsx`
- `src/app/status/useSystemHour24.ts`
- `src/app/sync/PersistSync.tsx`
- `src/app/workspace/AppDock.tsx`
- `src/app/workspace/CanvasPanel.tsx`
- `src/app/workspace/components.ts`
- `src/app/workspace/DetailsPanelHost.tsx`
- `src/app/workspace/LibraryPanel.tsx`
- `src/components/active.ts`
- `src/components/Check.tsx`
- `src/components/ColorCircle.tsx`
- `src/components/ConfirmDialog.tsx`
- `src/components/Label.tsx`
- `src/components/Line.tsx`
- `src/components/MenuItem.tsx`
- `src/components/MenuSeparator.tsx`
- `src/components/NumField.tsx`
- `src/components/Row.tsx`
- `src/components/Section.tsx`
- `src/components/Switch.tsx`
- `src/components/ui/button.tsx`
- `src/components/ui/dialog.tsx`
- `src/components/ui/tooltip.tsx`
- `src/engine/camera/camera.ts`
- `src/engine/camera/glide.ts`
- `src/engine/camera/nav.ts`
- `src/engine/camera/rebase.ts`
- `src/engine/camera/unfold.ts`
- `src/engine/camera/zoomLimits.ts`
- `src/engine/canvas/Canvas.tsx`
- `src/engine/geometry/constants.ts`
- `src/engine/geometry/drawing.ts`
- `src/engine/geometry/items.ts`
- `src/engine/geometry/rotate.ts`
- `src/engine/scene/background/GridLines.tsx`
- `src/engine/scene/carry.ts`
- `src/engine/scene/computeScene.ts`
- `src/engine/scene/defaultColors.ts`
- `src/engine/scene/itemQueries.ts`
- `src/engine/scene/objects/drawing/DrawingObject.tsx`
- `src/engine/scene/objects/image/imageLibrary.ts`
- `src/engine/scene/objects/image/imageNamesContext.ts`
- `src/engine/scene/objects/image/ImageObject.tsx`
- `src/engine/scene/objects/image/imageVariants.ts`
- `src/engine/scene/objects/ObjectName.tsx`
- `src/engine/scene/objects/space/CoverImage.tsx`
- `src/engine/scene/objects/space/Mosaic.tsx`
- `src/engine/scene/objects/space/SpaceFrame.tsx`
- `src/engine/scene/objects/SpaceItems.tsx`
- `src/engine/scene/objects/text/fitText.ts`
- `src/engine/scene/objects/text/TextEditor.tsx`
- `src/engine/scene/objects/text/TextObject.tsx`
- `src/engine/scene/overlays/CarryGhost.tsx`
- `src/engine/scene/overlays/constants.ts`
- `src/engine/scene/overlays/DashedRect.tsx`
- `src/engine/scene/overlays/DrawingHighlight.tsx`
- `src/engine/scene/overlays/EraseHighlights.tsx`
- `src/engine/scene/overlays/gradientBorder.ts`
- `src/engine/scene/overlays/GroupOutlines.tsx`
- `src/engine/scene/overlays/HoverHighlight.tsx`
- `src/engine/scene/overlays/LinkBadges.tsx`
- `src/engine/scene/overlays/LiveStroke.tsx`
- `src/engine/scene/overlays/SelectionHandles.tsx`
- `src/engine/scene/overlays/SelectionOutlines.tsx`
- `src/engine/scene/renderContext.ts`
- `src/engine/scene/spaceStyle.ts`
- `src/engine/viewport/baseTypes.ts`
- `src/engine/viewport/constants.ts`
- `src/engine/viewport/controller.ts`
- `src/engine/viewport/hooks/useCanvasHandle.ts`
- `src/engine/viewport/hooks/useCarryInto.ts`
- `src/engine/viewport/hooks/useInteractionState.ts`
- `src/engine/viewport/hooks/useModifierKeys.ts`
- `src/engine/viewport/hooks/useSelectionColor.ts`
- `src/engine/viewport/hooks/useViewportActions.ts`
- `src/engine/viewport/hooks/useViewportKeys.ts`
- `src/engine/viewport/hooks/useViewportSelection.ts`
- `src/engine/viewport/import/imagePaste.ts`
- `src/engine/viewport/import/useImageImport.ts`
- `src/engine/viewport/interactionTypes.ts`
- `src/engine/viewport/navigation/useNavigationSync.ts`
- `src/engine/viewport/navigation/useWheel.ts`
- `src/engine/viewport/navigation/useZoomNavigation.ts`
- `src/engine/viewport/pointer/clickHandlers.ts`
- `src/engine/viewport/pointer/endPointer.ts`
- `src/engine/viewport/pointer/fromOverlay.ts`
- `src/engine/viewport/pointer/onPointerDown.ts`
- `src/engine/viewport/pointer/onPointerMove.ts`
- `src/engine/viewport/slots.ts`
- `src/engine/viewport/tools/brushTool.ts`
- `src/engine/viewport/tools/eraserTool.ts`
- `src/engine/viewport/tools/mouseShortcuts.ts`
- `src/engine/viewport/ui/EraserCursor.tsx`
- `src/engine/viewport/ui/MarqueeRect.tsx`
- `src/engine/viewport/ui/RenameInput.tsx`
- `src/engine/viewport/ui/TextEditOverlay.tsx`
- `src/engine/viewport/ui/ZoomPanel.tsx`
- `src/engine/viewport/useViewport.ts`
- `src/engine/viewport/Viewport.tsx`
- `src/features/app-behavior/lifecycle/actions.ts`
- `src/features/app-behavior/lifecycle/LifecycleEvents.tsx`
- `src/features/app-behavior/updates/UpdateDialog.tsx`
- `src/features/app-behavior/updates/UpdateEvents.tsx`
- `src/features/app-behavior/window/WindowControls.tsx`
- `src/features/app-behavior/window/WindowSwitcher.tsx`
- `src/features/app-behavior/window/WindowSync.tsx`
- `src/features/canvas/context-menu/Flyout.tsx`
- `src/features/canvas/context-menu/Heading.tsx`
- `src/features/canvas/context-menu/menuModel.ts`
- `src/features/canvas/context-menu/sections/AddSection.tsx`
- `src/features/canvas/context-menu/sections/ArrangeSection.tsx`
- `src/features/canvas/context-menu/sections/EditSection.tsx`
- `src/features/canvas/context-menu/sections/SpacesSection.tsx`
- `src/features/canvas/context-menu/ViewportContextMenu.tsx`
- `src/features/canvas/steps/StepPanel.tsx`
- `src/features/canvas/toolbar/Hotkeys.tsx`
- `src/features/canvas/toolbar/Toolbar.tsx`
- `src/features/content/import/ImportDialogs.tsx`
- `src/features/content/import/UrlImportDialog.tsx`
- `src/features/content/library/ImagePicker.tsx`
- `src/features/editing/actions.ts`
- `src/features/editing/batch-rename/BatchRenameDialog.tsx`
- `src/features/editing/clipboard/clipboardActions.ts`
- `src/features/editing/clipboard/ClipboardShortcuts.tsx`
- `src/features/editing/clipboard/pasteLayout.ts`
- `src/features/editing/selection/actionHelpers.ts`
- `src/features/editing/transform/transform.ts`
- `src/features/first-use/dashboard/BackgroundMenu.tsx`
- `src/features/first-use/dashboard/Dashboard.tsx`
- `src/features/first-use/dashboard/DashboardBackdrop.tsx`
- `src/features/first-use/dashboard/dashboardStats.ts`
- `src/features/first-use/dashboard/KindIcon.tsx`
- `src/features/first-use/dashboard/NewProjectDialog.tsx`
- `src/features/first-use/dashboard/projectActions.ts`
- `src/features/first-use/dashboard/ProjectCard.tsx`
- `src/features/first-use/dashboard/ProjectEditor.tsx`
- `src/features/first-use/dashboard/ProjectsSection.tsx`
- `src/features/first-use/dashboard/ProjectStatLine.tsx`
- `src/features/first-use/dashboard/useDashboardEscape.ts`
- `src/features/first-use/dashboard/useProjectSummaries.ts`
- `src/features/first-use/wizard/FirstRunSetup.tsx`
- `src/features/navigation/breadcrumbs/Breadcrumbs.tsx`
- `src/features/navigation/linked/navigateActions.ts`
- `src/features/navigation/tree/dragFeedback.ts`
- `src/features/navigation/tree/ExpandToSelection.tsx`
- `src/features/navigation/tree/treeActions.ts`
- `src/features/navigation/tree/TreeMenu.tsx`
- `src/features/navigation/tree/TreeNode.tsx`
- `src/features/navigation/tree/TreePanel.tsx`
- `src/features/navigation/tree/TreeRenameInput.tsx`
- `src/features/navigation/tree/types.ts`
- `src/features/organization/auto-layout/ArrangePanel.tsx`
- `src/features/organization/search/SearchBar.tsx`
- `src/features/organization/spaces/spaceActions.ts`
- `src/features/organization/spaces/spaceRules.ts`
- `src/features/personalization/appearance/IconAccentSync.tsx`
- `src/features/personalization/appearance/LookSync.tsx`
- `src/features/personalization/appearance/PlainColorsIndicator.tsx`
- `src/features/personalization/changelog/ChangelogDialog.tsx`
- `src/features/personalization/changelog/changelogStore.ts`
- `src/features/personalization/changelog/ChangelogView.tsx`
- `src/features/personalization/notices/Notices.tsx`
- `src/features/personalization/quick-actions/quickSlotModel.tsx`
- `src/features/personalization/quick-actions/QuickSlotPicker.tsx`
- `src/features/personalization/quick-actions/RadialMenu.tsx`
- `src/features/personalization/quick-actions/RadialOptions.tsx`
- `src/features/personalization/quick-actions/runQuickSlot.ts`
- `src/features/personalization/settings/index.ts`
- `src/features/personalization/settings/matching.ts`
- `src/features/personalization/settings/pageStore.ts`
- `src/features/personalization/settings/sections/AboutSection.tsx`
- `src/features/personalization/settings/sections/AppearanceSection.tsx`
- `src/features/personalization/settings/sections/DiagnosticsSection.tsx`
- `src/features/personalization/settings/sections/GeneralSection.tsx`
- `src/features/personalization/settings/sections/LibrarySection.tsx`
- `src/features/personalization/settings/sections/NoticesSection.tsx`
- `src/features/personalization/settings/sections/ProfileSection.tsx`
- `src/features/personalization/settings/sections/ShortcutsSection.tsx`
- `src/features/personalization/settings/sections/TagManagerSection.tsx`
- `src/features/personalization/settings/sections/WorkspaceSection.tsx`
- `src/features/personalization/settings/SettingRow.tsx`
- `src/features/personalization/settings/SettingsButton.tsx`
- `src/features/personalization/settings/SettingsPage.tsx`
- `src/features/personalization/settings/SettingsSearch.tsx`
- `src/features/personalization/settings/SettingsSync.tsx`
- `src/features/personalization/settings/Subsection.tsx`
- `src/features/personalization/settings/types.ts`
- `src/features/personalization/shortcuts/ShortcutCaptureDialog.tsx`
- `src/features/safety/backup/BackupEvents.tsx`
- `src/features/safety/backup/BackupLimits.tsx`
- `src/features/safety/backup/BackupManagerDialog.tsx`
- `src/features/safety/backup/BackupMeter.tsx`
- `src/features/safety/backup/restore.ts`
- `src/features/safety/backup/sizes.ts`
- `src/features/safety/project-files/projectFiles.ts`
- `src/features/safety/storage/kinds.ts`
- `src/features/safety/storage/StorageBar.tsx`
- `src/features/safety/storage/StorageOverview.tsx`
- `src/features/safety/storage/StorageSummary.tsx`
- `src/features/safety/storage/StorageSwatch.tsx`
- `src/features/safety/storage/trash.ts`
- `src/features/safety/storage/useFootprint.ts`
- `src/features/safety/storage/useStorage.ts`
- `src/features/safety/storage/useUnused.ts`
- `src/features/safety/trash/deleteActions.ts`
- `src/features/safety/trash/DeleteShortcut.tsx`
- `src/features/safety/trash/TrashButton.tsx`
- `src/features/safety/trash/TrashDialog.tsx`
- `src/features/workspaces/details/annotation/annotationEdits.ts`
- `src/features/workspaces/details/annotation/annotationShared.ts`
- `src/features/workspaces/details/annotation/DrawingFields.tsx`
- `src/features/workspaces/details/annotation/TextBoxSection.tsx`
- `src/features/workspaces/details/annotation/TextFields.tsx`
- `src/features/workspaces/details/annotation/TypographySection.tsx`
- `src/features/workspaces/details/DetailsPanel.tsx`
- `src/features/workspaces/details/Developer.tsx`
- `src/features/workspaces/details/developerRows.ts`
- `src/features/workspaces/details/fields/ColorField.tsx`
- `src/features/workspaces/details/fields/ColorPicker.tsx`
- `src/features/workspaces/details/fields/colorPresets.ts`
- `src/features/workspaces/details/fields/CoverField.tsx`
- `src/features/workspaces/details/fields/hexEdit.ts`
- `src/features/workspaces/details/fields/HexInput.tsx`
- `src/features/workspaces/details/fields/ThumbnailField.tsx`
- `src/features/workspaces/details/fields/TitleField.tsx`
- `src/features/workspaces/details/fields/useCommitOnRelease.ts`
- `src/features/workspaces/details/index.ts`
- `src/features/workspaces/details/item/ItemActions.tsx`
- `src/features/workspaces/details/item/ItemDetails.tsx`
- `src/features/workspaces/details/item/ItemInfo.tsx`
- `src/features/workspaces/details/item/itemKind.ts`
- `src/features/workspaces/details/item/itemTypes.ts`
- `src/features/workspaces/details/item/KindHeader.tsx`
- `src/features/workspaces/details/item/LinkedNotice.tsx`
- `src/features/workspaces/details/MultiDetails.tsx`
- `src/features/workspaces/details/sections/cropMath.ts`
- `src/features/workspaces/details/sections/HideInTreeToggle.tsx`
- `src/features/workspaces/details/sections/ImageAdjust.tsx`
- `src/features/workspaces/details/sections/ImportedFrom.tsx`
- `src/features/workspaces/details/sections/NumberField.tsx`
- `src/features/workspaces/details/sections/resizeRect.ts`
- `src/features/workspaces/details/sections/SpaceAppearance.tsx`
- `src/features/workspaces/details/sections/suggestTags.ts`
- `src/features/workspaces/details/sections/TagRow.tsx`
- `src/features/workspaces/details/sections/TagsSection.tsx`
- `src/features/workspaces/details/sections/tagStyles.ts`
- `src/features/workspaces/details/sections/TransformSection.tsx`
- `src/features/workspaces/dock/AddToDock.tsx`
- `src/features/workspaces/dock/collapse/applyCollapse.ts`
- `src/features/workspaces/dock/collapse/collapseConstants.ts`
- `src/features/workspaces/dock/collapse/collapseStore.ts`
- `src/features/workspaces/dock/collapse/gridPlan.ts`
- `src/features/workspaces/dock/collapse/useGroupCollapsed.ts`
- `src/features/workspaces/dock/defaultLayout.ts`
- `src/features/workspaces/dock/dockAccess.ts`
- `src/features/workspaces/dock/dockConfig.ts`
- `src/features/workspaces/dock/TabOverflow.tsx`
- `src/features/workspaces/dock/useAppDock.ts`
- `src/features/workspaces/dock/useDockMaximize.ts`
- `src/features/workspaces/dock/useHiddenTabs.ts`
- `src/features/workspaces/focus/FocusButton.tsx`
- `src/features/workspaces/index.ts`
- `src/features/workspaces/layouts/LayoutRow.tsx`
- `src/features/workspaces/layouts/layoutSignature.ts`
- `src/features/workspaces/layouts/LayoutsMenu.tsx`
- `src/features/workspaces/layouts/layoutsStore.ts`
- `src/features/workspaces/layouts/layoutState.ts`
- `src/features/workspaces/layouts/normalizeLayout.ts`
- `src/features/workspaces/layouts/parseLayouts.ts`
- `src/features/workspaces/layouts/resetLayout.ts`
- `src/features/workspaces/layouts/SavedLayouts.tsx`
- `src/features/workspaces/layouts/SaveLayoutForm.tsx`
- `src/features/workspaces/layouts/types.ts`
- `src/features/workspaces/panels/FollowingCanvas.tsx`
- `src/features/workspaces/panels/HeaderActions.tsx`
- `src/features/workspaces/panels/layoutPersistence.ts`
- `src/features/workspaces/panels/panelActions.tsx`
- `src/features/workspaces/panels/panelDefs.tsx`
- `src/features/workspaces/panels/PanelsMenu.tsx`
- `src/features/workspaces/panels/PanelTab.tsx`
- `src/features/workspaces/ui.ts`
- `src/features/workspaces/viewports/newProject.ts`
- `src/features/workspaces/viewports/openViewport.ts`
- `src/features/workspaces/viewports/pathToSpace.ts`
- `src/ipc/app.ts`
- `src/ipc/assets.ts`
- `src/ipc/backup.ts`
- `src/ipc/dashboard.ts`
- `src/ipc/index.ts`
- `src/ipc/kv.ts`
- `src/ipc/library.ts`
- `src/ipc/lifecycle.ts`
- `src/ipc/organize.ts`
- `src/ipc/project.ts`
- `src/ipc/session.ts`
- `src/ipc/settings.ts`
- `src/ipc/sync.ts`
- `src/ipc/updates.ts`
- `src/ipc/window.ts`
- `src/ipc/windowLabel.ts`
- `src/lib/format.ts`
- `src/lib/parseDraft.ts`
- `src/lib/utils.ts`
- `src/model/annotations.ts`
- `src/model/autoLayout.ts`
- `src/model/backupLimits.ts`
- `src/model/backupRows.ts`
- `src/model/backupStatus.ts`
- `src/model/changelog.ts`
- `src/model/color.ts`
- `src/model/deriveSpaceStore.ts`
- `src/model/filter.ts`
- `src/model/geometry.ts`
- `src/model/history.ts`
- `src/model/iconAccent.ts`
- `src/model/library.ts`
- `src/model/notices.ts`
- `src/model/planToLibrary.ts`
- `src/model/samplePlan.ts`
- `src/model/session.ts`
- `src/model/settings.ts`
- `src/model/shortcuts/blocked.ts`
- `src/model/shortcuts/guards.ts`
- `src/model/shortcuts/registry.ts`
- `src/model/space.ts`
- `src/model/stats.ts`
- `src/model/storage.ts`
- `src/model/tags.ts`
- `src/model/thumbnailLayout.ts`
- `src/model/thumbnailMode.ts`
- `src/stores/assets.ts`
- `src/stores/backupUi.ts`
- `src/stores/batchRename.ts`
- `src/stores/brush.ts`
- `src/stores/canvas.ts`
- `src/stores/canvasHandles.ts`
- `src/stores/clipboard.ts`
- `src/stores/confirm.ts`
- `src/stores/cursor.ts`
- `src/stores/dashboard.ts`
- `src/stores/dashboardBg.ts`
- `src/stores/eraser.ts`
- `src/stores/erasing.ts`
- `src/stores/feed.ts`
- `src/stores/filter.ts`
- `src/stores/focus.ts`
- `src/stores/iconPalette.ts`
- `src/stores/imagePicker.ts`
- `src/stores/importUi.ts`
- `src/stores/library.ts`
- `src/stores/libraryQueue.ts`
- `src/stores/libraryRunner.ts`
- `src/stores/libraryTypes.ts`
- `src/stores/look.ts`
- `src/stores/navigation.ts`
- `src/stores/persisted.ts`
- `src/stores/plainColors.ts`
- `src/stores/quickSlots.ts`
- `src/stores/radial.ts`
- `src/stores/selection.ts`
- `src/stores/session.ts`
- `src/stores/settings.ts`
- `src/stores/shortcuts.ts`
- `src/stores/steps.ts`
- `src/stores/tool.ts`
- `src/stores/trashUi.ts`
- `src/stores/tree.ts`
- `src/stores/updates.ts`
- `src/stores/urlImport.ts`
- `src/test-setup.ts`
- `src/vite-env.d.ts`

## Refactor hotspots (most-imported TS modules)

