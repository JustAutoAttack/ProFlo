# ProFlo — Product Design Document

---

## 1. Identity

ProFlo is a spatial creative workspace for collecting, arranging, exploring,
connecting, and presenting creative work. It combines the direct manipulation of
a reference board, spaces nested inside spaces, a zoomable canvas, and the
dockable viewports of professional creative tools.

**A world within your work.**

It is a place to work, not a database to maintain.

ProFlo is for visual creators — designers, illustrators, photographers, art
directors, writers, makers — whose work doesn't fit neat folders or pages. Their
material arrives from everywhere, relates in ways a file hierarchy can't
capture, and grows over time. ProFlo gives that material room: a canvas you can
put anything on, spaces you can go into, and a workspace that keeps the whole
picture in view while you work on the parts.

### The problem

Creative work is usually forced into structures built for administration:
folders, pages, documents, lists. Those structures answer "where does this file
go?" but not "what does this belong with?", "what am I exploring?", "what does
this become?". Context is scattered across tools, with references in one place,
notes in another, and the actual work in a third, and the thread between them is
lost.

### What ProFlo changes

ProFlo replaces folders with **spaces** you can enter, and pages with a
**canvas** you can put anything on. You zoom into a space, work inside it,
create further spaces, and move between levels without changing pages. Your
material stays in one place, in the relationships you made, at every level of
depth.

### The defining interaction

**Nested spatial navigation.** Going deeper is zooming, not changing pages.
Spaces live inside spaces, a space's contents are visible inside its frame, and
they gain detail as you approach. The whole structure stays present, so you
never lose the context of the larger workspace while working on a small part of
it.

### Positioning

ProFlo is not a moodboard, a whiteboard, a task manager, or a project tracker.
Its defining interaction is nested spatial navigation, and its purpose is giving
creative work room to expand without forcing it into rigid workflows.

### Brand promise

**Ideas have room to grow.**

Creative work is not forced into a shape before it is ready. "Room" is the
unbounded canvas, always larger than what is on it. "Grow" is the space, which
starts as one image or one note and becomes a place with its own contents and
spaces inside it. Nothing is finished on arrival, and everything can expand,
connect, and deepen without being moved, rebuilt, or filed somewhere else.

The promise is structural rather than decorative. It is why spaces nest, why the
canvas has no edges, why an object can be converted into a space and a space can
be opened to hold more, and why nothing is automatically organized, archived, or
hidden. ProFlo does not decide what your work becomes. It keeps a place ready
for whatever it becomes next.

---

## 2. Design Principles

These are the rules that drive every decision, past and future. They exist to
keep solving the problems above while respecting the person doing the work.

1. **Direct manipulation first.** Ordinary creative actions never require a
   form. You move, resize, draw, arrange, and organize by doing it.

2. **One canvas, many depths.** Going deeper is zooming, not changing pages. The
   workspace is one continuous place, not a set of screens.

3. **Identity is separate from placement.** An object is not its appearance in a
   space. Content, title, tags, and color belong to the object, while position,
   size, rotation, stacking, and crop belong to where it sits. Change the object
   and it changes everywhere; change the placement and it changes only here.

4. **Layout is a behavior, not a content type.** Arranging things is something
   you do to objects, not a different kind of object. A layout arranges once and
   leaves ordinary, editable positions.

5. **Views never duplicate content.** A view shows what exists and does not make
   a copy. Linking, filtering, searching, and navigating all reference the same
   underlying content.

6. **Progressive disclosure.** The default is a canvas, a few tools, and the
   tree. Depth is there when you reach for it, not in your face.

7. **Nothing is lost.** Every completed change is saved the moment it finishes
   and can be undone. The app protects your work without asking you to manage
   it.

8. **Nothing leaves without consent.** Anything that sends data outside the app
   is started or enabled by you, and shows exactly what will be sent. Your data
   stays on your machine. We run no servers and never touch your files.

9. **Your property is yours.** ProFlo references your files where they live
   unless you choose to make a copy inside the app. You always know what is
   stored, where it is stored, and what lives only as a reference.

10. **Color is never the only signal.** Selection, hierarchy, and status are
    always shown by more than color, so nothing is lost when color is
    unavailable or turned off.

11. **The interface stays quiet.** The canvas dominates. Chrome is restrained so
    the work is what you see.

12. **The person is present in the process.** ProFlo never reorganizes your work
    on its own, never posts anything automatically, and never makes a decision
    about your material without you. Assistance, when it comes, is a suggestion
    you accept or ignore.

---

## 3. Core Concepts

**Space.** A container you can zoom into. It has a title, tags, color,
background, and contents. Its interior is an unbounded canvas. On its parent
canvas it appears as a frame that previews its contents. The global space is the
root of everything; a project is a space placed directly in the global space;
and any space can contain other spaces.

**Content.** The material you bring into ProFlo, images today and video, audio,
and text files as the product grows. Content lives in your library. By default
it is a reference to a file where you put it, and you can choose to make a hard
copy inside the app instead.

**Object.** Anything that can be placed in a space: an image object, a text
object, a pencil stroke, a group, or a space. An object is a canvas
representation, not the file itself. All objects share the same base behaviors,
which are selecting, moving, resizing, rotating, stacking, grouping, tagging,
duplicating, linking, deleting, and converting. Only spaces can be entered. Text
and drawings are not spaces.

**Placement.** One appearance of an object in a space. An object can have more
than one placement, which is a link, and all placements show the same object.
Position, size, rotation, stacking, crop, and group membership belong to the
placement. Content, title, tags, and color belong to the object.

**Group.** Binds objects in one space so they move together. A group is not a
space and cannot be entered. It can have a name, color, and tags. Groups can be
nested.

**Viewport.** A dockable window onto a space, with its own zoom, pan, and
navigation. All viewports show the same underlying content, so an edit in one
appears in the others at once.

**Workspace.** A saved arrangement of viewports and panels.

**Project.** A space placed at the root of the tree. Projects are the top level
of organization, and content can be used across multiple projects.

---

## 4. Tech Stack

ProFlo is a local-first, single-user desktop application.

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
- **Platforms:** macOS and Windows first; Linux later

---

## 5. Features

Features are grouped into modules. Modules are ordered the way a person meets
them — the canvas first because it is the product, then what populates it, then
the mechanics and organization that follow, then navigation and workspaces,
then the app-level behavior around it. Within each module, items are ordered
from the action a user takes first to the ones that unfold from it.

**Module map**

| # | Module | What it owns |
|---|--------|--------------|
| 5.1 | Canvas | The unbounded surface, zoom/pan, current space, previews, visibility |
| 5.2 | Objects | Object DNA, the object types, the Content library and import |
| 5.3 | Editing | Direct manipulation, placement/link semantics, crop/fit, stacking, conversions |
| 5.4 | Organization | Grouping, selection and selection mode, tags, search, auto-layout |
| 5.5 | Navigation | Nested zoom, breadcrumbs, tree view, targets/fit, linked navigation |
| 5.6 | Workspaces | Viewports, docking, saved layouts, projects, details, focus, cameras |
| 5.7 | App and Data | Saving, undo, Trash, storage, backup/export/import, reset, ownership |
| 5.8 | Personalization | Settings, profile, themes, colors, privacy, notices, quick actions, shortcuts, changelog, diagnostics, footer |
| 5.9 | First Use | Wizard, help, example project, dashboard |
| 5.10 | Integrations | In-app feedback (post-1.0 sharing lives in §7) |

### 5.1 Canvas

The surface itself: what you see, how you move through it, and how it reports
where you are.

**Infinite canvas.** An unbounded spatial surface per space. There are no page
edges and no fixed artboard, so content lives anywhere and the space grows as
content grows.

**Zoom.** Continuous zoom toward the cursor. Zoom is the measure of depth:
zooming in approaches a space and zooming out pulls back. Zooming is not
page-switching.

**Pan.** Moving the view around the canvas.

**Current space.** When a space fills most of a viewport it becomes the current
space, new objects and tool actions apply to it, and the path updates. Dropping
something on a space frame places it inside.

**Space previews.** A space's frame shows a fitted preview of its contents. The
fit updates while you are outside the space and not while working in it. A
chosen cover image can replace the preview, and the preview can be arranged,
built from chosen images, or set to preserve the space's own layout.

**Canvas visibility filter.** Dims everything on the canvas except objects
matching chosen criteria, without hiding or removing anything. Filtering never
changes content, layout, or undo history.

### 5.2 Objects

What can be placed, what it is made of, and where the underlying material comes
from. All objects share the same base behaviors (Object DNA); the entries below
are the shared base, the types that differ, and the library they draw from.

**Object DNA.** Every object on the canvas shares the same base behaviors: it
can be selected, moved, resized, rotated, stacked, grouped, tagged, duplicated,
linked, deleted, and converted. Object types differ only in what is specific to
them.

**Content and import.** Files are imported into your Content and then referenced
on the canvas. Importing references the source path by default, so the file
stays where you put it and the app does not immediately copy it. You can choose,
at import or later, to make a hard copy stored inside the app. Because a
reference points at the source, editing the file outside the app updates what
the app shows, and moving or deleting the file outside the app leaves the item
unlinked. You can import one file or many at once, and they become available
immediately. Video, audio, and text files follow the same import → content →
reference path as the product grows.

**Image objects.** The canvas representation of an imported image. The object
has a frame on the canvas, while the image itself lives in Content as either a
reference to a source file or a hard copy inside the app. An object supports a
caption and tags, and it can be converted into a space.

**Text objects.** Typed directly on the canvas and editable in place. Font size,
weight, alignment, color, and highlight are adjustable. Text can sit over
images.

**Pencil objects.** Freehand strokes drawn on the canvas. Stroke size and color
can be chosen before drawing and changed afterward on selected strokes.

**Eraser.** Removes whole strokes.

**Image-attached strokes.** A stroke that starts on an image attaches to it and
follows it, including into other appearances of that image. A stroke can be
detached or reattached, and other strokes belong to the space.

**Content tags.** Tags can be applied to objects and also to content itself. A
tag applied to content is carried onto any object created from that content.

### 5.3 Editing

Direct manipulation and the placement/link semantics that make editing
non-destructive: what belongs to the object versus where it sits.

**Move, resize, rotate.** Direct manipulation of any object: drag to move,
handles to resize, rotate. Resizing works on every object type, including
rotated ones.

**Stacking order.** Objects have a stacking order within their space,
changeable.

**Crop and fit.** Images can be cropped or fitted within their frame. Crop and
fit belong to the placement, not to the object or the file.

**Placements and links.** An object is separate from each appearance of it in a
space. Content, title, tags, and color belong to the object and change
everywhere, while position, size, rotation, stacking, crop, and group membership
belong to the placement and change only here. An object can appear in more than
one place as a link, and duplicating or pasting creates an independent copy.
Links may form loops, and the path shown follows the route actually taken.

**Convert image to space.** Turns a selected image object into a space of the
same position and size, with that image inside it. The new space starts with the
image's title and tags, annotations attached to the image stay attached, and
other appearances of the image remain ordinary images.

**New image from selection.** Creates a new image object from the pixels in a
selected area, leaving the originals unchanged.

**Relink media.** Reconnects a referenced item to its source file when the
source has moved outside the app. The item keeps its place, tags, and layout;
only the path is updated.

**Unlinked content.** When a referenced file is moved, renamed, or deleted
outside the app, the app sees that the path no longer exists and shows the item
as unlinked. The content is flagged as missing and can be relinked or removed.
This applies to content that was not copied into the app. When a copy is made,
there are two content items: one for the raw file reference and one for the copy
inside the app.

### 5.4 Organization

Ways of binding, selecting, filtering, and finding objects — all of which leave
objects in place.

**Groups.** Binds objects in one space so they move together. A group is not a
space and cannot be entered. It can have a name, color, and tags. Selecting a
member selects the group, reaching inside edits the member, and Ungroup breaks
the binding and leaves everything where it is. Groups can be nested.

**Drawing groups.** Grouping several drawings makes a drawing group that behaves
as one drawing. It can be broken back into separate drawings, each keeping its
own size and color.

**Convert selection to space.** Creates a space around a selection at the same
position, with relative positions kept, so the canvas looks almost unchanged. A
converted group carries its name, color, and tags to the space.

**Move contents out.** Moves a space's contents back into the parent and removes
the empty space, and the contents keep their sizes and layout. This is the
reverse of Convert to space, and there is no separate Dissolve action.

**Selection.** Click to select one item, add or remove with modifier-click, drag
a marquee to select an area, or select all within the current space. A selection
is kept while an action runs on it.

**Selection mode.** A mode that dims the canvas, where objects are highlighted
to build a set and then the set is acted on. Each action on the set is one undo
step. Scope is the current canvas only, not across nested spaces.

**Tags.** User-defined flat tags with names unique ignoring case, attached to
spaces and images and groups. Filter by tag and type, with results dimmed rather
than hidden.

**Tag manager.** Create, rename, and delete tags, and see assignments, in
Settings. Renaming or moving a tag keeps its assignments.

**Search.** Covers title, text content, tags, type, project, and date. From a
result you can zoom to it, open it in a new viewport, select it, or link it into
the current space.

**Auto-layout.** Select objects, choose Auto-layout, and pick a mode: Uniform
grid with equal cells, or Row/Column to arrange in a line. Controls fit the
mode, including gap, padding, alignment, sort order, and columns, and aspect
ratio is preserved by default. Layouts arrange once and leave ordinary editable
positions. A group counts as one item.

### 5.5 Navigation

How you move through depth and back out, and the views that mirror the
structure.

**Nested spatial navigation.** Zooming into a space moves deeper without loading
a new page. Spaces live inside spaces, a space's contents are visible inside its
frame, and they gain detail as you approach. Zooming out inside a space stops
short of leaving it, leaving by zoom-out takes a deliberate action, and Esc
always leaves.

**Breadcrumbs.** The path showing how you got here. Clicking any level zooms
back to it. Breadcrumbs follow the path actually taken, including through links
and loops.

**Tree view.** A collapsible panel showing the whole nesting structure. Every
space, group, and object has a row with a type icon, a thumbnail, and a title.
Navigating from a row brings the last active canvas to that item, and selection
is shared with the last active canvas. Rows can be dragged to move items between
spaces or to link them, the tree can be filtered by name, type, or tag, and
items can be renamed in place.

**Zoom targets and fit.** Fit view zooms out to show the whole space. Any space
can be opened in a new viewport from its menu.

**Linked object navigation.** A linked version of another object can be placed
anywhere, navigating to the link goes to the original, and updating the original
updates the link. This makes links a navigation aid as well as a reuse
mechanism.

### 5.6 Workspaces

Docking, layouts, projects, and the per-viewport state that keeps the whole
picture in view while you work on a part.

**Viewports.** A dockable window onto a space with its own zoom, pan, and
navigation. All viewports show the same underlying content, so an edit in one
appears in the others at once.

**Docking and panels.** Panels are dockable: movable, tabbable, resizable,
closable, splittable side by side or top and bottom, and draggable to dock. The
canvas panel cannot be closed.

**Open in new viewport.** Opens a space in a second viewport. Objects can be
dragged between viewports.

**Saved layouts.** An app-defined default dock layout cannot be changed, while a
custom layout can be saved and promoted to the default, so you can switch
between layouts and get back into a workflow quickly. New projects get the
current default, and Reset layout returns to it.

**Projects.** A project is a space placed at the root of the tree, which is the
global space. Projects are the top level of organization, and content can be
used across multiple projects.

**Details panel.** Shows the selected item, or the current space when nothing is
selected: title, tags, color, type, dates, size and position, linked
appearances, and settings for the active tool.

**Focus mode.** Hides the panels and unused tools. It changes only the display,
never the content.

**Per-viewport cameras.** Each viewport keeps its own path, zoom, and pan, saved
and restored across restarts.

### 5.7 App and Data

The guarantees that protect the work: saving, undo, Trash, storage, backup and
transfer, and the ownership rules behind them.

**Per-edit saving.** Every completed action is saved the moment it finishes,
whether the end of a move or resize, a finished stroke, a committed text edit,
or a tag change. There is no Save button and no setting to turn it off. A crash
loses at most the action in progress.

**Undo and redo.** Covers every change to content and organization, including
move, draw, style, group, convert, move contents out, tag, import, project
import, and delete. A multi-object action undoes in one step. Zooming, panning,
and selecting are not undo steps. History lasts for the session.

**Delete and Trash.** Delete removes the placement. An object with no remaining
route from the global space goes to the Trash with its contents and can be
restored.

**Storage management.** You always know how much data is stored and where it is
stored, including which items are references to files outside the app and which
are hard copies inside it. Export, import, backup, and restore options are
reachable from the same place.

**Auto-backup.** Copies the whole library to a chosen folder on a schedule, on
by default, hourly, only when something has changed, and keeping the newest ten.
It takes a consistent snapshot, writes to a temporary name and renames on
completion, and runs in the background. A missing, full, or unwritable folder
produces a notice that stays. "Back up now" is reachable in Settings and from
the tray menu.

**Backup (.pflob).** A single file holding the whole app: the library, the
portable settings, and every copied file. Live content is saved as its path only. Restoring validates the whole file
first, shows a confirmation, saves a safety copy, and then replaces everything.
Machine-local settings are kept, newer format versions are refused, and older
backups are accepted.

**Project export (.pflop).** Exports one project and everything reachable from
it: the project space, nested spaces, groups, placements, text, strokes,
annotations, the images they use, and the tags those items use. It does not
include the Trash, drafts, other projects, or settings. Links to items outside
the project bring them along as ordinary copies, and the dialog states how many.

**Project import.** Imports a `.pflop` as a new project in the global space,
with new identifiers for everything, references remapped, a numbered name on
collision, tags created from the file, imported links pointing at imported
copies, and nothing linking into the existing library. It is validated in full
first, applied in one transaction, and is one undo step. The preview reads only
the manifest and shows contents and size.

**Opening files.** Opening a backup or project file, or dropping it onto the
window, opens ProFlo and shows the Restore or Import dialog. Nothing is restored
or imported without confirmation.

**Reset all data.** Clears the library and returns the app to a fresh state. It
is destructive: it confirms first, saves a safety backup, and is not undoable.

**Data ownership.** Your data stays on your machine. Nothing is stored on our
servers, and we never touch your files. Nothing leaves the app except what you
selectively send, such as feedback and later sharing. There is no subscription.

### 5.8 Personalization

The settings surface and the display-only switches that make the app yours
without touching the library.

**Settings page.** A full page with a left rail of sections and right content
that scrolls continuously across sections, each with subsections, plus a search
box that filters the settings. Sections include Profile, Appearance, Notices,
General, Workspace, Tags, Library, Shortcuts, Diagnostics, and About. "Check for
updates" sits in the left rail footer with a "last checked at" line.

**Profile.** A name, editable in Settings and stored with the settings. It is a
label, not an account.

**Themes and accent color.** Built-in themes. The accent color comes from the
app's icon, whose main color becomes the call-to-action color, and the accent
choice is Neutral or Custom. A custom color drives the interface chrome and
selection states, while call-to-action buttons carry a gradient border that
fills on hover.

**Default colors.** Every default color is a setting: the color a new space,
image frame, text, stroke, and group starts with. Each can be reset. An item
with no chosen color shows the default, so changing a default recolors those
items, while an item with a chosen color keeps it.

**Plain colors switch.** Temporarily shows everything in its default color,
hiding any color you have changed. It is display only: nothing in the library
changes, nothing enters undo history, and switching it off brings every changed
color back. It has a visible indicator while on and is off at every launch.
Exports and shares always use real colors.

**Privacy mode.** Obfuscates your content so you can show your workflow
publicly without moving things around or staying in a private setting. It can be
scoped to individual content and can extend to the entire window.

**Notices.** Events appear at the bottom right, each saying what happened with
context ("Deleted 4 items", "Copied selection"), with a thin bar that drains as
the notice fades. Errors stay until dismissed. A master switch and one switch
per kind are available, and error notices cannot be turned off. A hidden notice
is only not shown, and the action still happens.

**Quick actions.** A quick-action radial menu gives fast access to common
commands at the pointer. Actions in the menu can also have shortcuts assigned,
so the same command is reachable from the keyboard or from the radial menu.

**Shortcuts.** A read-only list in Settings with a working shortcut-capture
input. Common actions have shortcuts and can be rebound.

**Changelog dialog.** A modal opened from the Dashboard and from About, next to
the version number. It holds one Markdown file per released version, bundled
with the app and read-only. Versions are listed newest first as collapsible
sections, entries are grouped under fixed headings (New, Improvements, Fixes,
QoL), and empty headings are skipped.

**Diagnostics.** "Open logs folder" and "Copy diagnostics" in Settings. The
diagnostics summary holds app version, operating system, recent errors, and
which settings are on or off, but not library content, image names, tokens, user
name, or folder paths.

**Footer and status bar.** Shows the app version, the time, and an
update-available pill next to the version label when one is available.

### 5.9 First Use

What a person meets before they have made anything.

**First-launch wizard.** A short required wizard: greet and profile; explain and
configure backup; background behavior; update checks; explain the Dashboard and
Projects; create the first project. An optional practice session can be skipped.

**Help section.** A full help page, structured like Settings, explaining
everything you need to know about the app.

**Example project.** A build-versioned artefact, created on request and never
seeded, read-only in source so you edit your own copy, with the same content
each time it is created from the current build. It is organized into spaces by
feature ("Drawing", "Text", "Images", and so on), so it doubles as a living
feature showcase and a lightweight tutorial.

**Dashboard.** Lists projects and global spaces. The ProFlo logo returns to the
Dashboard, and clicking it while already there does nothing. The page is
labelled "Dashboard", not "Home", and your name appears in the body, not the
header.

### 5.10 Integrations

The outbound channels; everything here is user-initiated. (Post-1.0 sharing
features are in §7.)

**In-app feedback.** You can report issues or send feedback from inside the app,
sent directly to the developer. It is the app's one outbound channel besides
update checks and, later, sharing, and it is always initiated by you.

*(Post-1.0: sharing mode, prepared posts, direct posting, share drafts, post log,
accounts, external links — see §7.)*

---

## 6. Known Limitations and Constraints

- **Platform.** macOS and Windows in the current product; Linux later.
- **Single user, local first.** ProFlo is a single-user desktop application.
  There is no account system, no server, and no telemetry.
- **Performance envelope.** Built for smooth pan and zoom with about 500 objects
  in one space and 10,000 objects in a library. Distant content reduces detail
  and thumbnails load lazily.
- **Color is never a status system.** Color aids recognition, and selection,
  hierarchy, and status are always shown by more than color.
- **Media.** Images, text, and freehand drawing are the current object types.
  Video, audio, and readable text documents arrive after 1.0, each as its own
  object type on the same import → content → reference path.
- **Sharing is after 1.0.** All sharing, posting, and account features are
  fenced as post-1.0.
- **No automatic action.** Nothing is posted, reorganized, or sent on its own.
  Every outbound action is started by the user.
- **No subscription.** The product is a one-time install. Cloud services may be
  offered later as an opt-in.

---

## 7. After 1.0

Large supporting features built on the core: sharing mode, prepared posts,
direct posting, share drafts, the post log, accounts, and external links; the
media expansion (audio, video, readable text/Markdown documents, and web link
objects); plans, timelines, and agenda; presentation mode; widgets and views
including the relational node view; the shape tool; masonry and live layouts;
selective undo; custom themes; named workspace presets; separate
operating-system windows and picture-in-picture; Linux support; tutorials and
embedded help videos.

---

## 8. Later

Unscheduled ideas: graph view, color analysis, scheduled and automated
publishing, collaboration, AI assistance that never reorganizes silently, and an
optional 3D overview.