# DSH Session Manager

A small, local-only **DeepSeek Harness (DSH)** plugin that adds a session management page to the Web UI.

Source: <https://github.com/orz-ing/dsh-session-manager>

It works with DSH's own services and storage instead of keeping private session state:

- the session list and titles come from `sessionPersistence` / `sessionQuery`;
- archive state comes from `workspaceRegistry` — the same set the sidebar's native archive control reads and writes;
- each session's storage directory is taken from its persistence snapshot's `location.path`, so a custom persistence root is followed automatically (`<DSH_HOME>/sessions` is only a fallback when a snapshot has no location).

## Features

- a **「会话管理」/ "Sessions" button in the conversation top bar**,
- a management page with one row per session (title + last-used time, creation time, size, color-tinted status badges), split into **Unarchived / Archived** sections in that order, each sorted newest-used first,
- **archive / unarchive** — writes the same workspace-registry archive set as the sidebar's native archive action, with a stop-and-archive confirmation when the session is running,
- **migrate / export** — a 「会话迁移」 button opens a “会话记录” dialog with the same grouped/sorted list (searchable) showing only each session's title + storage address and a checkbox; confirming opens the Windows folder picker and copies the selected session folders into the chosen target (originals untouched), plus an “open session storage folder” button that opens the fixed session storage root(s) in Explorer,
- **strict import** — an 「导入会话」 button accepts only a single current-format (v4) session log file or an exported folder containing exactly one such log (matching the backend's compression mode); it validates frames/checksums, header shape, events and seq order, rejects duplicates/subagents/old generations/extra files, wraps a bare file in its session-id folder, and attaches the session to a matching workspace when its cwd exists locally; inside the dialog a left-hand 「群体导入」 button opens a folder browser where multiple files/folders can be ticked or drag-selected, then validated all-or-nothing (any invalid item rejects the whole batch) and imported together;
- **batch actions** — row checkboxes, “select all current results”, and batch archive/unarchive (running work asks to stop-and-archive) in both the main list and the migration dialog,
- **permanently delete** — removes the session storage folder plus its workspace accounting, archive/pin entries, projection-cache row, bound schedules and subagent child logs,
- **session storage root shown in the page header** (read-only, selectable),
- a **`session_manager` Agent tool** so the assistant can run the same operations from a chat (list / archive / unarchive / export / import / import-batch / delete).

Visibility uses only DSH's native archive flag; the plugin keeps no private session state or `state.json`.

Everything runs locally. The plugin makes no external network calls, needs no administrator rights, and never uploads session data. It has no configuration and requires no API keys or other credentials.

> ⚠️ **Destructive operation**: "permanently delete" removes session log files immediately and cannot be undone. Archive is reversible; delete is not.

---

## Background

DSH persists every chat session as a compressed JSONL log under its configured session store (for the default desktop deployment: `%DSH_HOME%\sessions\<project>\<session-id>\`). The Web sidebar builds its session list from the Host session catalog, which in turn lists the persistence store. DSH offers a built-in native *archive* flag; the plugin uses only that native flag and keeps no private visibility state.

- **Archive / unarchive** calls the workspace registry API used by the sidebar archive control, so both surfaces always agree; archiving a running session asks before stopping its work.
- **Delete** recursively removes the session directory derived from DSH's snapshot location and cleans every derived reference to that session id (workspace accounting, archive/pin sets, projection-cache row, schedules, and subagent descendant logs).
- **Migrate/export** copies selected session directories into a user-chosen folder via the native Windows folder picker (each into `<target>\<encoded session folder>\`), leaving the originals in place; it refuses targets inside any session store root and never overwrites an existing exported folder.

## Feature matrix
| --- | --- |
| Top-bar entry | `conversation.header.leading` slot — available with or without an open session; icon + label, label collapses on narrow windows |
| Session management page | Full-page panel registered in the `main` slot, opened via `ctx.layout.selectPanel('session-manager')`; sections ordered Unarchived / Archived, each sorted newest-used first |
| Archive / unarchive | Per-row toggle that writes the same registry archive set as the sidebar's native archive action; running sessions ask for stop-and-archive confirmation |
| Permanent delete | Directory removal + derived-state cleanup, with a confirmation dialog and a required `confirm: true` on the tool/API path |
| Migrate / export | 「会话迁移」 opens the “会话记录” dialog: same sections and sort order, title + storage address only, a search box, select-all/clear, a checkbox per row, an “open session storage folder” button, and an Export action that opens the Windows folder picker and copies the selected session folders to the target |
| Strict import | 「导入会话」 accepts only one current v4 session log file or an exported single-session folder (exactly one matching v4 log); validates backend compression, zstd frames/checksums, v4 header shape, event JSON and contiguous seqs, rejects subagents/old generations/extra files/existing IDs, and wraps a bare file in its session-id folder; attaches to the workspace whose path equals the session cwd when present |
| Group import | Left-hand 「群体导入」 button in the import dialog opens a local folder browser; select multiple files/folders (mixed) by checkbox, drag across rows, or Shift-click, optionally select all; “Validate selected” checks every item, rejects the whole batch if any item fails, and imports the batch only after confirmation |
| Batch actions | Checkboxes on rows + “select all current results” + batch archive/unarchive; batch archive asks once before stopping running sessions; delete stays single-row |
| Search & grouping | Filter by title / workspace path / session storage path / session id across both sections; each session title shows a faded parenthesized last-used time |
| Status badges | Color-tinted boxes with a leading dot: Running (green, only while the agent is actually running), Loaded (grey, live in memory but idle), Archived, Pinned |
| Session storage paths | Root(s) are derived from DSH persistence locations and shown in the page header; per-session storage addresses appear in the migration dialog; the “open folder” action opens only those roots |
| Agent tool | `session_manager` with `list`, `archive`, `unarchive`, `export`, `import`, `import-batch`, `delete` actions |
| i18n | Chinese and English UI strings, follows the host locale; icons and plugin metadata included |
| Privacy | No external network calls; no telemetry; everything local |

## Requirements

- DSH Desktop **0.2.2-rc.5** (tested). Other versions may work, but the persistence services and storage layout assumptions should be re-verified.
- Windows (developed and tested on Windows). The plugin only uses Node.js built-in modules and Web APIs; opening the storage folder and the native export/import file and folder pickers use Windows Explorer and Windows PowerShell, so those actions are Windows-only. The group-import folder browser is part of the Web UI; other platforms are untested.
- No administrator rights required: sessions live under the user's own DSH home directory (or wherever DSH's persistence root is configured).

This is a standalone MIT-licensed DSH bundle. Installing it from a local clone uses a `link:` dependency; publishing it to npm is optional.

## Install

1. Clone this repository (or copy the release package) into a **stable folder**, for example:

   ```text
   git clone https://github.com/orz-ing/dsh-session-manager D:\dsh-plugins\session-manager
   ```

   DSH installs local bundles as a `link:` to this folder — the folder must stay in place after installation, otherwise the plugin disappears on the next DSH restart.

2. Install the bundle into your DSH profile. The recommended path is the Plugin Manager tool exposed to the DSH agent:

   ```text
   plugin_manager  action=install_bundle  target=<absolute path to this folder>
   ```

   (Bundle name: `dsh-session-manager`, row id: `session-manager`.)

3. Reload the Web UI if the button does not appear immediately.

4. Click **会话管理** / **Sessions** at the left side of the conversation top bar.

### Update

```text
plugin_manager  action=remove_bundle     target=dsh-session-manager
plugin_manager  action=install_bundle    target=<absolute path to this folder>
```

### Uninstall

```text
plugin_manager  action=remove_bundle  target=dsh-session-manager
```

Uninstalling the plugin does **not** delete any session or change archive flags; it only removes the UI and tool.

## Usage

- **Top bar**: the button opens the session management page. `Esc` closes the page or dismisses a dialog.
- **Sections**: sessions are listed top-to-bottom as **Unarchived**, then **Archived**; inside each section rows are ordered by last use, newest first. The time after a session title is a faded parenthesized “last used” stamp (relative for the last week, then a short date).
- **Rows**: each row shows the session title + last-used time, creation time, size and color-tinted status badges (archived, pinned, running, loaded). A green **Running** badge appears only while the session's agent is actually running; a neutral **Loaded** badge means the session is live in memory but idle. Available actions depend on the session state:
  - *Archive* / *Unarchive* — writes the same archive state as the sidebar archive control; archiving a running session asks whether to stop its work first.
  - *Delete* — opens a confirmation dialog; the destructive button stays disabled until you tick the "I understand this cannot be undone" checkbox.
- **Refresh**: the page re-reads the session store. After a delete the plugin also calls the client session service (`ctx.sessions.refresh()`), so the sidebar list updates without a page reload. Archive state is additionally read live from the shell's workspace snapshot, so a sidebar archive/unarchive is reflected in the page immediately.
- **Migrate (会话迁移)**: the top-bar button opens a dialog titled “会话记录” with the same sections and newest-first order as the page, plus its own search box (matches title, storage address, workspace and session id), “select all current results” and “clear selection”. Each row shows only the session title and its storage address plus a checkbox; there are no archive/delete buttons or session ids. The header has an “open session storage folder” button for the storage root(s). After selecting rows, **Export (确定导出)** opens the native Windows folder picker; choosing a target copies each selected session folder into `<target>\<session folder>\`. Originals stay in place; an existing destination folder is refused rather than overwritten.
- **Selection & batch**: the page toolbar has “select all current results”, “clear selection”, and batch archive/unarchive for the checked rows. Batch archive first archives idle sessions; for running ones it asks once to stop-and-archive (the same native behavior as single-row archiving). Batch delete is intentionally not provided.
- **Import (导入会话)**: the top-bar button opens a dialog. Pick a **session file** or an **exported session folder**; the plugin validates it and shows a preview (source, kind, session id, original workspace, destination, workspace match) before anything is copied. Strict rules:
  - only current-format **v4** logs: `session.v4.jsonl` or `session.v4.jsonl.zstd`; the extension must match the current backend's compression mode (detected from existing sessions; default zstd);
  - a bare file must be exactly that canonical name; it is wrapped in `<session-store>/<projectKey(cwd)>/<encoded session id>/` automatically;
  - an exported folder must contain **exactly one** such log file and nothing else, and its folder name must equal the encoded session id;
  - the whole log is checked: zstd frame structure/checksums, header fields (exact v4 shape, top-level non-subagent, no parentSession, delegationDepth 0), valid newline-terminated UTF-8, every event line valid JSON with type/time/data and contiguous `seq` from 0;
  - the session id must not already exist (on disk, in DSH persistence, or live), and the target folder must not exist; no overwrite;
  - the original cwd is preserved; if a workspace on this machine resolves to that cwd the session is attached to it (`attachSession`), otherwise the import still succeeds as **ungrouped** and the preview warns; source symlinks, old generations, merged multi-file export folders, and extra files are rejected.
  - Cross-machine note: because DSH session headers are immutable, import cannot change cwd; grouping works only when the same workspace path exists locally.
- **Group import (群体导入)**: the left-most button in the import dialog opens a folder browser. Enter a path (path box + Enter/Go), go Up, Refresh, or double-click folders; entries are sorted folders-first. Select items by checkbox, by dragging across rows (contiguous range), or by Shift-clicking to add a range; “Select all in folder” and “Clear selection” are provided. “Validate selected” sends every selected path (files and/or folders) to strict validation; **if any item fails, the whole batch is rejected and nothing is imported**. Passing items show a preview list (source, session id, workspace match) and are imported all-or-nothing with rollback if copying fails; workspace attachment happens after all copies. The two single-item buttons (session file / exported folder) remain as fallback.
- **Storage paths**: the page header shows the session storage root(s) derived from DSH's persistence locations; the per-session storage address is shown in the migration dialog.

### Agent tool

The plugin registers one model-facing tool:

| Action | Arguments | Effect |
| --- | --- | --- |
| `list` | — | Lists sessions with id, title, workspace, size, last-used/created timestamps, running/loaded/archived/pinned flags and the session storage root(s) |
| `archive` | `sessionId`, optional `stopActivity` | Adds the session to the same registry archive set as the sidebar archive action; refuses running work unless `stopActivity: true` |
| `unarchive` | `sessionId` | Removes the session from the archive set (normal sidebar view) |
| `export` | `sessionIds`, `targetDir` | Copies the selected session folders into an absolute target folder outside the session store; originals untouched |
| `import` | `importPath` | Strictly validates one v4 session log file or exported single-session folder and copies it into the session store (wrapping a bare file), then attaches to a matching workspace if its cwd exists |
| `import-batch` | `importPaths` | Validates all selected items and imports them all-or-nothing; any invalid item rejects the whole batch, copy failure rolls back |
| `delete` | `sessionId`, `confirm: true` | Permanently deletes the session record; refused without `confirm: true` |

The tool description instructs the assistant to only archive/delete/import a session the user explicitly named, and only after explicit confirmation for deletion; export is only for sessions the user asked to export; batch import is only for items the user explicitly selected.

## Safety model

- **Archive consistency**: archive/unarchive go through `workspaceRegistry.archiveSession` / `unarchiveSession` — the exact archive set the sidebar reads — so the sidebar hides or restores the row accordingly. A running session is never silently stopped: the page asks, and the tool requires `stopActivity: true` after an explicit activity refusal (HTTP 409).
- **No live sessions for delete**: delete first checks `ctx.sessions.get(id)`, the agent registry and the `workspace/session-activity` waterfall; any running turn, subagent or job refuses the operation (HTTP 409).
- **Write ownership before delete**: each target is opened with `sessionPersistence.open(id, 'write')` before removal and released afterwards. On Windows the session write lock is a named kernel semaphore (not a file handle), so `fs.rm` would *not* fail for a running session — the explicit ownership claim closes that race.
- **Path validation**: storage directories come from DSH's persistence snapshot `location.path` (validated to be an absolute file under a store root whose directory name matches the encoded session id, non-symlink directory); when no location is present the default `<DSH_HOME>/sessions` JSONL layout is used with the same basename/symlink checks.
- **Import is strict and pre-validated**: it never copies an unvalidated file; it checks the current v4 format, backend compression match, zstd frames/checksums, header shape, event JSON/seq continuity, single-file folder shape, symlinks, existing IDs and target collisions before writing. A bad file is rejected while the session store is untouched. Group import validates every selected item first and rejects the entire batch if any fails; imported copies are staged in temporary directories and rollback on copy failure. Import is limited to top-level sessions (no subagents/children), current v4 logs only, and does not change the session's cwd.
- **Export is copy-only**: migration/export never moves or deletes originals; it refuses a target inside any session store root, refuses existing destination folders, and rejects symlinks encountered in a session directory. The folder picker runs Windows PowerShell's STA `FolderBrowserDialog`; the “open folder” action opens only the derived storage root(s) with Explorer.
- **Two-step confirmation**: the HTTP route and Agent tool require `confirm: true`; the UI additionally requires a checkbox.
- **Subagent protection**: internal subagent sessions (`origin: subagent`) are not listed and cannot be deleted directly; deleting a parent session cascades only to its own subagent logs.
- **No elevation**: every operation stays within the current user's privileges; failures return clear errors and never trigger UAC.

## Data

| Data | Location |
| --- | --- |
| Session logs | DSH persistence root (from each snapshot's `location.path`; default `%DSH_HOME%\sessions\<projectKey(cwd)>\<encodedSessionId>\session[.vN].jsonl[.zstd]`) |
| Workspace registry (archive/pin/accounting) | `%DSH_HOME%\storages\workspace.json` — via the public workspace Registry API |
| Projection cache | `%DSH_HOME%\storages\session_projcache` — best-effort cleanup on delete |
| Schedules | `%DSH_HOME%\storages\schedule.json` — best-effort cleanup on delete |
| HTTP API | `/session-manager/api/{list,archive,unarchive,export,import,import-batch,import/inspect,import/inspect-batch,browse,pick-file,open-folder,pick-folder,delete}` — same-origin routes behind the DSH connection trust fence |

The plugin keeps **no private state file**. **Not** touched: attachments (content-addressed, possibly shared), user-created session backups (`*.bak-*`, `session-backups-*`), workspace directories, or any other session.

## Portability and limitations

- **Storage root follows DSH**: session directories are resolved from `sessionPersistence` snapshots' `location.path`; `<DSH_HOME>/sessions` is only a fallback when no absolute location exists. A deployment that configures a different JSONL root works without code changes as long as the backend keeps its per-session directory layout.
- **Version coupling**: directory operations still assume DSH's per-session directory layout (`<root>/<project>/<encoded session id>/<log file>`) and the workspace registry API. Import is additionally limited to the current v4 log format and the backend's compression mode, so a future DSH format version will be rejected (not corrupted) until the plugin's validator is updated. A future DSH version that changes the layout or services may require changes; listings fall back to `dirExists=false` / safe errors rather than touching arbitrary paths.
- **Windows-only UI actions**: opening the storage folder and the native export/import file/folder pickers use `explorer.exe` and Windows PowerShell; other platforms are untested.
- **Visibility is archive-only**: there is no separate hidden-session state; use archive (and the sidebar's archived view) instead.

## Repository layout

```text
.
├── package.json         # DSH bundle manifest (host + client entries)
├── cordis.patch.yml     # inserts the session-manager row
├── index.js             # Host half: routes, listing, archive/unarchive, export/import (single/batch), delete, folder/file pickers, directory browse, agent tool
├── client.js            # Client half: top-bar button + management page (selection/batch) + migration/import/group-import dialogs (React, no build step)
├── locale/{en,zh}.json
├── icon.svg
├── docs/                # design & security notes (kept current with the code where practical)
└── README.md / README.zh.md
```

## Documentation

- [Design notes](docs/DESIGN.md) — architecture, storage layout, import validation, and UI flow.
- [Security notes](docs/SECURITY.md) — data handling, external processes, destructive-operation guards, and threat model.

When reporting an issue, use synthetic examples; never include real session logs, personal paths, or API keys.

## Development

There are no dependencies or build step. Edit `index.js` (Host) or `client.js` (Client), run `node --check` on both files, then remove and reinstall the bundle and refresh the Web UI.

## License

MIT — see `LICENSE`.
