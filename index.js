/**
 * Host half of the Session Manager bundle.
 *
 * Provides one set of operations over the durable session store and exposes it
 * to both callers:
 *  - the Web UI calls the webServer routes below (the Client half is `client.js`);
 *  - the agent calls the `session_manager` tool.
 *
 * Operations:
 *  - list    : every persisted/live session with metadata and its storage location;
 *  - archive : add a session to the workspace registry's native archive set;
 *  - unarchive: remove a session from that archive set;
 *  - export  : copy selected session folders into a chosen target folder (copy-only);
 *  - import  : strictly validate one current-format session log / exported session
 *              folder and copy it back into the DSH session store;
 *  - delete  : recursively remove the session's storage directory (irreversible),
 *              then drop its archived/pinned ids from the workspace registry;
 *  - open    : open the session storage folder(s) in the OS file manager.
 *
 * Storage directories are taken from DSH's own persistence snapshots (`location.path`)
 * so a deployment-configured session root is followed automatically; the JSONL layout
 * (`<root>/<projectKey(cwd)>/<encodeSegment(id)>/session[.vN].jsonl[.zstd]`) is only
 * used as a fallback when a snapshot carries no absolute location. Names are encoded
 * the same way the backend encodes them, so a session id can never address a path
 * outside its store.
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFile, lstat, mkdir, readFile, readdir, realpath, rename, rm, rmdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import zlib from 'node:zlib';

/** Cordis function-plugin name. */
export const name = 'session-manager';

/** Every service this plugin cannot work without. */
export const inject = ['webServer', 'connection', 'sessionQuery', 'sessionPersistence'];

/** Route prefix shared by the Client half. Client fetches are page-relative, matching the shipped plugin pattern. */
const API_PREFIX = '/session-manager/api';
/** Request bodies are tiny JSON objects; anything larger is hostile. */
const MAX_BODY_BYTES = 64 * 1024;
/** Upper bound for one migration/export request. */
const MAX_EXPORT_SESSIONS = 200;
/** Windows folder picker script (Windows PowerShell 5.1, STA). Prints the chosen path or nothing on cancel. */
const folderPickerScript = (description) => [
  "$ErrorActionPreference = 'Stop'",
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  'Add-Type -AssemblyName System.Windows.Forms',
  'Add-Type -AssemblyName System.Drawing',
  '$owner = New-Object System.Windows.Forms.Form',
  '$owner.TopMost = $true',
  '$owner.ShowInTaskbar = $false',
  '$owner.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen',
  '$owner.Size = New-Object System.Drawing.Size(1, 1)',
  '$owner.Opacity = 0',
  '$owner.Show()',
  'try {',
  '  $dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
  `  $dialog.Description = '${description}'`,
  '  $dialog.ShowNewFolderButton = $true',
  '  if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($dialog.SelectedPath) }',
  '} finally { $owner.Close() }',
].join('\n');
const EXPORT_FOLDER_DESCRIPTION = '选择会话导出目标文件夹';
const IMPORT_FOLDER_DESCRIPTION = '选择要导入的会话文件夹';
/** Windows file picker script (Windows PowerShell 5.1, STA) for a single session log file. */
const FILE_PICKER_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
  'Add-Type -AssemblyName System.Windows.Forms',
  'Add-Type -AssemblyName System.Drawing',
  '$owner = New-Object System.Windows.Forms.Form',
  '$owner.TopMost = $true',
  '$owner.ShowInTaskbar = $false',
  '$owner.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen',
  '$owner.Size = New-Object System.Drawing.Size(1, 1)',
  '$owner.Opacity = 0',
  '$owner.Show()',
  'try {',
  '  $dialog = New-Object System.Windows.Forms.OpenFileDialog',
  "  $dialog.Title = '选择会话文件'",
  "  $dialog.Filter = 'DSH 会话日志 (session.v4.jsonl; session.v4.jsonl.zstd)|session.v4.jsonl;session.v4.jsonl.zstd|所有文件 (*.*)|*.*'",
  '  $dialog.CheckFileExists = $true',
  '  $dialog.Multiselect = $false',
  '  if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($dialog.FileName) }',
  '} finally { $owner.Close() }',
].join('\n');
/** The only importable log filename generation: current DSH v4. */
const IMPORT_LOG = /^session\.v4\.jsonl(?:\.zstd)?$/;
/** Import size ceiling per log file (compressed/raw). */
const MAX_IMPORT_BYTES = 256 * 1024 * 1024;
/** Maximum number of items accepted by one group-import request. */
const MAX_IMPORT_ITEMS = 200;
/** Session ids must be a single safe path segment starting with `session-`. */
const SESSION_ID_PATTERN = /^session-[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
/** Session ids are opaque strings; bounded validation only. */
const MAX_ID_LENGTH = 512;

/** A user-facing failure with an HTTP status and a stable code. */
class ManagerError extends Error {
  /**
   * @param code - stable machine-readable code.
   * @param message - human-readable, safe to show in the UI.
   * @param status - HTTP status for the route carrier.
   */
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'SessionManagerError';
    this.code = code;
    this.status = status;
  }
}

/** Root of the durable Session store for this Host (the persistence backend's `root`). */
function sessionsRootPath() {
  return join(dshHomePath(), 'sessions');
}

/** DSH home directory; the launcher exports it, the profile convention is the fallback. */
function dshHomePath() {
  const fromEnv = process.env.DSH_HOME;
  if (typeof fromEnv === 'string' && fromEnv.length > 0) return fromEnv;
  return join(homedir(), '.dsh');
}

/**
 * Encode an arbitrary string as one safe path segment, injectively over all JS strings.
 * Copied from the JSONL persistence backend so ids map to the same directories.
 * @param raw - the string to encode.
 * @returns the escaped single path segment.
 */
function encodeSegment(raw) {
  if (raw.length === 0) throw new Error('cannot encode an empty path segment');
  if (raw === '.') return '~002E';
  if (raw === '..') return '~002E~002E';
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    const ch = String.fromCharCode(code);
    if (ch !== '~' && /^[A-Za-z0-9._-]$/.test(ch)) out += ch;
    else out += '~' + code.toString(16).toUpperCase().padStart(4, '0');
  }
  return out;
}

/**
 * Build the readable project directory key for a cwd, exactly like the backend's
 * `projectKey`: separators collapse to one dash, other unsafe units escape.
 * @param cwd - the session's project directory.
 * @returns the project directory name.
 */
function projectKey(cwd) {
  if (cwd.length === 0) throw new Error('cannot encode an empty project path');
  let readable = '';
  let separatorRun = false;
  for (let i = 0; i < cwd.length; i++) {
    const code = cwd.charCodeAt(i);
    const ch = String.fromCharCode(code);
    if (ch === '/' || ch === '\\' || ch === ':') {
      if (!separatorRun) readable += '-';
      separatorRun = true;
    } else if (ch !== '~' && /^[A-Za-z0-9._-]$/.test(ch)) {
      readable += ch;
      separatorRun = false;
    } else {
      readable += '~' + code.toString(16).toUpperCase().padStart(4, '0');
      separatorRun = false;
    }
  }
  return `--${(readable.replace(/^-+/, '') || 'root').slice(0, 251)}--`;
}

/**
 * The storage directory owned by one session.
 * @param root - the Session store root.
 * @param cwd - the session header's cwd, or undefined.
 * @param id - the session id.
 * @returns the absolute session directory.
 */
function sessionDirOf(root, cwd, id) {
  const project = cwd === undefined ? join(root, '_no-cwd') : join(root, projectKey(cwd));
  return join(project, encodeSegment(id));
}

/**
 * Whether a resolved candidate really lives under a resolved root (defense in depth
 * for every destructive operation; the id encoder already forbids traversal).
 * @param root - resolved root directory.
 * @param candidate - resolved candidate path.
 * @returns true when candidate is strictly below root.
 */
function isPathInside(root, candidate) {
  const rootResolved = resolve(root);
  const candidateResolved = resolve(candidate);
  const rel = relative(rootResolved, candidateResolved);
  if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return false;
  return true;
}

/** @returns whether a path exists (any type), without throwing. */
async function pathExists(path) {
  try {
    await lstat(path);
    return true;
  } catch {
    return false;
  }
}

/** @returns the path's lstat info, or undefined. */
async function lstatSafe(path) {
  try {
    return await lstat(path);
  } catch {
    return undefined;
  }
}

/** @returns a validated non-symlink directory lstat, or undefined. */
async function realDirectory(path) {
  const info = await lstatSafe(path);
  if (info === undefined || info.isSymbolicLink() || !info.isDirectory()) return undefined;
  return info;
}

/**
 * Copy one session directory into an export destination, refusing symlinks and
 * destination collisions.
 * @param sourceDir - validated session storage directory.
 * @param destDir - target directory to create.
 */
async function copySessionTree(sourceDir, destDir) {
  await mkdir(destDir, { recursive: true });
  const entries = await readdir(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    const source = join(sourceDir, entry.name);
    const info = await lstat(source);
    if (info.isSymbolicLink()) throw new Error(`refusing to follow a symlink inside a session directory: ${source}`);
    const targetName = entry.name;
    if (
      typeof targetName !== 'string'
      || targetName.length === 0
      || targetName !== basename(targetName)
      || targetName === '.'
      || targetName === '..'
    ) {
      throw new Error(`unsafe export file name: ${String(targetName)}`);
    }
    const target = join(destDir, targetName);
    if (!isPathInside(destDir, target)) throw new Error(`unsafe export destination: ${target}`);
    if (info.isDirectory()) {
      await copySessionTree(source, target);
    } else if (info.isFile()) {
      if (await pathExists(target)) throw new Error(`export destination already exists: ${target}`);
      await copyFile(source, target);
    }
  }
}

/** @returns whether a value is a plain JSON object. */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Locate complete Zstandard frames without decompressing their blocks. Mirrors the
 * JSONL backend's frame layout; an incomplete final frame is reported as torn.
 * @param buffer - complete file bytes.
 * @returns complete frame ranges and an optional torn-frame start offset.
 */
function scanZstdFrames(buffer) {
  const frames = [];
  let offset = 0;
  while (offset < buffer.length) {
    const start = offset;
    if (buffer.length - offset < 4) return { frames, tornStart: start };
    if (buffer.readUInt32LE(offset) !== 0xFD2FB528) throw new Error(`第 ${offset} 字节处的 Zstandard 帧魔数无效`);
    offset += 4;
    if (offset >= buffer.length) return { frames, tornStart: start };
    const descriptor = buffer.readUInt8(offset++);
    if ((descriptor & 24) !== 0) throw new Error('Zstandard 帧头使用了保留位');
    const contentSizeFlag = descriptor >>> 6;
    const singleSegment = (descriptor & 32) !== 0;
    const checksum = (descriptor & 4) !== 0;
    const dictionaryFlag = descriptor & 3;
    const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag;
    const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag;
    const remainingHeaderBytes = (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes;
    if (buffer.length - offset < remainingHeaderBytes) return { frames, tornStart: start };
    offset += remainingHeaderBytes;
    for (;;) {
      if (buffer.length - offset < 3) return { frames, tornStart: start };
      const blockHeader = buffer.readUIntLE(offset, 3);
      offset += 3;
      const lastBlock = (blockHeader & 1) !== 0;
      const blockType = (blockHeader >>> 1) & 3;
      const blockSize = blockHeader >>> 3;
      if (blockType === 3) throw new Error(`第 ${offset - 3} 字节处使用了保留的 Zstandard 块类型`);
      const payloadBytes = blockType === 1 ? 1 : blockSize;
      if (buffer.length - offset < payloadBytes) return { frames, tornStart: start };
      offset += payloadBytes;
      if (lastBlock) break;
    }
    if (checksum) {
      if (buffer.length - offset < 4) return { frames, tornStart: start };
      offset += 4;
    }
    frames.push({ start, end: offset });
  }
  return { frames };
}

/**
 * Strictly validate the released V4 session header shape used by current DSH JSONL
 * logs. Only ordinary root sessions are importable (no subagents/children).
 * @param header - parsed first JSON line.
 * @returns the validated header.
 */
function validateImportHeader(header) {
  if (!isPlainObject(header)) throw new ManagerError('import-unsupported', '会话文件格式无效', 400);
  const required = ['type', 'version', 'id', 'createdAt', 'isSeeded', 'delegationDepth'];
  const allowed = new Set([...required, 'cwd', 'parentSession', 'origin', 'agentPreset']);
  for (const key of required) {
    if (!Object.hasOwn(header, key)) throw new ManagerError('import-unsupported', '会话文件格式无效', 400);
  }
  for (const key of Object.keys(header)) {
    if (!allowed.has(key)) throw new ManagerError('import-unsupported', '会话文件格式不兼容', 400);
  }
  if (header.type !== 'session') throw new ManagerError('import-unsupported', '文件不是 DSH 会话日志', 400);
  if (header.version !== 4) throw new ManagerError('import-unsupported', '仅支持当前 v4 会话格式', 400);
  if (typeof header.id !== 'string' || !SESSION_ID_PATTERN.test(header.id)) throw new ManagerError('import-unsupported', '会话文件格式无效', 400);
  if (!Number.isSafeInteger(header.createdAt) || header.createdAt < 0) throw new ManagerError('import-unsupported', '会话文件格式无效', 400);
  if (typeof header.isSeeded !== 'boolean') throw new ManagerError('import-unsupported', '会话文件格式无效', 400);
  if (!Number.isSafeInteger(header.delegationDepth) || header.delegationDepth < 0) throw new ManagerError('import-unsupported', '会话文件格式无效', 400);
  if (header.origin !== undefined) throw new ManagerError('import-unsupported', '不能导入子代理会话', 400);
  if (header.parentSession !== undefined || header.delegationDepth !== 0) throw new ManagerError('import-unsupported', '仅支持顶层会话', 400);
  if (header.cwd !== undefined && (typeof header.cwd !== 'string' || header.cwd.length === 0 || !isAbsolute(header.cwd))) {
    throw new ManagerError('import-unsupported', '会话头中的路径无效', 400);
  }
  if (header.agentPreset !== undefined && typeof header.agentPreset !== 'string') throw new ManagerError('import-unsupported', '会话文件格式无效', 400);
  return header;
}

/**
 * Read and strictly validate one current-generation session log. Checks the complete
 * compressed frame structure/checksums, the V4 header shape, newline termination, and
 * that every following line is a JSON event with contiguous seqs starting at 0.
 * @param filePath - candidate log file.
 * @param fileName - its canonical filename.
 * @returns header and event count.
 */
async function readImportLog(filePath, fileName) {
  if (!IMPORT_LOG.test(fileName)) throw new ManagerError('import-unsupported', '仅支持当前 v4 会话文件', 400);
  let buffer;
  try {
    buffer = await readFile(filePath);
  } catch {
    throw new ManagerError('import-source-missing', '无法读取会话文件', 404);
  }
  if (buffer.length === 0) throw new ManagerError('import-unsupported', '会话文件为空', 400);
  if (buffer.length > MAX_IMPORT_BYTES) throw new ManagerError('import-too-large', '会话文件过大', 400);
  let plaintext;
  if (fileName.endsWith('.zstd')) {
    let scan;
    try {
      scan = scanZstdFrames(buffer);
    } catch {
      throw new ManagerError('import-unsupported', '会话文件压缩数据损坏', 400);
    }
    if (scan.tornStart !== undefined) throw new ManagerError('import-unsupported', '会话文件最后一帧不完整', 400);
    if (scan.frames.length === 0) throw new ManagerError('import-unsupported', '会话文件压缩数据无效', 400);
    const parts = [];
    let total = 0;
    for (const frame of scan.frames) {
      let part;
      try {
        part = zlib.zstdDecompressSync(buffer.subarray(frame.start, frame.end));
      } catch {
        throw new ManagerError('import-unsupported', '会话文件压缩数据损坏', 400);
      }
      total += part.length;
      if (total > 512 * 1024 * 1024) throw new ManagerError('import-too-large', '会话文件解压后过大', 400);
      parts.push(part);
    }
    plaintext = Buffer.concat(parts);
  } else {
    plaintext = buffer;
  }
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(plaintext);
  } catch {
    throw new ManagerError('import-unsupported', '会话文件不是有效文本', 400);
  }
  if (!text.endsWith('\n')) throw new ManagerError('import-unsupported', '会话文件不完整', 400);
  const lines = text.slice(0, -1).split('\n');
  if (lines.length === 0 || lines[0].length === 0) throw new ManagerError('import-unsupported', '会话文件不完整', 400);
  let header;
  try {
    header = JSON.parse(lines[0]);
  } catch {
    throw new ManagerError('import-unsupported', '会话文件头无效', 400);
  }
  validateImportHeader(header);
  for (let index = 1; index < lines.length; index++) {
    const line = lines[index];
    if (line.length === 0) throw new ManagerError('import-unsupported', '会话文件中存在空行', 400);
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      throw new ManagerError('import-unsupported', '会话事件格式无效', 400);
    }
    if (!isPlainObject(event)) throw new ManagerError('import-unsupported', '会话事件格式无效', 400);
    if (typeof event.type !== 'string' || event.type.length === 0) throw new ManagerError('import-unsupported', '会话事件格式无效', 400);
    if (!Number.isSafeInteger(event.seq) || event.seq !== index - 1) throw new ManagerError('import-unsupported', '会话事件序号不连续', 400);
    if (typeof event.time !== 'number' || !Number.isFinite(event.time) || !isPlainObject(event.data)) {
      throw new ManagerError('import-unsupported', '会话事件格式无效', 400);
    }
  }
  return { header, eventCount: lines.length - 1 };
}

/** Default display title fallback from a session header (the Client localizes untitled sessions itself). */
function titleFallback(header) {
  if (typeof header?.cwd === 'string' && header.cwd.length > 0) {
    const base = basename(header.cwd);
    return base.length > 0 ? base : undefined;
  }
  return undefined;
}

/** Error message formatter for arbitrary thrown values. */
function messageOf(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

/** @returns a compact public row for one visible session. */
function sessionRow(header, base, extra) {
  const created = typeof header.createdAt === 'number' ? header.createdAt : 0;
  const lastUsedAt = typeof extra.lastUsedAt === 'number' && extra.lastUsedAt > 0
    ? extra.lastUsedAt
    : (typeof extra.updatedAt === 'number' && extra.updatedAt > 0 ? extra.updatedAt : created);
  return {
    sessionId: String(header.id),
    title: extra.title ?? null,
    cwd: typeof header.cwd === 'string' ? header.cwd : null,
    createdAt: created,
    updatedAt: lastUsedAt,
    lastUsedAt,
    sizeBytes: typeof extra.sizeBytes === 'number' ? extra.sizeBytes : 0,
    live: extra.live === true,
    running: extra.running === true,
    persisted: extra.persisted === true,
    archived: extra.archived === true,
    pinned: extra.pinned === true,
    origin: header.origin === 'subagent' ? 'subagent' : null,
    formatStatus: base.formatStatus,
    dir: extra.dir ?? null,
    dirExists: extra.dirExists === true,
    canDelete: extra.live !== true && (extra.persisted === true || extra.dirExists === true),
  };
}

/**
 * Register the routes, the agent tool, and the shared operations.
 * @param ctx - owning Host plugin context.
 */
export function apply(ctx) {
  const fallbackRoot = sessionsRootPath();
  /** Optional services looked up lazily: they publish after this plugin may have been applied. */
  const service = (key) => {
    const value = ctx.get(key);
    return value === undefined ? undefined : value;
  };
  /** @returns the live Session when one currently owns this id in this process. */
  const liveSessionOf = (id) => {
    const sessions = service('sessions');
    if (sessions !== undefined && sessions.get(id) !== undefined) return sessions.get(id);
    const agents = service('agents');
    if (agents !== undefined && agents.get(id) !== undefined) return agents.get(id).session;
    return undefined;
  };
  /** @returns the workspace registry when the composition mounts one. */
  const registryOf = () => service('workspaceRegistry');
  /** @returns archived and pinned id sets, empty without a registry. */
  const registrySets = () => {
    const registry = registryOf();
    const archived = new Set();
    const pinned = new Set();
    try {
      for (const id of registry?.archivedSessionIds ?? []) archived.add(String(id));
      for (const id of registry?.pinnedSessionIds ?? []) pinned.add(String(id));
    } catch {
      /* registry state is best-effort decoration for this listing */
    }
    return { archived, pinned, registry };
  };
  /** @returns titles for many sessions, tolerating individual read failures. */
  const readTitles = async (ids) => {
    const titles = new Map();
    if (ids.length === 0) return titles;
    let results = [];
    try {
      results = await ctx.sessionQuery.readTitleSnapshots(ids);
    } catch (error) {
      ctx.logger?.warn?.(`session-manager: reading session titles failed: ${messageOf(error)}`);
      return titles;
    }
    for (const result of results) {
      if (result?.status !== 'fulfilled') continue;
      const snapshot = result.value?.title;
      if (snapshot !== undefined && typeof snapshot.title === 'string') {
        titles.set(String(result.sessionId), {
          title: snapshot.title,
          updatedAt: typeof snapshot.updatedAt === 'number' ? snapshot.updatedAt : undefined,
        });
      }
    }
    return titles;
  };
  /**
   * Refuse any session that is live in this process or reports running work through the
   * same activity waterfall archive uses. The JSONL backend's write lock is a kernel
   * semaphore and appends do not keep the log open, so deleting a running session
   * would not fail at the filesystem level; this gate is the safety boundary.
   * @param id - session id.
   * @param verb - operation name for the failure message.
   */
  const assertInactive = async (id, verb) => {
    const live = liveSessionOf(id);
    if (live !== undefined) throw new ManagerError('session-live', `cannot ${verb} a session that is open or running in this process: ${id}`, 409);
    if (typeof ctx.waterfall === 'function') {
      let activity;
      try {
        activity = await ctx.waterfall('workspace/session-activity', { sessionId: id }, () => Promise.resolve([]));
      } catch (error) {
        throw new ManagerError('activity-check-failed', `cannot verify that session ${id} is idle: ${messageOf(error)}`, 500);
      }
      if (Array.isArray(activity) && activity.length > 0) {
        const kinds = activity.map((entry) => (entry !== null && typeof entry === 'object' && typeof entry.kind === 'string' ? entry.kind : 'activity')).join(', ');
        throw new ManagerError('session-active', `cannot ${verb} a session with running work (${kinds}): ${id}`, 409);
      }
    }
  };
  /**
   * Best-effort cleanup of the derived stores keyed by a deleted session id. Failures are
   * logged and never block the durable deletion the user asked for.
   * @param id - deleted session id.
   */
  const cleanupDerivedState = async (id) => {
    const domain = service('storageDomain')?.get?.('session_projcache');
    if (domain !== undefined) {
      try {
        await domain.table('sessions').delete(id);
      } catch (error) {
        ctx.logger?.warn?.(`session-manager: projection-cache row cleanup failed for ${id}: ${messageOf(error)}`);
      }
    }
    const registry = registryOf();
    if (registry !== undefined) {
      try {
        await registry.unarchiveSession(id);
      } catch (error) {
        ctx.logger?.warn?.(`session-manager: unarchive cleanup failed for ${id}: ${messageOf(error)}`);
      }
      try {
        await registry.unpinSession(id);
      } catch (error) {
        ctx.logger?.warn?.(`session-manager: unpin cleanup failed for ${id}: ${messageOf(error)}`);
      }
      try {
        for (const workspace of registry.list()) {
          if (workspace.sessionIds.includes(id)) await workspace.detachSession(id);
        }
      } catch (error) {
        ctx.logger?.warn?.(`session-manager: workspace accounting cleanup failed for ${id}: ${messageOf(error)}`);
      }
    }
    const schedule = service('schedule');
    if (schedule !== undefined) {
      try {
        const tasks = await schedule.catalog();
        for (const task of tasks) {
          if (String(task.sessionId) !== id) continue;
          try {
            await schedule.delete({ sessionId: id, id: task.id });
          } catch (error) {
            ctx.logger?.warn?.(`session-manager: schedule task cleanup failed for ${id}/${String(task.id)}: ${messageOf(error)}`);
          }
        }
      } catch (error) {
        ctx.logger?.warn?.(`session-manager: schedule catalog read failed while cleaning ${id}: ${messageOf(error)}`);
      }
    }
  };
  /** @returns the total size in bytes of the files directly inside one session directory. */
  const directoryBytes = async (dir) => {
    let total = 0;
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        try {
          total += (await stat(join(dir, entry.name))).size;
        } catch {
          /* a concurrently disappearing file contributes nothing */
        }
      }
    } catch {
      /* missing directory: zero bytes */
    }
    return total;
  };
  /**
   * The most recent file modification time inside a session directory, used as the
   * "last used" timestamp. The JSONL log is appended on every turn, so its mtime is a
   * good local proxy for the last activity.
   * @param dir - session directory, or undefined when the directory does not exist.
   * @returns epoch milliseconds, or 0 when unknown.
   */
  const lastUsedIn = async (dir) => {
    if (dir === undefined) return 0;
    let latest = 0;
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        try {
          const info = await stat(join(dir, entry.name));
          if (info.mtimeMs > latest) latest = info.mtimeMs;
        } catch {
          /* a concurrently disappearing file contributes nothing */
        }
      }
    } catch {
      /* missing directory: unknown */
    }
    return latest;
  };
  /**
   * Validate a session id from the wire.
   * @param value - candidate id.
   * @returns the id string.
   */
  const requireId = (value) => {
    if (typeof value !== 'string' || value.length === 0 || value.length > MAX_ID_LENGTH) throw new ManagerError('bad-request', 'sessionId must be a non-empty string');
    return value;
  };
  /**
   * Resolve and validate the storage directory of a persisted session. DSH's snapshot
   * carries the physical log location (`location.path`), which follows the configured
   * persistence root; the default `<DSH_HOME>/sessions` layout is only a fallback for
   * snapshots without an absolute location (or live sessions not yet materialized).
   * @param snapshot - persistence snapshot with header and optional location.
   * @param id - session id.
   * @param legacyRoot - fallback store root for snapshots without a location.
   * @returns `{dir, exists, root}`; root is the store root that owns the directory.
   */
  const persistedDirOf = async (snapshot, id, legacyRoot = fallbackRoot) => {
    const locationPath = typeof snapshot?.location?.path === 'string' ? snapshot.location.path : undefined;
    if (locationPath !== undefined && locationPath.length > 0 && isAbsolute(locationPath)) {
      const dir = resolve(dirname(locationPath));
      if (basename(dir) !== encodeSegment(id)) throw new ManagerError('unsafe-path', `session directory name does not match its id: ${dir}`, 500);
      const info = await lstatSafe(dir);
      if (info === undefined) return { dir, exists: false, root: dirname(dirname(dir)) };
      if (info.isSymbolicLink() || !info.isDirectory()) throw new ManagerError('unsafe-path', `session directory is not a plain directory: ${dir}`, 500);
      return { dir, exists: true, root: dirname(dirname(dir)) };
    }
    const dir = sessionDirOf(legacyRoot, typeof snapshot?.header?.cwd === 'string' ? snapshot.header.cwd : undefined, id);
    if (!isPathInside(legacyRoot, dir)) throw new ManagerError('unsafe-path', `refusing to operate outside the session store: ${dir}`, 500);
    if (basename(resolve(dir)) !== encodeSegment(id)) throw new ManagerError('unsafe-path', `session directory name does not match its id: ${dir}`, 500);
    const info = await lstatSafe(dir);
    if (info === undefined) return { dir, exists: false, root: legacyRoot };
    if (info.isSymbolicLink() || !info.isDirectory()) throw new ManagerError('unsafe-path', `session directory is not a plain directory: ${dir}`, 500);
    return { dir, exists: true, root: legacyRoot };
  };
  /** @returns the store root implied by a DSH session location path, or undefined. */
  const rootOfLocation = (locationPath) => {
    if (typeof locationPath !== 'string' || locationPath.length === 0 || !isAbsolute(locationPath)) return undefined;
    return dirname(dirname(dirname(resolve(locationPath))));
  };
  /**
   * The store root(s) currently used by DSH's persistence snapshots, derived from
   * each snapshot's `location.path` (`<root>/<project>/<session>/<log>` -> root).
   * @returns absolute root directories; falls back to `<DSH_HOME>/sessions`.
   */
  const collectRoots = async () => {
    const roots = new Set();
    try {
      const snapshots = await ctx.sessionPersistence.list();
      for (const snapshot of snapshots) {
        const root = rootOfLocation(snapshot?.location?.path);
        if (root !== undefined) roots.add(root);
      }
    } catch (error) {
      ctx.logger?.warn?.(`session-manager: reading persistence locations failed: ${messageOf(error)}`);
    }
    if (roots.size === 0) roots.add(fallbackRoot);
    return [...roots];
  };
  /**
   * The complete listing of DSH's persisted/live sessions.
   * @returns the wire payload.
   */
  const listSessions = async () => {
    const { archived, pinned } = registrySets();
    const snapshots = await ctx.sessionPersistence.list();
    /** @type {Map<string, any>} */
    const records = new Map();
    for (const snapshot of snapshots) {
      const id = String(snapshot.header.id);
      records.set(id, {
        header: snapshot.header,
        location: snapshot.location,
        persisted: true,
        live: false,
        sizeBytes: snapshot.sizeBytes,
        formatStatus: snapshot.formatStatus,
      });
    }
    const sessions = service('sessions');
    for (const session of sessions?.list() ?? []) {
      const id = String(session.id);
      const current = records.get(id);
      records.set(id, {
        header: current?.header ?? session.header,
        location: current?.location,
        persisted: current?.persisted === true,
        live: true,
        sizeBytes: current?.sizeBytes,
        formatStatus: current?.formatStatus,
      });
    }
    const agents = service('agents');
    const liveRecords = [...records].filter(([, record]) => record.header.origin !== 'subagent');
    const titles = await readTitles(liveRecords.map(([id]) => id));
    const rows = [];
    const roots = new Set();
    const rootList = await collectRoots();
    const legacyRoot = rootList[0] ?? fallbackRoot;
    for (const [id, record] of liveRecords) {
      const header = record.header;
      const resolved = await persistedDirOf({ header, location: record.location }, id, legacyRoot).catch(() => undefined);
      const dirExists = resolved?.exists === true;
      if (resolved?.root !== undefined) roots.add(resolved.root);
      const titleInfo = titles.get(id);
      const sizeBytes = record.sizeBytes ?? (dirExists ? await directoryBytes(resolved.dir) : 0);
      const lastUsedAt = Math.max(
        typeof titleInfo?.updatedAt === 'number' ? titleInfo.updatedAt : 0,
        dirExists ? await lastUsedIn(resolved.dir) : 0,
        typeof header.createdAt === 'number' ? header.createdAt : 0,
      );
      const running = agents?.get?.(id)?.status === 'running';
      rows.push(sessionRow(header, { formatStatus: record.formatStatus }, {
        title: titleInfo?.title ?? titleFallback(header),
        lastUsedAt,
        sizeBytes,
        live: record.live,
        running,
        persisted: record.persisted,
        archived: archived.has(id),
        pinned: pinned.has(id),
        dir: resolved?.dir,
        dirExists,
      }));
    }
    rows.sort((left, right) => (right.lastUsedAt ?? 0) - (left.lastUsedAt ?? 0));
    const counts = {
      total: rows.length,
      active: rows.filter((row) => !row.archived).length,
      running: rows.filter((row) => row.running === true).length,
      archived: rows.filter((row) => row.archived).length,
      bytes: rows.reduce((sum, row) => sum + (row.sizeBytes ?? 0), 0),
    };
    const storeRoots = roots.size > 0 ? [...roots] : rootList;
    return { ok: true, root: storeRoots[0], roots: storeRoots, dshHome: dshHomePath(), sessions: rows, counts };
  };

  /**
   * Archive one session through the same workspace-registry archive set the sidebar's
   * native archive action writes, so both surfaces stay consistent. A session with
   * running work refuses unless `stopActivity` is set, mirroring the native flow.
   * @param value - wire session id.
   * @param stopActivity - stop the session's running work before archiving.
   * @returns the archived id.
   */
  const archiveSession = async (value, stopActivity) => {
    const id = requireId(value);
    const registry = registryOf();
    if (registry === undefined) throw new ManagerError('unsupported', 'the workspace registry is not available in this composition', 500);
    try {
      await registry.archiveSession(id, stopActivity === true ? { stopActivity: true } : {});
    } catch (error) {
      const errorName = String(error?.name ?? error?.constructor?.name ?? '');
      if (errorName.includes('ActiveSession')) {
        throw new ManagerError('session-active', `session has running work; archive again with stopActivity to stop it: ${id}`, 409);
      }
      if (errorName.includes('UnknownSession')) {
        throw new ManagerError('session-not-found', `no stored session with id: ${id}`, 404);
      }
      throw new ManagerError('archive-failed', `could not archive session ${id}: ${messageOf(error)}`, 500);
    }
    return { ok: true, sessionId: id, archived: true, stoppedActivity: stopActivity === true };
  };

  /**
   * Remove one session id from the workspace registry's global archive set, restoring it
   * to the sidebar's normal view (the native "unarchive" action).
   * @param value - wire session id.
   * @returns the unarchived id.
   */
  const unarchiveSession = async (value) => {
    const id = requireId(value);
    const registry = registryOf();
    if (registry === undefined) throw new ManagerError('unsupported', 'the workspace registry is not available in this composition', 500);
    try {
      await registry.unarchiveSession(id);
    } catch (error) {
      throw new ManagerError('unarchive-failed', `could not unarchive session ${id}: ${messageOf(error)}`, 500);
    }
    return { ok: true, sessionId: id, archived: false };
  };


  /** Run one fixed Windows PowerShell picker script; resolves to the chosen path or '' when canceled. */
  const runPickerScript = (script) => new Promise((resolvePromise, reject) => {
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    let child;
    try {
      child = spawn('powershell.exe', ['-NoProfile', '-STA', '-EncodedCommand', encoded], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      reject(error);
      return;
    }
    const out = [];
    const err = [];
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => err.push(chunk));
    child.once('error', reject);
    child.once('close', (code) => {
      if (code !== 0) {
        reject(new Error(`powershell exited with code ${code}: ${Buffer.concat(err).toString('utf8').trim()}`));
        return;
      }
      resolvePromise(Buffer.concat(out).toString('utf8').replace(/^\uFEFF/, '').trim());
    });
  });

  /**
   * Open the session storage folder(s) in the OS file manager. Targets are derived
   * from DSH's own persistence locations; no path is accepted from the request, so
   * this cannot open an arbitrary folder.
   * @returns the opened folder path(s).
   */
  const openRootFolder = async () => {
    if (process.platform !== 'win32') throw new ManagerError('unsupported', 'opening the folder is only available on Windows', 501);
    const roots = await collectRoots();
    const existing = [];
    for (const folder of roots) {
      if (await realDirectory(folder) !== undefined) existing.push(folder);
    }
    if (existing.length === 0) throw new ManagerError('root-missing', `session storage folder does not exist yet: ${roots.join(', ')}`, 404);
    try {
      for (const folder of existing) {
        await new Promise((resolvePromise, reject) => {
          // Do not pass windowsHide here: for Explorer it also hides the folder window
          // (verified on Windows 11: the launch exits 1 and no window appears).
          const child = spawn('explorer.exe', [folder], { detached: true, stdio: 'ignore' });
          child.once('error', reject);
          child.once('spawn', () => {
            child.unref();
            resolvePromise(undefined);
          });
        });
      }
    } catch (error) {
      throw new ManagerError('open-failed', `could not open the session storage folder: ${messageOf(error)}`, 500);
    }
    return { ok: true, root: existing[0], roots: existing };
  };

  /**
   * Show the native Windows folder picker.
   * @param purpose - 'import' for the import source dialog, otherwise export target.
   * @returns `{ok:true, canceled:true}` when dismissed, otherwise the chosen absolute folder.
   */
  const pickFolder = async (purpose) => {
    if (process.platform !== 'win32') throw new ManagerError('unsupported', '仅支持 Windows', 501);
    let chosen;
    try {
      const script = folderPickerScript(purpose === 'import' ? IMPORT_FOLDER_DESCRIPTION : EXPORT_FOLDER_DESCRIPTION);
      chosen = await runPickerScript(script);
    } catch {
      throw new ManagerError('picker-failed', '无法打开文件夹选择器', 500);
    }
    if (chosen.length === 0) return { ok: true, canceled: true };
    if (await realDirectory(chosen) === undefined) throw new ManagerError('picker-failed', '所选路径不是文件夹', 500);
    return { ok: true, canceled: false, path: resolve(chosen) };
  };

  /**
   * Show the native Windows file picker for a session log file.
   * @returns `{ok:true, canceled:true}` when dismissed, otherwise the chosen absolute file path.
   */
  const pickFile = async () => {
    if (process.platform !== 'win32') throw new ManagerError('unsupported', '仅支持 Windows', 501);
    let chosen;
    try {
      chosen = await runPickerScript(FILE_PICKER_SCRIPT);
    } catch {
      throw new ManagerError('picker-failed', '无法打开文件选择器', 500);
    }
    if (chosen.length === 0) return { ok: true, canceled: true };
    const info = await lstatSafe(chosen);
    if (info === undefined || info.isSymbolicLink() || !info.isFile()) throw new ManagerError('picker-failed', '所选路径不是文件', 500);
    return { ok: true, canceled: false, path: resolve(chosen) };
  };

  /**
   * Copy selected sessions' storage folders into a chosen target directory. The
   * originals are never moved or deleted. Each session is copied into its own
   * `<target>/<encoded session folder>/` directory.
   * @param sessionIds - wire list of session ids.
   * @param targetDirValue - absolute target directory chosen in the folder picker.
   * @returns the exported destinations.
   */
  const exportSessions = async (sessionIds, targetDirValue) => {
    if (!Array.isArray(sessionIds) || sessionIds.length === 0) throw new ManagerError('bad-request', 'sessionIds must be a non-empty array', 400);
    if (sessionIds.length > MAX_EXPORT_SESSIONS) throw new ManagerError('bad-request', `at most ${MAX_EXPORT_SESSIONS} sessions can be exported at once`, 400);
    const ids = [...new Set(sessionIds.map((value) => requireId(value)))];
    if (typeof targetDirValue !== 'string' || targetDirValue.trim().length === 0) throw new ManagerError('bad-request', 'targetDir must be a folder path', 400);
    if (!isAbsolute(targetDirValue)) throw new ManagerError('bad-request', 'targetDir must be an absolute path', 400);
    const target = resolve(targetDirValue);
    const roots = await collectRoots();
    if (roots.some((root) => target === resolve(root) || isPathInside(root, target))) {
      throw new ManagerError('unsafe-target', 'the export target must be outside the DSH session storage folders', 400);
    }
    if (await realDirectory(target) === undefined) throw new ManagerError('target-missing', `export target is not an existing folder: ${target}`, 404);
    const legacyRoot = roots[0] ?? fallbackRoot;
    const plans = [];
    const seenFolders = new Set();
    for (const id of ids) {
      const snapshot = await ctx.sessionPersistence.stat(id);
      if (snapshot === undefined) throw new ManagerError('session-not-found', `no stored session with id: ${id}`, 404);
      if (snapshot.header.origin === 'subagent') throw new ManagerError('unsupported-session', 'subagent child sessions cannot be exported', 400);
      const resolvedDir = await persistedDirOf(snapshot, id, legacyRoot);
      if (!resolvedDir.exists) throw new ManagerError('session-not-found', `session storage directory is missing: ${id}`, 404);
      const dir = resolvedDir.dir;
      const folder = basename(dir);
      if (seenFolders.has(folder)) throw new ManagerError('export-conflict', `two selected sessions map to the same export folder: ${folder}`, 409);
      seenFolders.add(folder);
      const dest = join(target, folder);
      if (!isPathInside(target, dest)) throw new ManagerError('unsafe-target', `unsafe export destination: ${dest}`, 400);
      if (await lstatSafe(dest) !== undefined) throw new ManagerError('export-conflict', `the target folder already contains ${folder}`, 409);
      plans.push({ id, dir, dest, bytes: await directoryBytes(dir) });
    }
    const exported = [];
    try {
      for (const plan of plans) {
        await copySessionTree(plan.dir, plan.dest);
        exported.push({ sessionId: plan.id, destDir: plan.dest, bytes: plan.bytes });
      }
    } catch (error) {
      for (const plan of plans) {
        try {
          await rm(plan.dest, { recursive: true, force: true });
        } catch {
          /* best-effort cleanup of a partial export */
        }
      }
      throw new ManagerError('export-failed', `could not export the selected sessions: ${messageOf(error)}`, 500);
    }
    return { ok: true, targetDir: target, exported, count: exported.length };
  };

  /** @returns whether two paths name the same location (case-insensitive on Windows). */
  const samePath = (left, right) => {
    const a = resolve(left);
    const b = resolve(right);
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
  };
  /** @returns the canonical workspace owning a session cwd, when one exists on this machine. */
  const workspaceForCwd = async (cwd) => {
    if (typeof cwd !== 'string' || cwd.length === 0) return undefined;
    const registry = registryOf();
    if (registry === undefined) return undefined;
    let canonical;
    try {
      canonical = await realpath(cwd);
    } catch {
      return undefined;
    }
    for (const workspace of registry.list()) {
      if (samePath(workspace.path, canonical)) return workspace;
    }
    return undefined;
  };
  /**
   * Detect the compression mode of the current JSONL backend from existing session
   * locations. A file whose extension disagrees with this mode makes DSH's whole
   * session listing fail, so import must reject it before copying anything.
   * @returns 'zstd' or 'raw'.
   */
  const detectImportCompression = async () => {
    let snapshots;
    try {
      snapshots = await ctx.sessionPersistence.list();
    } catch (error) {
      throw new ManagerError('import-check-failed', '无法检查会话存储', 500);
    }
    const modes = new Set();
    for (const snapshot of snapshots) {
      const locationPath = typeof snapshot?.location?.path === 'string' ? snapshot.location.path : undefined;
      if (locationPath === undefined) continue;
      if (locationPath.endsWith('.jsonl.zstd')) modes.add('zstd');
      else if (locationPath.endsWith('.jsonl')) modes.add('raw');
    }
    if (modes.size > 1) throw new ManagerError('import-check-failed', '会话存储压缩模式不一致', 409);
    return modes.size === 1 ? [...modes][0] : 'zstd';
  };
  /**
   * Strictly validate an import source (a single v4 session file or an exported
   * single-session folder) and resolve its target directory/workspace. Only current
   * DSH v4 ordinary root sessions, a single canonical log file, and non-existing
   * session ids are accepted. No files are written here.
   * @param value - absolute source path chosen by the user.
   * @returns import plan (internal).
   */
  const prepareImport = async (value) => {
    if (typeof value !== 'string' || value.trim().length === 0) throw new ManagerError('bad-request', '路径不能为空', 400);
    if (!isAbsolute(value)) throw new ManagerError('bad-request', '路径必须是绝对路径', 400);
    const source = resolve(value);
    const info = await lstatSafe(source);
    if (info === undefined) throw new ManagerError('import-source-missing', '路径不存在', 404);
    if (info.isSymbolicLink()) throw new ManagerError('unsafe-path', '不支持符号链接', 400);
    let kind;
    let logPath;
    let logName;
    if (info.isFile()) {
      kind = 'file';
      logName = basename(source);
      if (!IMPORT_LOG.test(logName)) throw new ManagerError('import-unsupported', '请选择 v4 会话日志文件', 400);
      logPath = source;
    } else if (info.isDirectory()) {
      kind = 'folder';
      let entries;
      try {
        entries = await readdir(source, { withFileTypes: true });
      } catch {
        throw new ManagerError('import-failed', '无法读取会话文件夹', 500);
      }
      if (entries.length !== 1 || !entries[0].isFile() || !IMPORT_LOG.test(entries[0].name)) {
        throw new ManagerError('import-unsupported', '会话文件夹必须仅包含一个 v4 日志文件', 400);
      }
      logPath = join(source, entries[0].name);
      logName = entries[0].name;
    } else {
      throw new ManagerError('import-unsupported', '请选择会话文件或会话文件夹', 400);
    }
    const logInfo = await lstatSafe(logPath);
    if (logInfo === undefined || logInfo.isSymbolicLink() || !logInfo.isFile()) throw new ManagerError('import-unsupported', '会话日志不是普通文件', 400);
    if (logInfo.size > MAX_IMPORT_BYTES) throw new ManagerError('import-too-large', '会话文件过大', 400);
    const compression = await detectImportCompression();
    const expectedLogName = compression === 'zstd' ? 'session.v4.jsonl.zstd' : 'session.v4.jsonl';
    if (logName !== expectedLogName) {
      throw new ManagerError('import-unsupported', `文件压缩格式与当前 DSH 不匹配（需要 ${expectedLogName}）`, 400);
    }
    const parsed = await readImportLog(logPath, logName);
    const header = parsed.header;
    const folderName = encodeSegment(header.id);
    if (kind === 'folder' && basename(source) !== folderName) {
      throw new ManagerError('import-unsupported', '会话文件夹名与 ID 不匹配', 400);
    }
    const roots = await collectRoots();
    if (roots.length !== 1) throw new ManagerError('import-root-ambiguous', '无法确定会话存储位置', 409);
    const root = roots[0];
    if (await realDirectory(root) === undefined) throw new ManagerError('import-root-missing', '会话存储目录不存在', 404);
    const projectDir = join(root, header.cwd === undefined ? '_no-cwd' : projectKey(header.cwd));
    const targetDir = join(projectDir, folderName);
    if (!isPathInside(root, targetDir)) throw new ManagerError('unsafe-path', '拒绝写入会话存储之外', 500);
    if (basename(targetDir) !== folderName) throw new ManagerError('unsafe-path', '会话目录名无效', 500);
    if (await lstatSafe(targetDir) !== undefined) throw new ManagerError('session-exists', '目标中已存在该会话', 409);
    let existing;
    try {
      existing = await ctx.sessionPersistence.stat(header.id);
    } catch {
      throw new ManagerError('import-check-failed', '无法检查已有会话', 500);
    }
    if (existing !== undefined) throw new ManagerError('session-exists', '已存在相同会话 ID', 409);
    if (liveSessionOf(header.id) !== undefined) throw new ManagerError('session-exists', '该会话当前已打开或正在运行', 409);
    return {
      kind,
      source,
      logPath,
      logName,
      header,
      eventCount: parsed.eventCount,
      sizeBytes: logInfo.size,
      root,
      projectDir,
      targetDir,
      workspace: await workspaceForCwd(header.cwd),
    };
  };
  /**
   * Browse one local directory for the group-import picker. Read-only; entry names
   * and kinds only. Symlinks are skipped; an empty path starts at the user profile.
   * @param value - optional absolute directory path.
   * @returns directory path, parent path and entries.
   */
  const browseDirectory = async (value) => {
    let target;
    if (value === undefined || value === null || value === '') {
      target = process.env.USERPROFILE || process.env.HOME || homedir();
    } else {
      if (typeof value !== 'string' || value.trim().length === 0 || !isAbsolute(value)) throw new ManagerError('bad-request', '路径必须是绝对路径', 400);
      target = resolve(value);
    }
    if (await realDirectory(target) === undefined) throw new ManagerError('browse-failed', '无法读取该目录', 400);
    let rawEntries;
    try {
      rawEntries = await readdir(target, { withFileTypes: true });
    } catch {
      throw new ManagerError('browse-failed', '无法读取该目录', 500);
    }
    const entries = [];
    for (const entry of rawEntries.slice(0, 2000)) {
      const full = join(target, entry.name);
      const info = await lstatSafe(full);
      if (info === undefined || info.isSymbolicLink()) continue;
      if (info.isDirectory()) entries.push({ name: entry.name, path: full, kind: 'directory' });
      else if (info.isFile()) entries.push({ name: entry.name, path: full, kind: 'file', size: info.size });
    }
    entries.sort((left, right) => {
      if (left.kind !== right.kind) return left.kind === 'directory' ? -1 : 1;
      return left.name.localeCompare(right.name);
    });
    const parent = dirname(target);
    return { ok: true, path: target, parent: parent === target ? null : parent, entries };
  };
  /**
   * Validate an import source without copying anything; used for the UI preview.
   * @param value - absolute source path.
   * @returns public validation/preview information.
   */
  const inspectImport = async (value) => {
    const prepared = await prepareImport(value);
    return {
      ok: true,
      kind: prepared.kind,
      source: prepared.source,
      sessionId: prepared.header.id,
      cwd: prepared.header.cwd ?? null,
      eventCount: prepared.eventCount,
      sizeBytes: prepared.sizeBytes,
      targetDir: prepared.targetDir,
      workspace: prepared.workspace === undefined ? null : { title: prepared.workspace.title, path: prepared.workspace.path },
    };
  };
  /**
   * Import one strictly validated session file or exported session folder into the
   * current DSH store, wrapping a bare file in its encoded session folder, then try
   * to attach it to the workspace matching its cwd.
   * @param value - absolute source path.
   * @returns import result.
   */
  const importSession = async (value) => {
    const prepared = await prepareImport(value);
    const tempDir = join(prepared.projectDir, `.session-manager-import-${randomUUID()}`);
    try {
      await mkdir(prepared.projectDir, { recursive: true });
      await mkdir(tempDir, { recursive: true });
      await copyFile(prepared.logPath, join(tempDir, prepared.logName));
      if (await lstatSafe(prepared.targetDir) !== undefined) throw new ManagerError('session-exists', '目标中已存在该会话', 409);
      await rename(tempDir, prepared.targetDir);
    } catch (error) {
      try {
        await rm(tempDir, { recursive: true, force: true });
      } catch {
        /* best-effort cleanup of an aborted import */
      }
      if (error instanceof ManagerError) throw error;
      throw new ManagerError('import-failed', '写入会话存储失败', 500);
    }
    let workspaceAttached = false;
    let workspaceTitle = null;
    if (prepared.workspace !== undefined) {
      try {
        await prepared.workspace.attachSession(prepared.header.id);
        workspaceAttached = true;
        workspaceTitle = typeof prepared.workspace.title === 'string' ? prepared.workspace.title : null;
      } catch (error) {
        ctx.logger?.warn?.(`session-manager: imported session ${prepared.header.id} but could not attach it to its workspace: ${messageOf(error)}`);
      }
    }
    return {
      ok: true,
      sessionId: prepared.header.id,
      cwd: prepared.header.cwd ?? null,
      targetDir: prepared.targetDir,
      eventCount: prepared.eventCount,
      sizeBytes: prepared.sizeBytes,
      workspaceAttached,
      workspaceTitle,
    };
  };

  /**
   * Validate a batch of selected import sources. ALL items must individually pass
   * the strict single-item rules and must not duplicate a session id/target; any
   * failure rejects the whole batch before anything is written.
   * @param values - array of absolute source paths.
   * @returns validated plans in selection order.
   */
  const prepareImportBatch = async (values) => {
    if (!Array.isArray(values) || values.length === 0) throw new ManagerError('bad-request', '未选择任何项目', 400);
    if (values.length > MAX_IMPORT_ITEMS) throw new ManagerError('import-too-many', `一次最多导入 ${MAX_IMPORT_ITEMS} 项`, 400);
    const paths = [];
    const seenPaths = new Set();
    for (const value of values) {
      if (typeof value !== 'string' || value.trim().length === 0 || !isAbsolute(value)) throw new ManagerError('bad-request', '所选路径无效', 400);
      const resolved = resolve(value);
      const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
      if (seenPaths.has(key)) continue;
      seenPaths.add(key);
      paths.push(resolved);
    }
    const plans = [];
    const failures = [];
    for (const path of paths) {
      try {
        plans.push(await prepareImport(path));
      } catch (error) {
        failures.push({ path, reason: messageOf(error) });
      }
    }
    if (failures.length > 0) {
      const first = failures[0];
      const detail = `${basename(first.path)}：${first.reason}`;
      throw new ManagerError('import-batch-invalid', `有 ${failures.length} 项不合规，整批未导入：${detail}${failures.length > 1 ? ' 等' : ''}`, 400);
    }
    const seenIds = new Map();
    const seenTargets = new Map();
    for (const plan of plans) {
      const id = plan.header.id;
      if (seenIds.has(id)) throw new ManagerError('import-batch-invalid', '所选项目中有重复的会话 ID', 400);
      seenIds.set(id, plan.source);
      const targetKey = process.platform === 'win32' ? plan.targetDir.toLowerCase() : plan.targetDir;
      if (seenTargets.has(targetKey)) throw new ManagerError('import-batch-invalid', '所选项目中有重复的导入目标', 400);
      seenTargets.set(targetKey, plan.source);
    }
    return plans;
  };
  /**
   * Validate a batch of import sources without copying; the UI shows the result
   * before asking for confirmation.
   * @param values - array of absolute source paths.
   * @returns public preview items.
   */
  const inspectImportBatch = async (values) => {
    const plans = await prepareImportBatch(values);
    return {
      ok: true,
      count: plans.length,
      items: plans.map((plan) => ({
        kind: plan.kind,
        source: plan.source,
        sessionId: plan.header.id,
        cwd: plan.header.cwd ?? null,
        eventCount: plan.eventCount,
        sizeBytes: plan.sizeBytes,
        targetDir: plan.targetDir,
        workspace: plan.workspace === undefined ? null : { title: plan.workspace.title, path: plan.workspace.path },
      })),
    };
  };
  /**
   * Import a validated batch of session files/folders all-or-nothing: every target
   * is copied to a temporary directory first, then renamed; a copy failure rolls
   * back already-renamed targets. Workspace attachment happens after all copies.
   * @param values - array of absolute source paths.
   * @returns imported items.
   */
  const importSessionBatch = async (values) => {
    const plans = await prepareImportBatch(values);
    const tempDirs = [];
    const created = [];
    try {
      for (const plan of plans) {
        const tempDir = join(plan.projectDir, `.session-manager-import-${randomUUID()}`);
        await mkdir(plan.projectDir, { recursive: true });
        await mkdir(tempDir, { recursive: true });
        tempDirs.push(tempDir);
        await copyFile(plan.logPath, join(tempDir, plan.logName));
      }
      for (let index = 0; index < plans.length; index++) {
        const plan = plans[index];
        if (await lstatSafe(plan.targetDir) !== undefined) throw new ManagerError('session-exists', '目标中已存在该会话', 409);
        await rename(tempDirs[index], plan.targetDir);
        created.push(plan);
      }
    } catch (error) {
      for (const plan of created) {
        try {
          await rm(plan.targetDir, { recursive: true, force: true });
        } catch {
          /* best-effort rollback */
        }
      }
      for (const tempDir of tempDirs) {
        try {
          await rm(tempDir, { recursive: true, force: true });
        } catch {
          /* best-effort temp cleanup */
        }
      }
      if (error instanceof ManagerError) throw error;
      throw new ManagerError('import-failed', '批量导入失败', 500);
    }
    const items = [];
    for (const plan of plans) {
      let workspaceAttached = false;
      let workspaceTitle = null;
      if (plan.workspace !== undefined) {
        try {
          await plan.workspace.attachSession(plan.header.id);
          workspaceAttached = true;
          workspaceTitle = typeof plan.workspace.title === 'string' ? plan.workspace.title : null;
        } catch (error) {
          ctx.logger?.warn?.(`session-manager: imported session ${plan.header.id} but could not attach it to its workspace: ${messageOf(error)}`);
        }
      }
      items.push({
        sessionId: plan.header.id,
        cwd: plan.header.cwd ?? null,
        targetDir: plan.targetDir,
        workspaceAttached,
        workspaceTitle,
      });
    }
    return { ok: true, count: items.length, items };
  };

  /**
   * Permanently delete one session's storage directory, its subagent descendants' logs,
   * and the registry/derived rows keyed by those ids.
   * @param value - wire session id.
   * @param confirmed - must be exactly true; the UI sends it after its confirm dialog.
   * @returns the deleted ids and freed bytes.
   */
  const deleteSession = async (value, confirmed) => {
    const id = requireId(value);
    if (confirmed !== true) throw new ManagerError('confirmation-required', 'permanent deletion requires confirm: true', 400);
    await assertInactive(id, 'delete');
    /** @type {Set<string>} target session plus every subagent descendant log. */
    const targets = new Set([id]);
    try {
      const trace = await ctx.sessionQuery.traceSession(id);
      const walk = (nodes) => {
        for (const node of nodes ?? []) {
          const childId = String(node.session.header.id);
          if (childId === id || targets.has(childId)) continue;
          targets.add(childId);
          walk(node.descendants);
        }
      };
      walk(trace.descendants);
    } catch (error) {
      ctx.logger?.warn?.(`session-manager: lineage trace failed for ${id}; deleting only the requested session: ${messageOf(error)}`);
    }
    for (const targetId of targets) {
      if (targetId === id) continue;
      await assertInactive(targetId, 'delete');
    }
    /** @type {Array<{id: string, dir: string, sizeBytes: number}>} */
    const plans = [];
    const legacyRoot = (await collectRoots())[0] ?? fallbackRoot;
    for (const targetId of targets) {
      const snapshot = await ctx.sessionPersistence.stat(targetId);
      if (snapshot === undefined) {
        if (targetId === id) throw new ManagerError('session-not-found', `no stored session with id: ${id}`, 404);
        continue;
      }
      if (targetId === id && snapshot.header.origin === 'subagent') throw new ManagerError('unsupported-session', 'subagent child sessions cannot be deleted through this tool', 400);
      const resolved = await persistedDirOf(snapshot, targetId, legacyRoot);
      plans.push({
        id: targetId,
        dir: resolved.dir,
        sizeBytes: snapshot.sizeBytes ?? (resolved.exists ? await directoryBytes(resolved.dir) : 0),
      });
    }
    /** @type {Map<string, any>} */
    const claims = new Map();
    try {
      // Single-writer ownership closes the resume race: a live writer in this or another
      // process refuses the claim, and no writer can start between the claim and the rm.
      for (const plan of plans) {
        try {
          claims.set(plan.id, await ctx.sessionPersistence.open(plan.id, 'write'));
        } catch (error) {
          if (error?.name === 'SessionAlreadyOwnedError') throw new ManagerError('session-owned', `session is write-owned by another process: ${plan.id}`, 409);
          if (error?.name === 'SessionPersistenceNotFoundError') continue;
          throw new ManagerError('claim-failed', `could not claim session ${plan.id}: ${messageOf(error)}`, 500);
        }
      }
      const deleted = [];
      let bytes = 0;
      for (const plan of plans) {
        try {
          await rm(plan.dir, { recursive: true, force: true });
        } catch (error) {
          throw new ManagerError('delete-failed', `could not delete session directory ${plan.dir}: ${messageOf(error)}`, 500);
        }
        bytes += plan.sizeBytes;
        deleted.push(plan.id);
        await cleanupDerivedState(plan.id);
        await removeEmptyProjectDir(plan.dir);
      }
      return { sessionId: id, bytes, deleted };
    } finally {
      for (const [claimedId, handle] of claims) {
        try {
          await handle.close();
        } catch (error) {
          ctx.logger?.warn?.(`session-manager: releasing write claim for ${claimedId} failed: ${messageOf(error)}`);
        }
      }
    }
  };

  /**
   * Remove the `--workspace--` directory when its last session was deleted.
   * @param sessionDir - the deleted session directory.
   */
  const removeEmptyProjectDir = async (sessionDir) => {
    const project = dirname(sessionDir);
    if (project === dirname(project)) return;
    try {
      const entries = await readdir(project);
      if (entries.length === 0) await rmdir(project);
    } catch {
      /* cosmetic only */
    }
  };

  // ── HTTP carrier ────────────────────────────────────────────────────────────
  /** JSON response helper (no-store: listings and outcomes are live facts). */
  const sendJson = (res, status, payload) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(payload));
  };
  /** Reject untrusted/unauthenticated requests through the connection trust fence. */
  const rejected = (req, res) => {
    const rejection = ctx.connection.requestRejection(req);
    if (rejection === undefined) return false;
    res.statusCode = rejection;
    res.end();
    return true;
  };
  /** Collect one bounded JSON object body; null past the ceiling or on invalid JSON. */
  const readJsonBody = async (req) => {
    if (String(req.headers['content-type']).split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') return { error: new ManagerError('unsupported-media-type', 'content-type must be application/json', 415) };
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.byteLength;
      if (size > MAX_BODY_BYTES) {
        req.resume();
        return { error: new ManagerError('payload-too-large', 'request body is too large', 413) };
      }
      chunks.push(chunk);
    }
    let parsed;
    try {
      parsed = JSON.parse(Buffer.concat(chunks, size).toString('utf8'));
    } catch {
      return { error: new ManagerError('bad-request', 'request body must be JSON', 400) };
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: new ManagerError('bad-request', 'request body must be a JSON object', 400) };
    return { body: parsed };
  };
  /** One route handler wrapper: trust fence, method, JSON body, uniform errors. */
  const handle = (method, operation) => async (req, res) => {
    if (rejected(req, res)) return;
    if (req.method !== method) {
      res.statusCode = 405;
      res.setHeader('allow', method);
      res.end();
      return;
    }
    try {
      let body;
      if (method === 'POST') {
        const parsed = await readJsonBody(req);
        if (parsed.error !== undefined) throw parsed.error;
        body = parsed.body;
      }
      sendJson(res, 200, await operation(body));
    } catch (error) {
      if (error instanceof ManagerError) {
        sendJson(res, error.status, { ok: false, code: error.code, message: error.message });
        return;
      }
      ctx.logger?.error?.(`session-manager: route failed: ${messageOf(error)}`);
      sendJson(res, 500, { ok: false, code: 'internal-error', message: messageOf(error) });
    }
  };

  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/list`, handler: handle('GET', () => listSessions()) }), `session-manager: GET ${API_PREFIX}/list`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/archive`, handler: handle('POST', (body) => archiveSession(body.sessionId, body.stopActivity === true)) }), `session-manager: POST ${API_PREFIX}/archive`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/unarchive`, handler: handle('POST', (body) => unarchiveSession(body.sessionId)) }), `session-manager: POST ${API_PREFIX}/unarchive`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/open-folder`, handler: handle('POST', () => openRootFolder()) }), `session-manager: POST ${API_PREFIX}/open-folder`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/pick-folder`, handler: handle('POST', (body) => pickFolder(body.purpose === 'import' ? 'import' : 'export')) }), `session-manager: POST ${API_PREFIX}/pick-folder`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/pick-file`, handler: handle('POST', () => pickFile()) }), `session-manager: POST ${API_PREFIX}/pick-file`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/export`, handler: handle('POST', (body) => exportSessions(body.sessionIds, body.targetDir)) }), `session-manager: POST ${API_PREFIX}/export`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/browse`, handler: handle('POST', (body) => browseDirectory(body.path)) }), `session-manager: POST ${API_PREFIX}/browse`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/import/inspect`, handler: handle('POST', (body) => inspectImport(body.path)) }), `session-manager: POST ${API_PREFIX}/import/inspect`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/import/inspect-batch`, handler: handle('POST', (body) => inspectImportBatch(body.paths)) }), `session-manager: POST ${API_PREFIX}/import/inspect-batch`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/import`, handler: handle('POST', (body) => importSession(body.path)) }), `session-manager: POST ${API_PREFIX}/import`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/import-batch`, handler: handle('POST', (body) => importSessionBatch(body.paths)) }), `session-manager: POST ${API_PREFIX}/import-batch`);
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: `${API_PREFIX}/delete`, handler: handle('POST', (body) => deleteSession(body.sessionId, body.confirm === true)) }), `session-manager: POST ${API_PREFIX}/delete`);

  // ── Agent tool ──────────────────────────────────────────────────────────────
  const compact = (row) => ({
    sessionId: row.sessionId,
    title: row.title,
    cwd: row.cwd,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    updatedAt: row.updatedAt,
    sizeBytes: row.sizeBytes,
    archived: row.archived,
    pinned: row.pinned,
    live: row.live,
    running: row.running,
  });
  ctx.inject(['tools'], (toolCtx) => {
    try {
      toolCtx.effect(() => toolCtx.tools.register({
      name: 'session_manager',
      description:
        'Manage persisted chat session records on this computer (the DSH session store). '
        + 'Actions: "list" lists every session with id, title, workspace, size, last-used/created time and running/loaded/archived/pinned flags, plus the session storage location(s); '
        + '"archive" adds a session to the same registry archive set the sidebar archive action uses (hidden from default sidebar views; use "unarchive" to restore); if the session has running work it refuses unless stopActivity: true is passed; '
        + '"unarchive" restores an archived session to the normal sidebar view; '
        + '"export" copies the storage folders of the given sessionIds into targetDir (an absolute folder outside the DSH session storage) as a backup/migration copy — originals are not moved or deleted; use only when the user asked to export those sessions; '
        + '"import" strictly validates one current-format (v4) session log file or a single-session exported folder and copies it into the DSH session store (wrapped in its session folder if a bare file was chosen); use importPath and only when the user asked to import that file/folder; '
        + '"import-batch" validates a list of such items and imports them all-or-nothing (any invalid item rejects the whole batch); use importPaths and only when the user asked to import those items; '
        + '"delete" PERMANENTLY deletes the session storage directory and its archived/pinned registration entries — irreversible, requires confirm: true and the exact sessionId. '
        + 'Never archive, delete or import a session unless the user explicitly asked for it; delete only after the user confirmed permanent deletion.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'archive', 'unarchive', 'export', 'import', 'import-batch', 'delete'],
            description: 'Operation to perform.',
          },
          sessionId: {
            type: 'string',
            description: 'Exact session id for archive/unarchive/delete.',
          },
          sessionIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'export only: exact session ids to copy.',
          },
          targetDir: {
            type: 'string',
            description: 'export only: absolute destination folder outside the DSH session store.',
          },
          importPath: {
            type: 'string',
            description: 'import only: absolute path to one current DSH v4 session log file or an exported single-session folder.',
          },
          importPaths: {
            type: 'array',
            items: { type: 'string' },
            description: 'import-batch only: absolute paths to current DSH v4 session logs or exported single-session folders.',
          },
          stopActivity: {
            type: 'boolean',
            description: 'archive only: stop the session\'s running work before archiving (same as the native "stop and archive" flow).',
          },
          confirm: {
            type: 'boolean',
            description: 'delete only: must be true; records the user\'s explicit confirmation of permanent deletion.',
          },
        },
        required: ['action'],
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            ok: { type: 'boolean' },
            message: { type: 'string' },
            sessions: {
              type: 'array',
              items: { type: 'object', additionalProperties: true },
            },
          },
          required: ['ok', 'message'],
        },
        render: (_args, value) => [{ type: 'text', text: typeof value?.message === 'string' ? value.message : 'session_manager finished.' }],
      },
      presentCall: (args) => ({ card: 'generic', title: `Session manager: ${typeof args?.action === 'string' ? args.action : 'action'}`, kind: 'other', rawInput: args }),
      execute: async (args, exec) => {
        const action = typeof args?.action === 'string' ? args.action : '';
        exec.signal?.throwIfAborted();
        try {
          if (action === 'list') {
            const listing = await listSessions();
            return {
              ok: true,
              message: `${listing.counts.total} session(s): ${listing.counts.active} unarchived (${listing.counts.running} running), ${listing.counts.archived} archived; ${listing.counts.bytes} bytes on disk. Sessions root: ${listing.roots.join(' · ')}`,
              sessions: listing.sessions.map(compact),
            };
          }
          if (action === 'archive') {
            const result = await archiveSession(args.sessionId, args.stopActivity === true);
            return { ok: true, message: `Archived session ${result.sessionId}${result.stoppedActivity ? ' (stopped its running work first)' : ''}. It now uses the same archive state as the sidebar archive action; use action "unarchive" to restore it.` };
          }
          if (action === 'unarchive') {
            const result = await unarchiveSession(args.sessionId);
            return { ok: true, message: `Unarchived session ${result.sessionId}. It is back in the sidebar's normal session list.` };
          }
          if (action === 'export') {
            const result = await exportSessions(args.sessionIds, args.targetDir);
            return { ok: true, message: `Exported ${result.count} session(s) to ${result.targetDir}: ${result.exported.map((entry) => basename(entry.destDir)).join(', ')}. Originals were not changed.` };
          }
          if (action === 'import') {
            const result = await importSession(args.importPath);
            const group = result.workspaceAttached ? `attached to workspace${result.workspaceTitle ? ` "${result.workspaceTitle}"` : ''}` : 'ungrouped (no matching workspace/path on this machine)';
            return { ok: true, message: `Imported session ${result.sessionId} as ${result.targetDir} (${group}). Refresh the session list to see it.` };
          }
          if (action === 'import-batch') {
            const result = await importSessionBatch(args.importPaths);
            const ungrouped = result.items.filter((item) => !item.workspaceAttached).length;
            return { ok: true, message: `Imported ${result.count} session(s)${ungrouped > 0 ? ` (${ungrouped} ungrouped)` : ''}. Refresh the session list to see them.` };
          }
          if (action === 'delete') {
            const result = await deleteSession(args.sessionId, args.confirm === true);
            const extra = result.deleted.length > 1 ? ` (including ${result.deleted.length - 1} subagent descendant log(s))` : '';
            return { ok: true, message: `Permanently deleted session ${result.sessionId}${extra} — ${result.bytes} bytes freed. This cannot be undone.` };
          }
          throw new ManagerError('bad-request', `unknown action: ${action || '(missing)'}`, 400);
        } catch (error) {
          if (error instanceof ManagerError) throw new Error(`${error.code}: ${error.message}`);
          throw error;
        }
      },
    }), 'session-manager: agent tool');
    } catch (error) {
      ctx.logger?.warn?.(`session-manager: agent tool registration failed: ${messageOf(error)}`);
    }
  });
}
