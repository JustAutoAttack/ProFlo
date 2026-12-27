# ProFlo

**Ideas have room to grow.**

ProFlo is a spatial creative workspace for collecting, arranging, exploring,
connecting, and presenting creative work. It combines the direct manipulation of
a reference board, spaces nested inside spaces, a zoomable canvas, and the
dockable viewports of professional creative tools.

**Docs:** [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [License](LICENSE)

---

## Screenshots

> _Images coming soon._

| Dashboard                                            | Primary workspace                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| ![ProFlo Dashboard](media/screenshots/dashboard.png) | ![ProFlo Workspace](media/screenshots/workspace.png)                    |
| Projects and global spaces at a glance               | A spatial canvas with nested spaces, dockable panels, and the tree view |

---

## What it is

*A world within your work.*

ProFlo is for visual creators — designers, illustrators, photographers, art
directors, writers, makers — whose work doesn't fit neat folders or pages. Their
material arrives from everywhere, relates in ways a file hierarchy can't
capture, and grows over time. ProFlo gives that material room: a canvas you can
put anything on, spaces you can go into, and a workspace that keeps the whole
picture in view while you work on the parts.

Drag an image in and start working. Move, resize, rotate, group, annotate, and
arrange anything on the canvas. Zoom continuously into nested spaces without
loading new pages. See and navigate the whole nesting structure at a glance.
Work in several viewports at once.

It is a place to work, not a database to maintain.

It is not a moodboard, a whiteboard, a task manager, or a project tracker. Its
defining interaction is **nested spatial navigation**: going deeper is zooming,
not changing pages. Spaces live inside spaces, a space's contents are visible
inside its frame, and they gain detail as you approach.

## Core ideas

**Space.** A container you can zoom into. It has a title, tags, color,
background, and contents. Its interior is an unbounded canvas. On its parent
canvas it appears as a frame that previews its contents. The global space is the
root of everything; a project is a space placed directly in the global space;
and any space can contain other spaces.

**Content.** The material you bring into ProFlo, images today and video, audio,
and text files as the product grows. Content lives in your library. By default
it is a reference to a file where you put it, and you can choose to make a hard
copy inside the app instead. Referenced files that move or are deleted outside
the app become unlinked and can be relinked.

**Object.** Anything that can be placed in a space: an image object, a text
object, a pencil stroke, a group, or a space. An object is a canvas
representation, not the file itself. Every object shares the same base
behaviors: select, move, resize, rotate, stack, group, tag, duplicate, link,
delete, and convert. Only spaces can be entered. Text and drawings are not
spaces.

**Placement.** One appearance of an object in a space. An object can have more
than one placement, which is a link, and all placements show the same object.
Content, title, tags, and color belong to the object and change everywhere;
position, size, rotation, stacking, crop, and group membership belong to the
placement and change only here.

**Group.** Binds objects in one space so they move together. A group is not a
space and cannot be entered. It can have a name, color, and tags. Groups can be
nested. Grouping several drawings makes a drawing group that behaves as one
drawing and can be broken back into separate drawings.

**Viewport.** A dockable window onto a space, with its own zoom, pan, and
navigation. All viewports show the same underlying content, so an edit in one
appears in the others at once. Each viewport keeps its own path, zoom, and pan
across restarts.

**Workspace.** A saved arrangement of viewports and panels.

**Project.** A space placed at the root of the tree. Projects are the top level
of organization, and content can be used across multiple projects.

## Principles

1. **Direct manipulation first.** Ordinary creative actions never require a
   form. You move, resize, draw, arrange, and organize by doing it.
2. **One canvas, many depths.** Going deeper is zooming, not changing pages. The
   workspace is one continuous place, not a set of screens.
3. **Identity is separate from placement.** An object is not its appearance in a
   space. Change the object and it changes everywhere; change the placement and
   it changes only here.
4. **Layout is a behavior, not a content type.** A layout arranges once and
   leaves ordinary, editable positions.
5. **Views never duplicate content.** Linking, filtering, searching, and
   navigating all reference the same underlying content.
6. **Progressive disclosure.** The default is a canvas, a few tools, and the
   tree. Depth is there when you reach for it.
7. **Nothing is lost.** Every completed change is saved the moment it finishes
   and can be undone.
8. **Nothing leaves without consent.** Anything that sends data outside the app
   is started or enabled by you, and shows exactly what will be sent.
9. **Your property is yours.** ProFlo references your files where they live
   unless you choose to make a copy inside the app. You always know what is
   stored, where it is stored, and what lives only as a reference.
10. **Color is never the only signal.** Selection, hierarchy, and status are
    always shown by more than color.
11. **The interface stays quiet.** The canvas dominates. Chrome is restrained so
    the work is what you see.
12. **The person is present in the process.** ProFlo never reorganizes your work
    on its own, never posts anything automatically, and never makes a decision
    about your material without you.

## Features

### Canvas

- **Infinite canvas**: an unbounded spatial surface per space, with no page
  edges and no fixed artboard
- **Continuous zoom toward the cursor**: zoom is the measure of depth; zooming
  in approaches a space, zooming out pulls back
- **Pan**: move the view around the canvas
- **Current space**: when a space fills most of a viewport it becomes the
  current space, new objects and tool actions apply to it, and the path updates;
  dropping something on a space frame places it inside
- **Space previews**: a space's frame shows a fitted preview of its contents,
  updating while you are outside the space; a chosen cover image can replace the
  preview, and the preview can be arranged, built from chosen images, or set to
  preserve the space's own layout
- **Canvas visibility filter**: dims everything except objects matching chosen
  criteria without hiding, removing, or changing anything; filtering never
  changes content, layout, or undo history

### Objects and content

- **Content and import**: files are imported into your Content and then
  referenced on the canvas; importing references the source path by default, and
  you can choose to make a hard copy stored inside the app; importing one file
  or many works, and files become available immediately
- **Image objects**: the canvas representation of an imported image, with a
  caption and tags, convertible into a space
- **Text objects**: typed directly on the canvas and editable in place, with
  font size, weight, alignment, vertical alignment, wrapping, color, and
  highlight; text can sit over images
- **Pencil objects**: freehand strokes with chosen size and color, changeable
  afterward on selected strokes
- **Eraser**: removes whole strokes
- **Image-attached strokes**: a stroke that starts on an image attaches to it
  and follows it, including into other appearances; it can be detached or
  reattached, and other strokes belong to the space
- **Object DNA**: every object shares the same base behaviors and differs only
  in what is specific to its type
- **Content tags**: tags applied to content are carried onto any object created
  from that content

### Editing

- **Move, resize, rotate**: direct manipulation of any object, including rotated
  ones
- **Stacking order**: objects have a stacking order within their space,
  changeable
- **Crop and fit**: images can be cropped or fitted within their frame; crop and
  fit belong to the placement, not the object or the file
- **Placements and links**: an object can appear in more than one place as a
  link; duplicating or pasting creates an independent copy; links may form
  loops, and the path shown follows the route actually taken
- **Convert image to space**: turns a selected image object into a space of the
  same position and size with that image inside it; the new space starts with
  the image's title and tags, annotations attached to the image stay attached,
  and other appearances remain ordinary images
- **New image from selection**: creates a new image object from the pixels in a
  selected area, leaving the originals unchanged
- **Relink media**: reconnects a referenced item to its source file when the
  source has moved; the item keeps its place, tags, and layout
- **Unlinked content**: referenced files that move, are renamed, or are deleted
  outside the app are shown as unlinked and can be relinked or removed; when a
  copy is made, there are two content items, one for the raw file reference and
  one for the copy inside the app

### Navigation

- **Nested spatial navigation**: zooming into a space moves deeper without
  loading a new page; zooming out inside a space stops short of leaving it,
  leaving by zoom-out takes a deliberate action, and Esc always leaves
- **Breadcrumbs**: the path showing how you got here; clicking any level zooms
  back to it, and breadcrumbs follow the path actually taken, including through
  links and loops
- **Tree view**: a collapsible panel showing the whole nesting structure, with a
  row per space, group, and object; navigating from a row brings the last active
  canvas to that item, selection is shared with the last active canvas, rows can
  be dragged to move or link items, the tree can be filtered by name, type, or
  tag, and items can be renamed in place
- **Zoom targets and fit**: Fit view zooms out to show the whole space; any
  space can be opened in a new viewport from its menu
- **Linked object navigation**: a linked version of another object can be placed
  anywhere, navigating to the link goes to the original, and updating the
  original updates the link, so links are a navigation aid as well as a reuse
  mechanism

### Organization

- **Groups**: bind objects in one space so they move together; selecting a
  member selects the group, reaching inside edits the member, and Ungroup breaks
  the binding and leaves everything where it is; groups can be nested
- **Drawing groups**: grouping several drawings makes a drawing group that
  behaves as one drawing and can be broken back into separate drawings, each
  keeping its own size and color
- **Convert selection to space**: creates a space around a selection at the same
  position, with relative positions kept, so the canvas looks almost unchanged;
  a converted group carries its name, color, and tags to the space
- **Move contents out**: moves a space's contents back into the parent and
  removes the empty space, keeping sizes and layout; this is the reverse of
  Convert to space, and there is no separate Dissolve action
- **Selection**: click to select one item, add or remove with modifier-click,
  drag a marquee, or select all within the current space; a selection is kept
  while an action runs on it
- **Selection mode**: dims the canvas so objects can be highlighted to build a
  set and then acted on; each action on the set is one undo step, and scope is
  the current canvas only, not across nested spaces
- **Tags**: user-defined flat tags with names unique ignoring case, attached to
  spaces, images, and groups; filter by tag and type, with results dimmed rather
  than hidden
- **Tag manager**: create, rename, and delete tags and see assignments in
  Settings; renaming or moving a tag keeps its assignments
- **Search**: covers title, text content, tags, type, project, and date; from a
  result you can zoom to it, open it in a new viewport, select it, or link it
  into the current space
- **Auto-layout**: select objects and pick a mode: uniform grid with equal
  cells, or row/column; controls fit the mode, including gap, padding,
  alignment, sort order, and columns, and aspect ratio is preserved by default;
  layouts arrange once and leave ordinary editable positions, and a group counts
  as one item

### Workspaces

- **Viewports**: a dockable window onto a space with its own zoom, pan, and
  navigation; all viewports show the same underlying content, so an edit in one
  appears in the others at once
- **Docking and panels**: panels are movable, tabbable, resizable, closable,
  splittable side by side or top and bottom, and draggable to dock; the canvas
  panel cannot be closed
- **Open in new viewport**: opens a space in a second viewport; objects can be
  dragged between viewports
- **Saved layouts**: an app-defined default dock layout cannot be changed, while
  a custom layout can be saved and promoted to the default; new projects get the
  current default, and Reset layout returns to it
- **Projects**: a project is a space placed at the root of the tree, and content
  can be used across multiple projects
- **Details panel**: shows the selected item, or the current space when nothing
  is selected: title, tags, color, type, dates, size and position, linked
  appearances, and settings for the active tool
- **Focus mode**: hides the panels and unused tools, changing only the display,
  never the content
- **Per-viewport cameras**: each viewport keeps its own path, zoom, and pan,
  saved and restored across restarts

## A quick glance

- **Per-edit saving**: every completed action is saved the moment it finishes,
  whether the end of a move or resize, a finished stroke, a committed text edit,
  or a tag change; there is no Save button and no setting to turn it off, and a
  crash loses at most the action in progress
- **Undo and redo**: covers every change to content and organization, including
  move, draw, style, group, convert, move contents out, tag, import, project
  import, and delete; a multi-object action undoes in one step; zooming,
  panning, and selecting are not undo steps, and history lasts for the session

Read the full model, principles, and feature set in the [Product Design](media/docs/ProductDesign.md).

- **Delete and Trash**: Delete removes the placement; an object with no
  remaining route from the global space goes to the Trash with its contents and
  can be restored
- **Storage management**: you always know how much data is stored and where,
  including which items are references to files outside the app and which are
  hard copies inside it; export, import, backup, and restore options are
  reachable from the same place
- **Auto-backup**: copies the whole library to a chosen folder on a schedule, on
  by default, hourly, only when something has changed, keeping the newest ten;
  it takes a consistent snapshot, writes to a temporary name and renames on
  completion, and runs in the background; a missing, full, or unwritable folder
  produces a notice that stays, and "Back up now" is reachable in Settings and
  from the tray menu
- **Backup (.pflob)**: a single file holding the whole app: the library, the
  portable settings, and every image file; restoring validates the whole file
  first, shows a confirmation, saves a safety copy, and then replaces
  everything; machine-local settings are kept, newer format versions are
  refused, and older backups are accepted
- **Project export (.pflop)**: exports one project and everything reachable from
  it: the project space, nested spaces, groups, placements, text, strokes,
  annotations, the images they use, and the tags those items use; it does not
  include the Trash, drafts, other projects, or settings; links to items outside
  the project bring them along as ordinary copies, and the dialog states how
  many
- **Project import**: imports a `.pflop` as a new project in the global space,
  with new identifiers for everything, references remapped, a numbered name on
  collision, tags created from the file, imported links pointing at imported
  copies, and nothing linking into the existing library; it is validated in full
  first, applied in one transaction, and is one undo step; the preview reads
  only the manifest and shows contents and size
- **Opening files**: opening a backup or project file, or dropping it onto the
  window, opens ProFlo and shows the Restore or Import dialog; nothing is
  restored or imported without confirmation
- **Reset all data**: clears the library and returns the app to a fresh state;
  it confirms first, saves a safety backup, and is not undoable
- **Data ownership**: your data stays on your machine; nothing is stored on our
  servers, and we never touch your files; nothing leaves the app except what you
  selectively send, such as feedback and later sharing; there is no subscription

### Personalization

- **Settings page**: a full page with a left rail of sections and right content
  that scrolls continuously across sections, each with subsections, plus a
  search box that filters the settings; sections include Profile, Appearance,
  Notices, General, Workspace, Tags, Library, Shortcuts, Diagnostics, and About,
  and "Check for updates" sits in the left rail footer with a "last checked at"
  line
- **Profile**: a name, editable in Settings and stored with the settings; it is
  a label, not an account
- **Themes and accent color**: built-in themes; the accent color comes from the
  app's icon, whose main color becomes the call-to-action color, and the accent
  choice is Neutral or Custom; a custom color drives the interface chrome and
  selection states, while call-to-action buttons carry a gradient border that
  fills on hover
- **Default colors**: every default color is a setting: the color a new space,
  image frame, text, stroke, and group starts with; each can be reset, and an
  item with no chosen color shows the default while an item with a chosen color
  keeps it
- **Plain colors switch**: temporarily shows everything in its default color,
  hiding any color you have changed; it is display only, nothing in the library
  changes, nothing enters undo history, and switching it off brings every
  changed color back; it has a visible indicator while on and is off at every
  launch, and exports and shares always use real colors
- **Privacy mode**: obfuscates your content so you can show your workflow
  publicly without moving things around or staying in a private setting; it can
  be scoped to individual content and can extend to the entire window
- **Notices**: events appear at the bottom right, each saying what happened with
  context, with a thin bar that drains as the notice fades; errors stay until
  dismissed; a master switch and one switch per kind are available, and error
  notices cannot be turned off; a hidden notice is only not shown, and the
  action still happens
- **Quick actions**: a quick-action radial menu gives fast access to common
  commands at the pointer; actions in the menu can also have shortcuts assigned,
  so the same command is reachable from the keyboard or the radial menu
- **Shortcuts**: a read-only list in Settings with a working shortcut-capture
  input; common actions have shortcuts and can be rebound
- **Changelog dialog**: a modal opened from the Dashboard and from About, next
  to the version number; it holds one Markdown file per released version,
  bundled with the app and read-only, with versions listed newest first as
  collapsible sections and entries grouped under fixed headings (New,
  Improvements, Fixes, QoL), and empty headings skipped
- **Diagnostics**: "Open logs folder" and "Copy diagnostics" in Settings; the
  summary holds app version, operating system, recent errors, and which settings
  are on or off, but not library content, image names, tokens, user name, or
  folder paths
- **Footer and status bar**: shows the app version, the time, and an
  update-available pill next to the version label when one is available

### App behavior

- **Single instance**: only one ProFlo runs per user, and launching again brings
  the running window forward and passes along any file that was opened
- **Close to tray**: closing the window hides it and keeps ProFlo running, so
  reopening is instant and background work continues; the tray menu offers Open
  ProFlo, Back up now, Check for updates, and Quit ProFlo; Quit really quits,
  and a first-time notice explains ProFlo is still running
- **Run on startup**: off by default, chosen in the wizard and Settings; when
  on, ProFlo starts when you sign in, starting hidden in the tray if
  close-to-tray is on and otherwise opening its window
- **Crash log**: a local log in the app data folder, rotated by day and size,
  keeping a limited history; a crash and an unhandled interface error are both
  written with a backtrace where there is one, and a marker detects an unclean
  exit so the next launch says so and offers to open the logs folder or copy a
  diagnostics summary; nothing is sent anywhere
- **Updates**: checks for a newer version on launch and periodically; the check
  requests a small file naming the latest version and sends no library content
  and no personal information; when one is found, the app says so, downloads
  after agreement, and asks to restart, and it never restarts mid-work; updates
  are signed, only signed updates are accepted, and an automatic backup is taken
  before an update is applied
- **Installers**: a Windows installer and a signed, notarized macOS app

### First use

- **First-launch wizard**: a short required wizard: greet and profile; explain
  and configure backup; background behavior; update checks; explain the
  Dashboard and Projects; create the first project; an optional practice session
  can be skipped
- **Help section**: a full help page, structured like Settings, explaining
  everything you need to know about the app
- **Example project**: a build-versioned artefact, created on request and never
  seeded, read-only in source so you edit your own copy, with the same content
  each time it is created from the current build; it is organized into spaces by
  feature ("Drawing", "Text", "Images", and so on), so it doubles as a living
  feature showcase and a lightweight tutorial
- **Dashboard**: lists projects and global spaces; the ProFlo logo returns to
  the Dashboard, and clicking it while already there does nothing; the page is
  labelled "Dashboard", not "Home", and your name appears in the body, not the
  header

### Integrations

- **In-app feedback**: you can report issues or send feedback from inside the
  app, sent directly to the developer; it is the app's one outbound channel
  besides update checks and, later, sharing, and it is always initiated by you

**After 1.0:** sharing mode, prepared posts, direct posting, share drafts, the
post log, accounts, external links, audio and video, readable text/Markdown
documents, web link objects, plans, timelines, and agenda, presentation mode,
the relational node view, shapes, masonry and live layouts, custom themes,
selective undo, named workspace presets, separate operating-system windows and
picture-in-picture, Linux support, and tutorials and embedded help videos.

## How it feels

ProFlo is spatial, quiet, tactile, and visual-first. The canvas dominates and
the interface stays restrained: subtle selection outlines, clear drag-and-drop
states, consistent zoom behavior. Color helps recognition and is never a
required status system.

Spaces are not separate pages. Their contents are visible inside their frames
and gain detail as you approach. Going deeper is zooming, not changing pages.

## Platform and stack

Local-first, single-user desktop app for macOS and Windows (Linux later).

- **Shell:** Tauri 2
- **Backend:** Rust (owns storage, files, and all network calls)
- **Frontend:** React, TypeScript, Vite, npm
- **Styling and components:** Tailwind CSS, shadcn/ui
- **Interface state:** Zustand
- **Database:** SQLite, accessed only from Rust
- **Canvas:** DOM with CSS transforms, a custom camera and nested-space module
- **Docking:** Dockview
- **Tests:** Vitest, React Testing Library, cargo test
- **File formats:** `.pflob` (whole-app backup) and `.pflop` (project export),
  both zip archives with a manifest and checksums, one shared reader and writer

---

## Status

ProFlo is in active development. Version 1.0 covers the core spatial workspace:
nested spaces, direct manipulation, images, text, drawing, groups, layouts, tags
and search, dockable viewports, per-edit saving and undo, backups and project
files, and the application lifecycle.

**After 1.0:** sharing mode and prepared posts, direct posting, audio and video,
web link objects, text/Markdown docs, plans, timelines and agenda, presentation
mode, the relational node view, shapes, masonry and live layouts, custom themes,
selective undo, named workspace presets, separate OS windows and
picture-in-picture, Linux support, and tutorials and embedded help videos.

## File types

ProFlo has two file types. Both are ordinary zip archives with their own
extension and a fixed layout. Renaming one to `.zip` always works, so your
images are never locked in.

|            | **Backup** `.pflob`                                                           | **Project** `.pflop`                                     |
| ---------- | ----------------------------------------------------------------------------- | -------------------------------------------------------- |
| Covers     | The whole app: the library, portable settings, and every image file           | One project and everything reachable from it             |
| Purpose    | Disaster recovery, moving to a new computer                                   | Moving one project to another computer or person         |
| Opening it | **Restore.** Replaces the library and portable settings, after a confirmation | **Import.** Adds a new project. Never replaces or merges |

---

## Privacy

ProFlo runs no server and relays nothing. There is no analytics, no telemetry,
and no crash uploads. Every network use is listed in the app's documentation and
can be turned off. Nothing is sent anywhere without your consent.

Your data stays on your machine. Nothing is stored on our servers, and we never
touch your files. Nothing leaves the app except what you selectively send, such
as feedback and later sharing. There is no subscription.

---

## Known limitations and constraints

- **Platform.** macOS and Windows in the current product; Linux later.
- **Single user, local first.** There is no account system, no server, and no
  telemetry.
- **Performance envelope.** Built for smooth pan and zoom with about 500 objects
  in one space and 10,000 objects in a library. Distant content reduces detail
  and thumbnails load lazily.
- **Color is never a status system.** Color aids recognition, and selection,
  hierarchy, and status are always shown by more than color.
- **Media.** Images, text, and freehand drawing are the current object types.
  Video, audio, and readable text documents arrive after 1.0, each as its own
  object type on the same import, content, reference path.
- **Sharing is after 1.0.** All sharing, posting, and account features are fenced
  as post-1.0.
- **No automatic action.** Nothing is posted, reorganized, or sent on its own.
  Every outbound action is started by the user.
- **No subscription.** The product is a one-time install. Cloud services may be
  offered later as an opt-in.

---

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to
report bugs, propose features, and set up a development environment.

## Security

Found a vulnerability? Do not open a public issue. See
[SECURITY.md](SECURITY.md) for how to report it privately.

## License

ProFlo is released under the MIT License. See [LICENSE](LICENSE) for details.

By contributing, you agree to the contributor terms in
[CONTRIBUTING.md](CONTRIBUTING.md).

## Brand

**ProFlo, Ideas have room to grow.**

A spatial creative environment where ideas, images, and projects can flow,
connect, and take shape.

---

_ProFlo is not affiliated with PureRef, Miro, Figma, or any other product
mentioned for comparison._
