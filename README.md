# ProFlo

**Ideas have room to grow.**

ProFlo is a spatial creative workspace for collecting, arranging, exploring, connecting, and presenting creative work. It combines the direct manipulation of a reference board with spaces nested inside spaces, a zoomable canvas, and dockable viewports.

> **Everything lives in a space, and spaces live inside spaces.**

It's a place to work, not a database to maintain.

**Docs:** [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [License](LICENSE)

---

## Screenshots

> _Images coming soon._

| Dashboard                                            | Primary workspace                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| ![ProFlo Dashboard](media/screenshots/dashboard.png) | ![ProFlo Workspace](media/screenshots/workspace.png)                    |
| Projects and global spaces at a glance               | A spatial canvas with nested spaces, dockable panels, and the tree view |

---

## What it is

ProFlo is for people who think visually and work across many references, ideas, and projects at once. Drag an image in and start working. Move, resize, rotate, group, annotate, and arrange anything on the canvas. Zoom continuously into nested spaces without loading new pages. See and navigate the whole nesting structure at a glance. Work in several viewports at once.

It is not another moodboard, whiteboard, or project organizer. Its defining interaction is **nested spatial navigation**: you zoom into a space, work inside it, create further spaces, and move between levels without changing pages.

## Core ideas

**Spaces.** A space is a container you can zoom into. It has a title, tags, color, background, and contents. Its interior is an unbounded canvas. On its parent canvas it appears as a frame that previews its contents. The global space is the root; a project is a space placed directly in the global space; any space can contain other spaces.

**Objects.** An object is anything that can be placed in a space: image, text, drawing, widget, or space. All objects are taggable. Only spaces can be entered.

**Placement and links.** An object is separate from its placement, which is one appearance of it in a space. Content, title, tags, and color belong to the object. Position, size, rotation, stacking order, crop, and group membership belong to the placement. Dragging moves; Alt-drag or Paste as link creates another placement of the same object.

**Groups.** A group binds objects in one space so they move together. It is not a space and cannot be entered. A group can have a name, color, and tags. Clicking a member selects the group; double-clicking reaches inside to edit that member. Ungroup breaks the binding and leaves everything where it is. Groups can be nested.

**Convert to space.** Give a selection its own place. Convert to space replaces the selection with a space of the same position and size, with the contents inside it, so the canvas looks almost unchanged. Move contents out reverses it.

**Viewports and workspace.** A viewport is a dockable window onto a space, with its own zoom, pan, and navigation. A workspace is a saved arrangement of viewports and panels. All viewports show the same underlying content, so an edit in one appears in the others at once.

## Features

- **Nested spaces** — zoom continuously into spaces within spaces; breadcrumbs and a tree view keep you oriented
- **Direct manipulation** — move, resize, rotate, group, annotate, and arrange anything on the canvas
- **Images** — drag from the operating system; the app copies each file into its own library so moving the original breaks nothing; crop, fit, caption, tag, and convert to space
- **Text and drawing** — type directly on the canvas; draw freehand with pen size and color; strokes can attach to images
- **Groups and drawing groups** — bind objects to move together; ungroup leaves everything where it is
- **Auto-layout** — uniform grid, row, and column layouts that arrange once and leave ordinary editable positions
- **Tags and search** — flat user-defined tags, search by name, text content, and tag name; filter by tag and type; dim-not-hide results
- **Dockable viewports** — split, tab, drag to dock, resize, and close panels; open any space in a new viewport
- **Canvas visibility filter** — dim everything except matching objects without hiding or changing anything
- **Selection mode** — build a set by clicking objects, then act on the set
- **Per-edit saving and full undo** — every completed action is saved the moment it finishes; there is no Save button
- **Trash** — deleted objects with no remaining route from the global space can be restored
- **Backups and project files** — `.pflob` backups with auto-backup, and `.pflop` project export and import
- **Accent color** — sampled from the app icon, or Neutral or Custom
- **Focus mode** — hides panels and unused tools without changing content
- **Settings and help** — a full settings page with search, and a help section covering every shipped feature
- **Example project** — a build-versioned feature showcase and lightweight tutorial, created on request and never seeded into your library

## How it feels

ProFlo is spatial, quiet, tactile, and visual-first. The canvas dominates and the interface stays restrained: subtle selection outlines, clear drag-and-drop states, consistent zoom behavior. Color helps recognition and is never a required status system.

Spaces are not separate pages. Their contents are visible inside their frames and gain detail as you approach. Going deeper is zooming, not changing pages.

## Principles

1. **Direct manipulation first.** Ordinary creative actions never require a form.
2. **One canvas, many depths.** Going deeper is zooming, not changing pages.
3. **Identity is separate from placement.**
4. **Layout is a behavior, not a content type.**
5. **Views never duplicate content.**
6. **Progressive disclosure.** The default is a canvas, a few tools, and the tree.
7. **Nothing is lost.** Every change is saved and can be undone.
8. **Nothing leaves without consent.** Anything that sends data outside the app is started or enabled by the user, and shows exactly what will be sent.

## Platform and stack

Local-first, single-user desktop app for macOS and Windows (Linux later).

Built with Tauri, Rust, React, TypeScript, Vite, and Tailwind CSS.

## Status

ProFlo is in active development. Version 1.0 covers the core spatial workspace: nested spaces, direct manipulation, images, text, drawing, groups, layouts, tags and search, dockable viewports, per-edit saving and undo, backups and project files, and the application lifecycle.

**After 1.0:** sharing mode and prepared posts, direct posting, audio and video, web link objects, text/Markdown docs, plans, timelines and agenda, presentation mode, the relational node view, shapes, masonry and live layouts, custom themes, separate windows, and Linux support.

## File types

ProFlo has two file types. Both are ordinary zip archives with their own extension and a fixed layout. Renaming one to `.zip` always works, so your images are never locked in.

|            | **Backup** `.pflob`                                                           | **Project** `.pflop`                                     |
| ---------- | ----------------------------------------------------------------------------- | -------------------------------------------------------- |
| Covers     | The whole app: the library, portable settings, and every image file           | One project and everything reachable from it             |
| Purpose    | Disaster recovery, moving to a new computer                                   | Moving one project to another computer or person         |
| Opening it | **Restore.** Replaces the library and portable settings, after a confirmation | **Import.** Adds a new project. Never replaces or merges |

## Privacy

ProFlo runs no server and relays nothing. There is no analytics, no telemetry, and no crash uploads. Every network use is listed in the app's documentation and can be turned off. Nothing is sent anywhere without your consent.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report bugs, propose features, and set up a development environment.

## Security

Found a vulnerability? Do not open a public issue. See [SECURITY.md](SECURITY.md) for how to report it privately.

## License

ProFlo is released under the MIT License. See [LICENSE](LICENSE) for details.

By contributing, you agree to the contributor terms in [CONTRIBUTING.md](CONTRIBUTING.md).

## Brand

**ProFlo — Ideas have room to grow.**

A spatial creative environment where ideas, images, and projects can flow, connect, and take shape.

---

_ProFlo is not affiliated with PureRef, Miro, Figma, or any other product mentioned for comparison._
