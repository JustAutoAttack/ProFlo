# Contributing to ProFlo

Thanks for your interest in ProFlo. This document covers how to report problems, propose changes, and get a development environment running.

ProFlo is in active development. The codebase is changing quickly, so please open an issue before starting significant work.

---

## Ways to contribute

- **Report a bug.** Open an issue with steps to reproduce, what you expected, and what happened. Include your OS and the ProFlo version from the footer or Settings > About.
- **Propose a feature.** Open an issue describing the problem you're trying to solve, not just the solution. ProFlo's scope is deliberately narrow (see the README), so not every idea will fit.
- **Improve the docs.** Fixes to the README, help content, or this guide are welcome.
- **Submit a pull request.** For anything beyond a small fix, open an issue first so we can agree on the approach.

---

## Reporting bugs

A good bug report includes:

1. **What you did** — the steps, in order.
2. **What you expected** — the behavior you thought would happen.
3. **What happened** — the actual behavior, with a screenshot or screen recording if possible.
4. **Your environment** — OS and version, ProFlo version, and whether this is an installed build or a development build.
5. **Logs, if relevant** — Settings > Diagnostics > Copy diagnostics gives a summary with personal paths and content removed.

If ProFlo did not close properly, the next launch offers to open the logs folder or copy a diagnostics summary. Please include that.

---

## Proposing features

ProFlo is a spatial creative workspace, not a general-purpose productivity tool. Before proposing a feature, consider:

- Does it strengthen nested spatial navigation, direct manipulation, or the canvas?
- Does it fit the principles in the README (direct manipulation first, nothing is lost, nothing leaves without consent)?
- Is it already on the roadmap?

Features that require a status, assignee, date, or folder hierarchy are out of scope. Nothing in ProFlo should require a form for an ordinary creative action.

---

## Development setup

### Prerequisites

- **Rust** (stable toolchain)
- **Node.js** and **npm**
- **Tauri CLI**
- Platform build tools for macOS or Windows (see the Tauri documentation)

### Getting started

```bash
git clone https://github.com/JustAutoAttack/ProFlo.git
cd ProFlo
npm install
```

### Rust checks

Run from the `src-tauri` directory:

```bash
cd src-tauri
cargo test
cargo clippy
cd ..
```

### Frontend checks

Run from the repository root:

```bash
npm run format
npm run check
```

`npm run check` runs lint, format check, typecheck, and tests in one pass. Use `npm run test:watch` while developing.

### Running the app

Run from the repository root:

```bash
npm run tauri dev
```

### Building

```bash
npm run tauri build
```

Installers are signed and notarized for release builds. Local builds are unsigned.

---

## Project structure

| Path                     | Holds                                       |
| ------------------------ | ------------------------------------------- |
| `src/`                   | React interface                             |
| `src-tauri/`             | Rust backend: storage, files, network calls |
| `src/assets/changelogs/` | Bundled changelog files, read-only          |
| `changelogs/`            | One Markdown file per released version      |
| `docs/`                  | Screenshots and supporting documentation    |

Rust owns storage, files, and all network calls. React owns the interface. Every edit is one named, reversible command, which serves both per-edit saving and undo.

---

## Code guidelines

- **Match the existing style.** The codebase uses TypeScript, Tailwind CSS, and shadcn/ui.
- **Nothing leaves without consent.** Any network call must be started or enabled by the person and must show exactly what will be sent.
- **Don't add secrets to files.** Tokens and keys live in the operating system's secure storage, never in the database, backups, project files, or logs.
- **Write tests for behavior you change.** The release rule is that backup/restore and project export/import round trips must be proven before a release.

---

## Pull requests

- Keep pull requests focused. One change per PR is easier to review than a bundle.
- Describe what changed and why, and link the issue it addresses.
- Include screenshots or recordings for interface changes.
- Make sure the build passes and existing tests still pass.
- Update the changelog if the change is user-facing. Add an entry under the right heading (New, Improvements, Fixes, QoL) in the unreleased section.

---

## Commit messages

Use clear, imperative messages that describe the change:

```
Add convert to space for image selections
Fix zoom drift when pinching on trackpad
```

---

## Contributor license

By submitting a contribution (pull request, patch, or otherwise), you agree that:

1. You retain copyright to your contribution.
2. You grant JustAutoAttack (@JustAutoAttack) a perpetual, worldwide,
   non-exclusive, royalty-free, irrevocable license to use, reproduce, modify,
   distribute, sublicense, and relicense your contribution, including as part
   of ProFlo under its current or any future license.
3. Your contribution is your original work and does not knowingly infringe any
   third party's rights.

If you are contributing on behalf of an employer or other entity, you confirm
you have permission to do so.

See [LICENSE](LICENSE) for the project's own license.

---

## Questions

Open an issue or start a discussion. For security issues, do not open a public issue — see [Security](SECURITY.md).
