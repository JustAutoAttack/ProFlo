# 1.2.0

---

# 1.1.2

## Added

- **Text wrapping** — Text objects can wrap onto multiple lines, with wrapping options in the text tool.
- **Text vertical alignment** — Text layout options now include vertical alignment.
- **Zoom while dragging** — You can zoom in and out with the scroll wheel while dragging an image, without letting go.

## Changed

- **Drawing selection** — Drawings are now selected by how close the cursor is to a stroke's pixels rather than its bounding box, so thin or diagonal strokes are no longer picked up from empty space.
- **Faster moving with many objects** — Moving a large selection is now faster and no longer slows down as the selection grows.

## Fixed

- **Pan tool indicator** — The toolbar now shows the pan tool as active while the pan shortcut is held.
- **Snap indicator during rotation and resizing** — The snap indicator now appears when the snap modifier key is held for both rotation and resizing.
- **Full zoom range** — Zooming in now reaches the last pixel instead of stopping at 31900%.
- **Copy and paste with multiple canvas panels** — Copy and paste now work when multiple canvas panels are open.
- **Closing the initial canvas** — The initial canvas can now be closed.
- **Space preview clipping** — Elements inside a space no longer render outside the space's preview window.
- **Sharp text at every zoom level** — Text stays sharp at every zoom level instead of blurring.
- **Breadcrumbs with recursive spaces** — Breadcrumb navigation no longer breaks when entering a recursive loop of spaces.
- **Live text updates** — Text objects now update on the canvas as their content is edited, rather than only after Enter is pressed.
- **Zoom while editing text and moving objects** — You can now zoom while editing text or moving objects.
- **New space at cursor** — A new space created from the context menu now appears at the cursor instead of somewhere else.
- **Selection after Convert to space** — Convert to space now deselects the original objects and selects the new space.
- **Leaving a deleted space** — Deleting a space while inside it now moves you out of the space.

---

# 1.1.1

## Changed

- **Resize a selection by dragging** — Select several objects and drag a corner to scale them together, keeping their proportions and arrangement.
- **Temporary pan is rebindable** — The hold-to-pan key can be changed in Settings > Shortcuts. Space is still the default.

---

# 1.1.0

## Added

- **Auto-sizing spaces** — Spaces now size themselves from the objects placed in them instead of being a fixed size.
- **Paste images from your file browser** — Copy image files in Finder or Explorer and paste them onto the canvas. Pasting with nothing focused creates a new image object at the cursor.
- **Center the camera on the selection** — A new shortcut centers the view on the selected objects.
- **Rename without leaving the canvas** — Objects can be renamed in place.
- **Batch renaming** — Selecting multiple objects and renaming opens a batch rename popup.
- **Mouse button shortcuts** — Shortcut bindings now support mouse buttons in addition to keyboard keys.
- **Clearer storage management** — Storage is presented more clearly, and individual storages can be managed.

## Changed

- **Zooming out of a space** — Zooming all the way out in a space now lands at camera zoom 0% instead of leaving the space. A held key, adjustable in Settings > Shortcuts, unlocks leaving the space by zooming out.
- **Quick actions menu is rebindable** — The quick actions menu shortcut can be reassigned in Settings.

## Fixed

- **Hit testing on rotated objects** — Clicking a rotated object now uses its rotated shape, not its unrotated area.
- **Image drag and drop on the canvas** — Dropping image files onto the canvas works again.
- **Blocked shortcut keys are listed** — Settings now shows which keys cannot be bound.

---
