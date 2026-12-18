# Security Policy

## Supported versions

ProFlo is in active development toward 1.0. Security fixes are applied to the latest released version. Older versions are not supported.

| Version        | Supported |
| -------------- | --------- |
| Latest release | Yes       |
| Older releases | No        |

---

## Reporting a vulnerability

**Do not open a public issue for a security vulnerability.**

Report it privately through GitHub's private vulnerability reporting:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Describe the issue, the steps to reproduce it, and the potential impact.

If private reporting is not available, contact the maintainer directly through the contact method listed on their GitHub profile (@JustAutoAttack).

Please include:

- **What the vulnerability is** and where it lives.
- **How to reproduce it**, step by step.
- **What an attacker could do** with it.
- **Your environment** — OS and ProFlo version.

---

## What to expect

- Reports are acknowledged within a few days.
- You will be told whether the issue can be reproduced and what is planned.
- You will be kept updated as a fix is developed.
- You will be credited in the release notes unless you prefer not to be named.

Please give us a reasonable amount of time to fix the issue before disclosing it publicly.

---

## Scope

ProFlo is a local-first, single-user desktop app. Its security-relevant surface includes:

- **Local storage** — the library database and image files.
- **Backups and project files** — `.pflob` and `.pflop` archives.
- **Secure storage** — account tokens and keys, which live in the operating system's secure storage.
- **Network calls** — update checks, and (after 1.0) sharing and direct posting.
- **Updates** — update packages are signed with a dedicated update key, separate from the operating-system code-signing certificates, and the app only accepts updates signed by it.

Out of scope:

- Issues that require an attacker to already have full control of the machine.
- Issues in third-party services that ProFlo connects to, unless ProFlo handles the connection insecurely.
- Social engineering.

---

## Design commitments

These are part of how ProFlo is built, and reports that show them being violated are in scope:

- **Secrets never touch files.** Tokens and keys live in the operating system's secure storage and are never written to the database, backups, project files, or logs.
- **Nothing leaves without consent.** Every network use is started or enabled by the person and shows exactly what will be sent. There is no analytics, no telemetry, and no crash uploads.
- **All network calls are made by Rust**, directly from the person's machine to the service. ProFlo runs no server and relays nothing.
- **A newer database is refused by an older app**, so there is no silent downgrade.
- **A backup is taken before an update is applied**, and the database is copied aside before any migration.

---

## Known non-issues

- **Diagnostics summaries** are generated locally, with personal paths, content, image names, tokens, and the user name removed. They are never sent anywhere unless the person chooses to share them.
- **The example project** is read-only in source and kept apart from the person's own library. Editing your copy is expected.
