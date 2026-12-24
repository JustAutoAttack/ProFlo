# ProFlo

**Ideas have room to grow.**

ProFlo is a spatial creative workspace for collecting, arranging, exploring, connecting, and presenting creative work. It combines the direct manipulation of a reference board with spaces nested inside spaces, a zoomable canvas, and dockable viewports.

> **Everything lives in a space, and spaces live inside spaces.**

It's a place to work, not a database to maintain.

**Docs:**

- [Product Design](media/docs/ProductDesign.md)
- [Changelog](media/docs/Changelog.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [License](LICENSE)

---

## Screenshots

> _Images coming soon._

| Dashboard                                            | Primary workspace                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| ![ProFlo Dashboard](media/screenshots/dashboard.png) | ![ProFlo Workspace](media/screenshots/workspace.png)                    |
| Projects and global spaces at a glance               | A spatial canvas with nested spaces, dockable panels, and the tree view |

---

## What it is

ProFlo is for visual creators (designers, illustrators, photographers, art directors, writers, makers) whose work doesn't fit neat folders or pages. Their material arrives from everywhere, relates in ways a file hierarchy can't capture, and grows over time. ProFlo gives that material room: a canvas you can put anything on, spaces you can go into, and a workspace that keeps the whole picture in view while you work on the parts.

It is not a moodboard, a whiteboard, a task manager, or a project tracker. Its defining interaction is **nested spatial navigation**: going deeper is zooming, not changing pages. Spaces live inside spaces, a space's contents are visible inside its frame, and they gain detail as you approach.

---

## A quick glance

- **Space.** A container you can zoom into, with a title, tags, color, background, and contents. On its parent canvas it appears as a frame that previews its contents.
- **Content.** The material you bring in — images today, and video, audio, and text files as the product grows. References a file where you put it by default; a hard copy inside the app is optional.
- **Object.** Anything placed in a space: an image, text, a pencil stroke, a group, or a space. Every object shares the same base behaviors.
- **Placement.** One appearance of an object in a space. An object can have more than one placement (a link); all placements show the same object.
- **Group.** Binds objects in one space so they move together. Not a space, cannot be entered.
- **Viewport.** A dockable window onto a space, with its own zoom, pan, and navigation.
- **Workspace.** A saved arrangement of viewports and panels.
- **Project.** A space placed at the root of the tree.

Read the full model, principles, and feature set in the [Product Design](media/docs/ProductDesign.md).

---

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
- **File formats:** `.pflob` (whole-app backup) and `.pflop` (project export), both zip archives with a manifest and checksums, one shared reader and writer

---

## Status

ProFlo is in active development. Version 1.0 covers the core spatial workspace: nested spaces, direct manipulation, images, text, drawing, groups, layouts, tags and search, dockable viewports, per-edit saving and undo, backups and project files, and the application lifecycle.

See [Product Design](media/docs/ProductDesign.md) for the full feature set, principles, and what comes after 1.0.

---

## File types

ProFlo has two file types. Both are ordinary zip archives with their own extension and a fixed layout. Renaming one to `.zip` always works, so your images are never locked in.

|            | **Backup** `.pflob`                                                           | **Project** `.pflop`                                     |
| ---------- | ----------------------------------------------------------------------------- | -------------------------------------------------------- |
| Covers     | The whole app: the library, portable settings, and every image file           | One project and everything reachable from it             |
| Purpose    | Disaster recovery, moving to a new computer                                   | Moving one project to another computer or person         |
| Opening it | **Restore.** Replaces the library and portable settings, after a confirmation | **Import.** Adds a new project. Never replaces or merges |

---

## Privacy

ProFlo runs no server and relays nothing. There is no analytics, no telemetry, and no crash uploads. Every network use is listed in the app's documentation and can be turned off. Nothing is sent anywhere without your consent.

Your data stays on your machine. Nothing is stored on our servers, and we never touch your files. Nothing leaves the app except what you selectively send, such as feedback and later sharing. There is no subscription.

---

## Known limitations and constraints

- **Platform.** macOS and Windows in the current product; Linux later.
- **Single user, local first.** There is no account system, no server, and no telemetry.
- **Performance envelope.** Built for smooth pan and zoom with about 500 objects in one space and 10,000 objects in a library. Distant content reduces detail and thumbnails load lazily.
- **Color is never a status system.** Color aids recognition, and selection, hierarchy, and status are always shown by more than color.
- **Media.** Images, text, and freehand drawing are the current object types. Video, audio, and readable text documents arrive after 1.0, each as its own object type on the same import, content, reference path.
- **Sharing is after 1.0.** All sharing, posting, and account features are fenced as post-1.0.
- **No automatic action.** Nothing is posted, reorganized, or sent on its own. Every outbound action is started by the user.
- **No subscription.** The product is a one-time install. Cloud services may be offered later as an opt-in.

---

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report bugs, propose features, and set up a development environment.

## Security

Found a vulnerability? Do not open a public issue. See [SECURITY.md](SECURITY.md) for how to report it privately.

## License

ProFlo is released under the MIT License. See [LICENSE](LICENSE) for details.

By contributing, you agree to the contributor terms in [CONTRIBUTING.md](CONTRIBUTING.md).

## Brand

**ProFlo, Ideas have room to grow.**

A spatial creative environment where ideas, images, and projects can flow, connect, and take shape.

---

_ProFlo is not affiliated with PureRef, Miro, Figma, or any other product mentioned for comparison._
