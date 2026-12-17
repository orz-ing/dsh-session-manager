# Security notes

## Data handling

This plugin is **local-only**:

- It makes no external network requests. The Client half talks exclusively to the plugin's own Host routes on the same origin (`/session-manager/api/*`), which are guarded by DSH's connection trust fence (`ctx.connection.requestRejection`).
- It does not send telemetry, analytics, crash reports, session content, file paths or identifiers anywhere.
- It reads session data through DSH's own `sessionPersistence` / `sessionQuery` services and archive/pin state through `workspaceRegistry`. It keeps **no private persistent state file**.
- It writes only to DSH session storage (import/delete), the public workspace registry API (archive/unarchive and workspace attachment for imports), and a user-chosen export target folder (copy). It does not edit internal workspace state files directly.
- It has no configuration or credentials: it does not read, store, log, or transmit API keys or other secrets. No API keys are needed to use the plugin.

## External processes

The plugin starts exactly these OS processes, all Windows-only and with fixed, non-shell command args:

- `explorer.exe <session storage root>` — opens the storage root(s) derived from DSH persistence locations; the request cannot pass a path.
- `powershell.exe -NoProfile -STA -EncodedCommand <fixed script>` — shows a `FolderBrowserDialog` (export target / import source folder) or an `OpenFileDialog` (import session file); the scripts are fixed plugin constants (no request data interpolated). The chosen path is returned to the authenticated same-origin client, which then calls the relevant route.
- No other shell/commands; no admin elevation.

## Destructive operations

`delete` permanently removes session log directories. It cannot be undone.

Guards:

1. The session must be idle: no live in-process `Session`, no Agent, and the `workspace/session-activity` waterfall must report no activity (running turn, subagent, job, schedule delivery).
2. The plugin claims single-writer ownership with `sessionPersistence.open(id, 'write')` before removal and releases it afterwards.
3. The target directory comes from DSH's persistence snapshot `location.path` (or the `<DSH_HOME>/sessions` JSONL fallback when no absolute location exists), is validated to be a non-symlink directory whose basename equals the encoded session id; the fallback path must be inside `<DSH_HOME>/sessions`.
4. The HTTP route and the agent tool require an explicit `confirm: true`; the Web UI additionally requires a checkbox in a confirmation dialog.
5. Internal subagent sessions cannot be targeted directly; only a parent session's own descendant logs are cascaded.

## Export / migration

- Export is copy-only: originals are never moved or deleted.
- The target must be an existing absolute directory outside every known session storage root (derived from DSH persistence locations); existing destination folders are refused; symlinks inside a session directory are refused.
- `/export` accepts a target directory from the authenticated same-origin client. The normal UI flow obtains it from the native folder picker; the route is behind the same DSH connection trust fence as delete.

## Import

- Import accepts only one current-format (v4) session log file or an exported single-session folder containing exactly one matching log; it rejects symlinks, extra files/folders, subagent/child sessions, old format generations, duplicate session ids, and files whose compression extension disagrees with the backend. It validates zstd frames/checksums, the exact v4 header shape, UTF-8/newline/event JSON/seq continuity before copying.
- The source path is validated to be absolute and the target directory is derived from the validated header (`projectKey(cwd)` + encoded id) under the single detected store root; nothing outside the store root is written. A bare file is placed into a newly created session-id folder via a temporary directory + rename.
- Import routes (`/import/inspect`, `/import`, `/import/inspect-batch`, `/import-batch`) are behind the same DSH connection trust fence. They do not change the session's cwd; cross-machine path differences can leave the imported session ungrouped. Importing a file whose id already exists (on disk, in persistence, or live) is refused.
- Group import validates every selected path before any write; any invalid item rejects the entire batch. Copying uses per-target temporary directories and rolls back already-renamed targets if a later copy/rename fails. Duplicate session ids/targets within the batch are rejected.
- The group-import folder browser calls the read-only `/browse` route (same DSH connection trust fence). It lists directory entries (names, absolute paths, kinds, sizes), skips symlinks, caps entries at 2000 per response, and never reads file contents, writes, or deletes. It can browse local directories on the user's machine; this is local-only, no network access, and the selected paths are still strictly validated before any import copy.

## Archive

`archive` / `unarchive` call `workspaceRegistry.archiveSession` / `unarchiveSession` (the sidebar's native archive state). Archiving a session with running work refuses unless `stopActivity: true`; the UI asks for confirmation before sending that flag.

## Privileges

No administrator rights are required or requested. The plugin never elevates or triggers UAC. Folder opening/picking spawns the user's own Explorer/PowerShell under the current user's privileges.

## Threat model / non-goals

- The plugin assumes the DSH Host process and the user's DSH Home / persistence root are trusted. It is not a sandbox and does not protect against a malicious local user with write access to those directories.
- Storage directories are taken from DSH's persistence snapshots; a snapshot location is trusted after validation of the directory basename (encoded session id) and non-symlink status. A deployment with a non-JSONL backend that exposes no usable `location.path` may get listing-only behavior and safe errors for directory operations.
- Export destinations are user-chosen; the plugin does not encrypt exported files.

## Reporting a vulnerability

Please open an issue at <https://github.com/orz-ing/dsh-session-manager/issues> with a minimal reproduction and the DSH version. Do not include real session content, personal paths, or API keys in the report; synthetic examples are preferred.

## Supported versions

Tested with DSH Desktop `0.2.2-rc.5` on Windows. No guarantee is made for other versions.
