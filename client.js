window.__ModuleLoader__.load({
  id: 'dsh-session-manager',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    /** Client locale namespace. */
    const NS = 'session-manager';
    /** Page-relative API base (same convention as the shipped plugin modules). */
    const API_BASE = 'session-manager/api';

    const zh = {
      title: '会话管理',
      manageLabel: '会话管理',
      subtitle: '{total} 个会话 · 未归档 {active} · 已归档 {archived} · 共 {size}',
      back: '返回会话',
      refresh: '刷新',
      storageFolder: '会话存储文件夹',
      searchPlaceholder: '搜索标题、路径或会话 ID…',
      groupActive: '未归档',
      groupArchived: '已归档',
      groupEmpty: '（无）',
      untitled: '未命名会话',
      noCwd: '无工作目录',
      created: '创建于 {time}',
      size: '大小 {size}',
      lastUsedTemplate: '（{time}）',
      timeJustNow: '刚刚',
      timeMinutes: '{n} 分钟前',
      timeHours: '{n} 小时前',
      timeDays: '{n} 天前',
      badgeArchived: '已归档',
      badgePinned: '已置顶',
      badgeLive: '运行中',
      badgeLoaded: '已加载',
      actionArchive: '归档',
      actionUnarchive: '取消归档',
      actionDelete: '彻底删除',
      migrate: '会话迁移',
      migrateTitle: '会话记录',
      openStorageFolder: '打开会话存放文件夹（{path}）',
      migrateHint: '勾选要导出的会话，点击“确定导出”后打开 Windows 文件夹选择器；选中目标文件夹后，将所选会话文件复制一份过去（原会话保留）。',
      migrateSelected: '已选 {n} 个',
      migrateConfirm: '确定导出',
      migratePicking: '请在 Windows 窗口中选择目标文件夹…',
      migrateExporting: '正在复制会话文件…',
      migrateCanceled: '已取消选择目标文件夹',
      migrateSuccess: '已导出 {n} 个会话到 {path}',
      migrateAddress: '存储地址：{path}',
      migrateSearchPlaceholder: '搜索会话名称或存储地址…',
      selectAllCurrent: '全选当前结果',
      clearSelection: '清空选择',
      batchArchive: '批量归档',
      batchUnarchive: '批量取消归档',
      batchStopTitle: '部分会话正在运行',
      batchStopLead: '选中的会话中有 {n} 个正在运行。归档会先停止它们（与左侧栏归档行为一致），是否继续？',
      batchStopWarn: '已成功归档的会话不受影响；取消则这些运行中的会话保持未归档。',
      batchStopConfirm: '停止并归档',
      batchStopCancel: '取消',
      batchArchived: '已归档 {n} 个会话',
      batchUnarchived: '已取消归档 {n} 个会话',
      batchPartial: '成功 {done} 个，失败 {failed} 个：{message}',
      batchActivePending: '{n} 个运行中的会话未归档',
      batchCanceled: '已取消批量归档',
      import: '导入会话',
      importTitle: '导入会话',
      importHint: '仅支持当前 DSH 格式（v4）的单个会话日志文件（session.v4.jsonl / session.v4.jsonl.zstd），或只包含该文件的导出会话文件夹；不接受子代理、旧代格式或额外文件。文件导入时会自动按会话 ID 建文件夹对齐存储格式。',
      importPickFile: '选择会话文件…',
      importPickFolder: '选择会话文件夹…',
      importInspecting: '正在校验会话文件…',
      importImporting: '正在导入…',
      importSourceLabel: '来源',
      importTypeLabel: '类型',
      importSessionIdLabel: '会话 ID',
      importCwdLabel: '原工作区',
      importTargetLabel: '导入位置',
      importWorkspaceLabel: '工作区归属',
      importWorkspaceMatched: '将归入「{name}」',
      importWorkspaceNone: '未匹配到本机工作区（导入后为未分组）',
      importCwdNone: '（无 cwd）',
      importConfirm: '确认导入',
      importCancel: '取消',
      importKindFile: '会话日志文件',
      importKindFolder: '导出的会话文件夹',
      importNotice: '已导入会话',
      importNoticeGrouped: '已导入会话并归入工作区「{name}」',
      importNoticeUngrouped: '已导入会话（未分组）',
      importGroup: '群体导入…',
      groupImportTitle: '群体导入',
      groupImportHint: '进入目录后勾选或按住鼠标拖动框选多个文件/文件夹（可混合）；点击“检测所选”后整批校验，任一项不合规则整批拒绝，全部通过后才可导入。',
      importSingleBack: '单体导入',
      importInspectSelected: '检测所选（{n}）',
      importConfirmBatch: '确认导入 {n} 个',
      importReselect: '重新选择',
      importBatchValid: '{n} 项全部通过校验，可导入',
      importBrowsing: '正在读取目录…',
      importBrowserUp: '上级',
      importBrowserGo: '转到',
      importBrowserRefresh: '刷新',
      importBrowserSelectAll: '全选当前目录',
      importBrowserClear: '清空选择',
      importBrowserEmpty: '（空目录）',
      importBrowserFolder: '文件夹',
      importBrowserFile: '文件',
      importBrowserHint: '单击选择；按住鼠标拖动可连续框选多行；Shift 点击加选范围；双击文件夹进入。',
      importBatchNotice: '已导入 {n} 个会话',
      importBatchNoticeUngrouped: '已导入 {n} 个会话（{ungrouped} 个未分组）',
      selectSession: '选择会话「{title}」',
      close: '关闭',
      confirmTitle: '彻底删除会话',
      confirmLead: '即将永久删除以下会话的存储文件夹，此操作无法撤销：',
      confirmWarn1: '会话日志会被立即删除，不会进入回收站。',
      confirmWarn2: '若该会话正在被查看或使用，请先切换到其他会话，否则相关界面可能无法正常打开它。',
      confirmCheck: '我已了解此操作不可撤销',
      confirmCancel: '取消',
      confirmDelete: '永久删除',
      archiveStopTitle: '会话正在运行',
      archiveStopLead: '「{title}」当前有正在运行的工作。归档会先停止它（与左侧栏的归档行为一致），是否继续？',
      archiveStopWarn: '归档后该会话会从侧栏默认视图中消失，可在「已归档」区域点击「取消归档」恢复。',
      archiveStopConfirm: '停止并归档',
      archiveStopCancel: '取消',
      noticeArchived: '已归档「{title}」',
      noticeUnarchived: '已取消归档「{title}」',
      noticeDeleted: '已彻底删除「{title}」',
      loadError: '无法读取会话列表：{message}',
      retry: '重试',
      loading: '正在读取会话…',
      empty: '没有匹配的会话',
      tooltip: '管理会话记录（归档 / 迁移 / 删除）',
      busy: '处理中…',
      footerHint: '“归档/取消归档”与左侧栏原生归档一致；“会话迁移”只复制会话文件，不移动或删除原会话；“彻底删除”会永久移除会话存储文件夹，不可恢复。',
      idLabel: '会话 ID',
      sessionIdText: '会话 ID：{id}',
      storageLocation: '存储：{path}',
      confirmId: '会话 ID：{id}',
      archivedNote: '该会话当前处于归档状态。',
      revealTitle: '管理会话记录',
      bytesUnit: ' B',
      kb: ' KB',
      mb: ' MB',
      gb: ' GB',
    };

    const en = {
      title: 'Session Manager',
      manageLabel: 'Sessions',
      subtitle: '{total} sessions · {active} unarchived · {archived} archived · {size}',
      back: 'Back to chat',
      refresh: 'Refresh',
      storageFolder: 'Session storage folder',
      searchPlaceholder: 'Search title, path or session id…',
      groupActive: 'Unarchived',
      groupArchived: 'Archived',
      groupEmpty: '(none)',
      untitled: 'Untitled session',
      noCwd: 'No workspace',
      created: 'Created {time}',
      size: 'Size {size}',
      lastUsedTemplate: ' ({time})',
      timeJustNow: 'just now',
      timeMinutes: '{n} min ago',
      timeHours: '{n} h ago',
      timeDays: '{n} d ago',
      badgeArchived: 'Archived',
      badgePinned: 'Pinned',
      badgeLive: 'Running',
      badgeLoaded: 'Loaded',
      actionArchive: 'Archive',
      actionUnarchive: 'Unarchive',
      actionDelete: 'Delete',
      migrate: 'Migrate sessions',
      migrateTitle: 'Session records',
      openStorageFolder: 'Open session storage folder ({path})',
      migrateHint: 'Select sessions to export, then choose Export to open the Windows folder picker. The chosen folder receives a copy of each selected session (originals are kept).',
      migrateSelected: '{n} selected',
      migrateConfirm: 'Export',
      migratePicking: 'Choose a target folder in the Windows window…',
      migrateExporting: 'Copying session files…',
      migrateCanceled: 'Folder selection canceled',
      migrateSuccess: 'Exported {n} session(s) to {path}',
      migrateAddress: 'Storage path: {path}',
      migrateSearchPlaceholder: 'Search session name or storage path…',
      selectAllCurrent: 'Select all current results',
      clearSelection: 'Clear selection',
      batchArchive: 'Archive selected',
      batchUnarchive: 'Unarchive selected',
      batchStopTitle: 'Some sessions are running',
      batchStopLead: '{n} of the selected sessions are running. Archiving will stop them first (same as the sidebar archive behavior). Continue?',
      batchStopWarn: 'Sessions already archived are kept; canceling leaves the running ones unarchived.',
      batchStopConfirm: 'Stop and archive',
      batchStopCancel: 'Cancel',
      batchArchived: 'Archived {n} session(s)',
      batchUnarchived: 'Unarchived {n} session(s)',
      batchPartial: '{done} succeeded, {failed} failed: {message}',
      batchActivePending: '{n} running session(s) were not archived',
      batchCanceled: 'Batch archive canceled',
      import: 'Import sessions',
      importTitle: 'Import a session',
      importHint: 'Only a single current-format (v4) session log file (session.v4.jsonl / session.v4.jsonl.zstd) or an exported folder containing exactly that file is accepted. Subagent sessions, older format generations, and extra files are rejected. Importing a bare file wraps it in a session-id folder.',
      importPickFile: 'Choose session file…',
      importPickFolder: 'Choose session folder…',
      importInspecting: 'Validating session file…',
      importImporting: 'Importing…',
      importSourceLabel: 'Source',
      importTypeLabel: 'Type',
      importSessionIdLabel: 'Session id',
      importCwdLabel: 'Original workspace',
      importTargetLabel: 'Destination',
      importWorkspaceLabel: 'Workspace',
      importWorkspaceMatched: 'Will be grouped under “{name}”',
      importWorkspaceNone: 'No matching workspace on this machine (imported as ungrouped)',
      importCwdNone: '(no cwd)',
      importConfirm: 'Import',
      importCancel: 'Cancel',
      importKindFile: 'Session log file',
      importKindFolder: 'Exported session folder',
      importNotice: 'Session imported',
      importNoticeGrouped: 'Session imported and grouped under workspace “{name}”',
      importNoticeUngrouped: 'Session imported (ungrouped)',
      importGroup: 'Group import…',
      groupImportTitle: 'Group import',
      groupImportHint: 'Inside a folder, tick or drag across rows to select multiple files/folders (mixed allowed). Click “Validate selected” to check the whole batch: any invalid item rejects the entire batch; import happens only after everything passes.',
      importSingleBack: 'Single import',
      importInspectSelected: 'Validate selected ({n})',
      importConfirmBatch: 'Import {n}',
      importReselect: 'Reselect',
      importBatchValid: '{n} item(s) passed validation and are ready to import',
      importBrowsing: 'Reading folder…',
      importBrowserUp: 'Up',
      importBrowserGo: 'Go',
      importBrowserRefresh: 'Refresh',
      importBrowserSelectAll: 'Select all in folder',
      importBrowserClear: 'Clear selection',
      importBrowserEmpty: '(empty folder)',
      importBrowserFolder: 'Folder',
      importBrowserFile: 'File',
      importBrowserHint: 'Click to select; drag across rows to select a range; Shift-click to add a range; double-click a folder to enter it.',
      importBatchNotice: 'Imported {n} session(s)',
      importBatchNoticeUngrouped: 'Imported {n} session(s) ({ungrouped} ungrouped)',
      selectSession: 'Select session “{title}”',
      close: 'Close',
      confirmTitle: 'Permanently delete session',
      confirmLead: 'This permanently deletes the session storage folder below. It cannot be undone:',
      confirmWarn1: 'Session log files are removed immediately and do not go to the recycle bin.',
      confirmWarn2: 'If the session is open elsewhere, switch away from it first; views still holding it may fail to open it.',
      confirmCheck: 'I understand this cannot be undone',
      confirmCancel: 'Cancel',
      confirmDelete: 'Delete permanently',
      archiveStopTitle: 'Session is running',
      archiveStopLead: '“{title}” has running work. Archiving will stop it first (same as the sidebar archive action). Continue?',
      archiveStopWarn: 'After archiving, the session disappears from the sidebar default view; use “Unarchive” in the Archived section to restore it.',
      archiveStopConfirm: 'Stop and archive',
      archiveStopCancel: 'Cancel',
      noticeArchived: 'Archived “{title}”',
      noticeUnarchived: 'Unarchived “{title}”',
      noticeDeleted: 'Permanently deleted “{title}”',
      loadError: 'Could not read sessions: {message}',
      retry: 'Retry',
      loading: 'Reading sessions…',
      empty: 'No matching sessions',
      tooltip: 'Manage session records (archive / migrate / delete)',
      busy: 'Working…',
      footerHint: '“Archive/Unarchive” changes the same state as the sidebar archive action. “Migrate” only copies session files and leaves originals in place. “Delete” permanently removes the storage folder.',
      idLabel: 'Session id',
      sessionIdText: 'Session: {id}',
      storageLocation: 'Storage: {path}',
      confirmId: 'Session id: {id}',
      archivedNote: 'This session is currently archived.',
      revealTitle: 'Manage session records',
      bytesUnit: ' B',
      kb: ' KB',
      mb: ' MB',
      gb: ' GB',
    };

    /** All page styles. Color comes only from host theme tokens; layout uses literal px. */
    const CSS = `
.dsm-hbtn{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;cursor:pointer;white-space:nowrap;flex:none}
.dsm-hbtn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsm-hbtn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsm-hbtn[data-active=true]{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.dsm-hbtn-label{font-size:13px}
@media (max-width:1100px){.dsm-hbtn-label{display:none}}
.dsm-root{position:relative;display:flex;flex-direction:column;flex:1 1 auto;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;overflow:hidden}
.dsm-topbar{display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:none;flex-wrap:wrap}
.dsm-heading{display:flex;flex-direction:column;gap:2px;min-width:0;margin-inline-end:auto}
.dsm-title{font-size:16px;font-weight:600;line-height:1.3}
.dsm-sub{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsm-storage{display:flex;align-items:baseline;gap:6px;min-width:0;max-width:min(720px,72vw);font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dsm-storage-label{flex:none}
.dsm-storage-path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;user-select:text}
.dsm-toolbar{display:flex;align-items:center;gap:8px;padding:10px 20px;flex-wrap:wrap;flex:none}
.dsm-search{flex:1 1 240px;min-width:160px;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.dsm-search:focus{border-color:var(--dsw-alias-brand-primary)}
.dsm-search::placeholder{color:var(--dsw-alias-label-secondary)}
.dsm-btn{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:1;cursor:pointer;white-space:nowrap;flex:none}
.dsm-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.dsm-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsm-btn:disabled{opacity:.55;cursor:default}
.dsm-btn-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:#fff}
.dsm-btn-primary:hover{filter:brightness(1.05)}
.dsm-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}
.dsm-btn-danger:hover{background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent)}
.dsm-btn-danger-solid{background:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary);color:#fff}
.dsm-btn-ghost{border-color:transparent;background:transparent}
.dsm-btn-ghost:hover{background:var(--dsw-alias-bg-layer-2)}
.dsm-icon{flex:none;display:block}
.dsm-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding:6px 20px 24px}
.dsm-group{margin-top:14px}
.dsm-group-head{display:flex;align-items:center;gap:8px;padding:4px 0;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);position:sticky;top:0;background:var(--dsw-alias-bg-base);z-index:1}
.dsm-count{flex:none;color:var(--dsw-alias-label-secondary);font-weight:400}
.dsm-row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;border:1px solid transparent;margin-top:2px}
.dsm-row:hover{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l1)}
.dsm-row-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:4px}
.dsm-session-title{font-size:13px;font-weight:500;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-lastused{margin-inline-start:6px;font-size:11.5px;font-weight:400;color:var(--dsw-alias-label-secondary);opacity:.55;white-space:nowrap}
.dsm-group-empty{padding:6px 2px 10px;font-size:12px;color:var(--dsw-alias-label-secondary);opacity:.7}
.dsm-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dsm-mono{font-family:var(--dsh-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);font-size:11.5px}
.dsm-badge{display:inline-flex;align-items:center;gap:5px;height:20px;padding:0 7px;border-radius:6px;font-size:11px;font-weight:600;line-height:1;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsm-badge::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor;flex:none;opacity:.9}
.dsm-badge-archived{color:var(--dsw-alias-state-idle-primary);background:color-mix(in srgb, var(--dsw-alias-state-idle-primary) 16%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-state-idle-primary) 60%, transparent)}
.dsm-badge-pinned{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent)}
.dsm-badge-live{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 18%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 60%, transparent)}
.dsm-badge-loaded{color:var(--dsw-alias-label-secondary);background:color-mix(in srgb, var(--dsw-alias-label-secondary) 14%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-label-secondary) 50%, transparent)}
.dsm-path{overflow-wrap:anywhere;word-break:break-all}
.dsm-actions{display:flex;align-items:center;gap:6px;flex:none;flex-wrap:wrap;justify-content:flex-end}
.dsm-empty{padding:48px 20px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:13px}
.dsm-error{margin:16px 20px;padding:12px 14px;border-radius:10px;border:1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent);color:var(--dsw-alias-state-error-primary);font-size:13px;display:flex;align-items:center;gap:12px;justify-content:space-between}
.dsm-banner{margin:10px 20px 0;padding:9px 12px;border-radius:8px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}
.dsm-notice{margin:10px 20px 0;padding:9px 12px;border-radius:8px;font-size:12.5px;line-height:1.45;display:flex;align-items:center;gap:10px}
.dsm-notice-ok{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent);border:1px solid color-mix(in srgb, var(--dsw-alias-state-success-primary) 40%, transparent)}
.dsm-notice-error{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);border:1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent)}
.dsm-footer{padding:10px 20px 16px;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary);border-top:1px solid var(--dsw-alias-border-l1);flex:none}
.dsm-modal-backdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.42)}
.dsm-modal{width:min(520px,100%);max-height:86vh;overflow:auto;border-radius:14px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 18px 60px rgba(0,0,0,.32);padding:18px 20px}
.dsm-modal-title{font-size:15px;font-weight:600;margin-bottom:10px;display:flex;align-items:center;gap:8px}
.dsm-modal-lead{font-size:13px;line-height:1.55;margin-bottom:10px}
.dsm-modal-box{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:10px 12px;display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
.dsm-modal-warn{font-size:12.5px;line-height:1.55;color:var(--dsw-alias-state-warn-primary);margin-bottom:12px}
.dsm-modal-check{display:flex;align-items:flex-start;gap:8px;font-size:13px;line-height:1.45;margin-bottom:16px;cursor:pointer}
.dsm-modal-check input{margin-top:2px;accent-color:var(--dsw-alias-state-error-primary)}
.dsm-modal-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.dsm-notice-info{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}
.dsm-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;flex:none}
.dsm-iconbtn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dsm-iconbtn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsm-iconbtn:disabled{opacity:.55;cursor:default}
.dsm-migrate-backdrop{z-index:1100}
.dsm-migrate{width:min(880px,100%);max-height:88vh;display:flex;flex-direction:column;overflow:hidden;border-radius:14px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:0 18px 60px rgba(0,0,0,.32)}
.dsm-migrate-head{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--dsw-alias-border-l1);flex-wrap:wrap;flex:none}
.dsm-migrate-title{font-size:16px;font-weight:600;margin-inline-end:auto}
.dsm-migrate-toolbar{display:flex;align-items:center;gap:8px;padding:10px 18px 0;flex:none;flex-wrap:wrap}
.dsm-migrate-body{flex:1 1 auto;min-height:0;overflow:auto;padding:4px 18px 12px}
.dsm-migrate-hint{padding:10px 0 2px;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.dsm-migrate .dsm-group-head{background:var(--dsw-alias-bg-overlay)}
.dsm-migrate-row{display:flex;align-items:center;gap:12px;padding:9px 10px;border-radius:9px;border:1px solid transparent;margin-top:2px}
.dsm-migrate-row:hover{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l1)}
.dsm-migrate-row[data-checked=true]{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent)}
.dsm-migrate-row[data-busy=true]{opacity:.6;pointer-events:none}
.dsm-check{width:16px;height:16px;flex:none;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.dsm-migrate-notice{padding:0 18px 10px;flex:none}
.dsm-migrate-notice .dsm-notice{margin:0;overflow-wrap:anywhere}
.dsm-migrate-foot{display:flex;align-items:center;gap:10px;padding:12px 18px;border-top:1px solid var(--dsw-alias-border-l1);flex:none;flex-wrap:wrap}
.dsm-migrate-status{font-size:12px;color:var(--dsw-alias-label-secondary);margin-inline-end:auto;min-width:0;flex:1 1 120px}
.dsm-batch-info{font-size:12px;color:var(--dsw-alias-label-secondary);white-space:nowrap}
.dsm-import-modal{width:min(700px,100%)}
.dsm-import-hint{font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);margin-bottom:12px}
.dsm-import-picks{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.dsm-import-preview{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);padding:10px 12px;display:flex;flex-direction:column;gap:7px;margin-bottom:12px}
.dsm-import-row{display:flex;gap:10px;font-size:12.5px;line-height:1.45}
.dsm-import-label{flex:none;min-width:78px;color:var(--dsw-alias-label-secondary)}
.dsm-import-value{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;user-select:text}
.dsm-import-value.dsm-mono{font-size:11.5px}
.dsm-import-modal .dsm-notice{margin:0 0 10px}
.dsm-group-modal{width:min(880px,100%)}
.dsm-group-modal .dsm-notice{margin:0 0 10px;overflow-wrap:anywhere}
.dsm-browser-nav{display:flex;gap:6px;align-items:center;margin-bottom:8px;flex-wrap:wrap}
.dsm-browser-pathinput{flex:1 1 260px;min-width:160px}
.dsm-browser-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.dsm-browser-hint{font-size:12px;color:var(--dsw-alias-label-secondary);margin-inline-end:auto;flex:1 1 220px;line-height:1.45}
.dsm-browser-list{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);max-height:280px;overflow:auto;user-select:none}
.dsm-browser-row{display:flex;align-items:center;gap:8px;padding:6px 9px;font-size:13px;cursor:default}
.dsm-browser-row:hover{background:var(--dsw-alias-bg-layer-2)}
.dsm-browser-row[data-selected=true]{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent)}
.dsm-browser-icon{display:inline-flex;flex:none;color:var(--dsw-alias-label-secondary)}
.dsm-browser-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsm-browser-meta{flex:none;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dsm-browser-summary{max-height:170px;overflow:auto}
.dsm-browser-status{display:flex;align-items:center;gap:8px;margin:10px 0 0;flex:none}
.dsm-browser-status .dsm-migrate-status{flex:1 1 auto}
.dsm-group-empty{padding:18px;display:flex;gap:8px;align-items:center;justify-content:center;font-size:12.5px;color:var(--dsw-alias-label-secondary)}
.dsm-spin{display:inline-block;width:12px;height:12px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:dsm-spin .7s linear infinite;vertical-align:-2px;margin-inline-end:6px}
@keyframes dsm-spin{to{transform:rotate(360deg)}}
.dsm-row[data-busy=true]{opacity:.6;pointer-events:none}
`;

    /** Small inline icons. */
    const ICONS = {
      manager: 'M4 7h16M4 12h16M4 17h10',
      import: 'M12 21V10M8 14l4 4 4-4M5 6h14',
      file: 'M6 3h8l4 4v14H6zM14 3v4h4',
      migrate: 'M12 3v11M8 7l4-4 4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6',
      folder: 'M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7z',
      archive: 'M4 6h16M6 6v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M10 11h4',
      unarchive: 'M4 6h16M6 6v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M12 16v-6M9 13l3-3 3 3',
      trash: 'M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M10 11v6M14 11v6',
      refresh: 'M20 11a8 8 0 1 0-2 5.3M20 5v6h-6',
      back: 'M15 5l-7 7 7 7M8 12h12',
      close: 'M6 6l12 12M18 6L6 18',
      warning: 'M12 4l9 16H3L12 4zM12 10v4M12 17v.5',
    };

    /**
     * One stroked SVG icon.
     * @param name - key in ICONS.
     * @param size - square edge in px.
     */
    function Icon({ name, size = 16 }) {
      const path = ICONS[name] ?? ICONS.manager;
      return h('svg', {
        className: 'dsm-icon',
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, h('path', { d: path }));
    }

    /** Capability/notice flags shared with the Client API surface. */
    function clientApi() {
      /**
       * @param path - route suffix after the API base.
       * @param options - fetch options plus an already-serialized body object.
       */
      async function request(path, options) {
        const init = { method: options?.method ?? 'GET', headers: { accept: 'application/json' }, cache: 'no-store' };
        if (options?.body !== undefined) {
          init.headers['content-type'] = 'application/json';
          init.body = JSON.stringify(options.body);
        }
        let response;
        try {
          response = await fetch(`${API_BASE}${path}`, init);
        } catch {
          throw new Error('网络错误');
        }
        let payload;
        try {
          payload = await response.json();
        } catch {
          payload = {};
        }
        if (!response.ok || payload?.ok === false) {
          const message = typeof payload?.message === 'string' && payload.message.length > 0 ? payload.message : `请求失败（HTTP ${response.status}）`;
          const error = new Error(message);
          error.code = payload?.code;
          error.status = response.status;
          throw error;
        }
        return payload;
      }
      return {
        list: () => request('/list'),
        archive: (sessionId, stopActivity) => request('/archive', { method: 'POST', body: { sessionId, stopActivity: stopActivity === true } }),
        unarchive: (sessionId) => request('/unarchive', { method: 'POST', body: { sessionId } }),
        openFolder: () => request('/open-folder', { method: 'POST', body: {} }),
        pickFolder: (purpose) => request('/pick-folder', { method: 'POST', body: { purpose: purpose === 'import' ? 'import' : 'export' } }),
        pickFile: () => request('/pick-file', { method: 'POST', body: {} }),
        exportSessions: (sessionIds, targetDir) => request('/export', { method: 'POST', body: { sessionIds, targetDir } }),
        inspectImport: (path) => request('/import/inspect', { method: 'POST', body: { path } }),
        importSession: (path) => request('/import', { method: 'POST', body: { path } }),
        browse: (path) => request('/browse', { method: 'POST', body: { path } }),
        inspectImportBatch: (paths) => request('/import/inspect-batch', { method: 'POST', body: { paths } }),
        importSessionBatch: (paths) => request('/import-batch', { method: 'POST', body: { paths } }),
        remove: (sessionId) => request('/delete', { method: 'POST', body: { sessionId, confirm: true } }),
      };
    }

    /** Human byte size. */
    function formatBytes(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '0 B';
      if (value < 1024) return `${Math.round(value)} B`;
      if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
      if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
      return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }

    /** Locale-aware absolute date/time. */
    function formatDate(value) {
      if (typeof value !== 'number' || value <= 0) return '—';
      try {
        return new Date(value).toLocaleString();
      } catch {
        return new Date(value).toISOString();
      }
    }

    /** Short absolute date for sessions whose last use is over a week ago. */
    function formatDateShort(value) {
      if (typeof value !== 'number' || value <= 0) return '—';
      try {
        return new Date(value).toLocaleDateString();
      } catch {
        return new Date(value).toISOString().slice(0, 10);
      }
    }

    /** Human-readable "last used" text; the caller wraps it in the locale's brackets. */
    function formatRelative(value, t) {
      if (typeof value !== 'number' || value <= 0) return '—';
      const diff = Date.now() - value;
      if (diff <= 60 * 1000) return t('timeJustNow');
      if (diff < 60 * 60 * 1000) return fill(t('timeMinutes'), { n: Math.max(1, Math.floor(diff / 60000)) });
      if (diff < 24 * 60 * 60 * 1000) return fill(t('timeHours'), { n: Math.floor(diff / 3600000) });
      if (diff < 7 * 24 * 60 * 60 * 1000) return fill(t('timeDays'), { n: Math.floor(diff / 86400000) });
      return formatDateShort(value);
    }

    /** Fill `{name}` placeholders. */
    function fill(template, values) {
      return String(template).replace(/\{(\w+)\}/g, (match, key) => (values[key] === undefined ? match : String(values[key])));
    }

    /**
     * Group rows into the three display sections, newest-used first inside each.
     * A live workspace-archive set (from the shell hook) overrides the fetched flag, so
     * archive changes made from the sidebar's native control show up immediately.
     * @param sessions - rows from the list API.
     * @param query - case-insensitive title/path/id filter.
     * @param archivedSet - live archive ids, or null when the shell hook is unavailable.
     */
    function groupRows(sessions, query, archivedSet) {
      const needle = query.trim().toLowerCase();
      const match = (row) => {
        if (needle.length === 0) return true;
        return [row.title, row.dir, row.cwd, row.sessionId].some((value) => typeof value === 'string' && value.toLowerCase().includes(needle));
      };
      const rows = sessions.filter(match).map((row) => ({
        ...row,
        archived: archivedSet === null ? row.archived === true : archivedSet.has(row.sessionId),
      }));
      const byLastUsed = (left, right) => (right.lastUsedAt ?? 0) - (left.lastUsedAt ?? 0);
      return {
        active: rows.filter((row) => !row.archived).sort(byLastUsed),
        archived: rows.filter((row) => row.archived).sort(byLastUsed),
      };
    }

    /** One badge chip. */
    function Badge({ className, children }) {
      return h('span', { className: `dsm-badge ${className ?? ''}` }, children);
    }

    /** The top-bar launch button rendered into `conversation.header.leading`. */
    function TopBarButton() {
      return h(React.Fragment, null,
        h('style', { key: 'dsm-style' }, CSS),
        h('button', {
          type: 'button',
          className: 'dsm-hbtn',
          title: ctxLocaleRef.current('tooltip'),
          'aria-label': ctxLocaleRef.current('tooltip'),
          onClick: () => ctxRef.current.layout.selectPanel('session-manager'),
        },
        h(Icon, { name: 'manager', size: 16 }),
        h('span', { className: 'dsm-hbtn-label' }, ctxLocaleRef.current('manageLabel'))));
    }

    /**
     * A tiny indirection so the component closures see the live translate function after
     * locale changes without re-registering slot entries.
     */
    let ctxRef = { current: null };
    let ctxLocaleRef = { current: (key) => key };
    let apiRef = { current: null };

    /** Confirmation dialog for permanent deletion. */
    function DeleteDialog({ session, t, busy, onCancel, onConfirm }) {
      const [confirmed, setConfirmed] = useState(false);
      const cancelRef = useRef(null);
      const latest = useRef({ busy, onCancel });
      latest.current = { busy, onCancel };
      const title = session.title ?? t('untitled');
      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && !latest.current.busy) {
            event.preventDefault();
            latest.current.onCancel();
          }
        };
        document.addEventListener('keydown', onKeyDown, true);
        cancelRef.current?.focus?.();
        return () => document.removeEventListener('keydown', onKeyDown, true);
      }, []);
      return h('div', {
        className: 'dsm-modal-backdrop',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && !busy) onCancel();
        },
      },
      h('div', {
        className: 'dsm-modal',
        role: 'alertdialog',
        'aria-modal': 'true',
        'aria-label': t('confirmTitle'),
      },
      h('div', { className: 'dsm-modal-title' }, h(Icon, { name: 'warning', size: 18 }), t('confirmTitle')),
      h('div', { className: 'dsm-modal-lead' }, t('confirmLead')),
      h('div', { className: 'dsm-modal-box' },
        h('div', { className: 'dsm-session-title' }, title),
        h('div', { className: 'dsm-meta' },
          h('span', null, fill(t('size'), { size: formatBytes(session.sizeBytes) })))),
      h('div', { className: 'dsm-modal-warn' },
        h('div', null, `• ${t('confirmWarn1')}`),
        h('div', null, `• ${t('confirmWarn2')}`),
        session.archived !== true ? null : h('div', null, t('archivedNote'))),
      h('label', { className: 'dsm-modal-check' },
        h('input', {
          type: 'checkbox',
          checked: confirmed,
          disabled: busy,
          onChange: (event) => setConfirmed(event.currentTarget.checked),
        }),
        h('span', null, t('confirmCheck'))),
      h('div', { className: 'dsm-modal-actions' },
        h('button', {
          ref: cancelRef,
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: onCancel,
        }, t('confirmCancel')),
        h('button', {
          type: 'button',
          className: 'dsm-btn dsm-btn-danger-solid',
          disabled: busy || !confirmed,
          onClick: onConfirm,
        }, busy ? h(React.Fragment, null, h('span', { className: 'dsm-spin' }), t('busy')) : t('confirmDelete')))));
    }

    /** Confirmation dialog for archiving a session that still has running work. */
    function ArchiveStopDialog({ session, t, busy, onCancel, onConfirm }) {
      const cancelRef = useRef(null);
      const latest = useRef({ busy, onCancel });
      latest.current = { busy, onCancel };
      const title = session.title ?? t('untitled');
      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && !latest.current.busy) {
            event.preventDefault();
            latest.current.onCancel();
          }
        };
        document.addEventListener('keydown', onKeyDown, true);
        cancelRef.current?.focus?.();
        return () => document.removeEventListener('keydown', onKeyDown, true);
      }, []);
      return h('div', {
        className: 'dsm-modal-backdrop',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && !busy) onCancel();
        },
      },
      h('div', {
        className: 'dsm-modal',
        role: 'alertdialog',
        'aria-modal': 'true',
        'aria-label': t('archiveStopTitle'),
      },
      h('div', { className: 'dsm-modal-title' }, h(Icon, { name: 'warning', size: 18 }), t('archiveStopTitle')),
      h('div', { className: 'dsm-modal-lead' }, fill(t('archiveStopLead'), { title })),
      h('div', { className: 'dsm-modal-box' },
        h('div', { className: 'dsm-session-title' }, title)),
      h('div', { className: 'dsm-modal-warn' }, t('archiveStopWarn')),
      h('div', { className: 'dsm-modal-actions' },
        h('button', {
          ref: cancelRef,
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: onCancel,
        }, t('archiveStopCancel')),
        h('button', {
          type: 'button',
          className: 'dsm-btn dsm-btn-danger',
          disabled: busy,
          onClick: onConfirm,
        }, busy ? h(React.Fragment, null, h('span', { className: 'dsm-spin' }), t('busy')) : t('archiveStopConfirm')))));
    }

    /** Confirmation dialog for batch-archiving sessions that still have running work. */
    function BatchStopDialog({ count, t, busy, onCancel, onConfirm }) {
      const cancelRef = useRef(null);
      const latest = useRef({ busy, onCancel });
      latest.current = { busy, onCancel };
      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && !latest.current.busy) {
            event.preventDefault();
            latest.current.onCancel();
          }
        };
        document.addEventListener('keydown', onKeyDown, true);
        cancelRef.current?.focus?.();
        return () => document.removeEventListener('keydown', onKeyDown, true);
      }, []);
      return h('div', {
        className: 'dsm-modal-backdrop',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && !busy) onCancel();
        },
      },
      h('div', {
        className: 'dsm-modal',
        role: 'alertdialog',
        'aria-modal': 'true',
        'aria-label': t('batchStopTitle'),
      },
      h('div', { className: 'dsm-modal-title' }, h(Icon, { name: 'warning', size: 18 }), t('batchStopTitle')),
      h('div', { className: 'dsm-modal-lead' }, fill(t('batchStopLead'), { n: count })),
      h('div', { className: 'dsm-modal-warn' }, t('batchStopWarn')),
      h('div', { className: 'dsm-modal-actions' },
        h('button', {
          ref: cancelRef,
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: onCancel,
        }, t('batchStopCancel')),
        h('button', {
          type: 'button',
          className: 'dsm-btn dsm-btn-danger',
          disabled: busy,
          onClick: onConfirm,
        }, busy ? h(React.Fragment, null, h('span', { className: 'dsm-spin' }), t('busy')) : t('batchStopConfirm')))));
    }

    /** One session row. */
    function SessionRow({ row, t, busy, selected, onSelect, onArchive, onUnarchive, onDelete }) {
      const title = row.title ?? t('untitled');
      const actions = [];
      if (row.archived) {
        actions.push(h('button', {
          key: 'unarchive',
          type: 'button',
          className: 'dsm-btn dsm-btn-ghost',
          title: t('actionUnarchive'),
          onClick: () => onUnarchive(row),
        }, h(Icon, { name: 'unarchive', size: 14 }), t('actionUnarchive')));
      } else {
        actions.push(h('button', {
          key: 'archive',
          type: 'button',
          className: 'dsm-btn dsm-btn-ghost',
          title: t('actionArchive'),
          onClick: () => onArchive(row),
        }, h(Icon, { name: 'archive', size: 14 }), t('actionArchive')));
      }
      if (row.canDelete) {
        actions.push(h('button', {
          key: 'delete',
          type: 'button',
          className: 'dsm-btn dsm-btn-ghost dsm-btn-danger',
          title: t('actionDelete'),
          onClick: () => onDelete(row),
        }, h(Icon, { name: 'trash', size: 14 }), t('actionDelete')));
      }
      return h('div', { className: 'dsm-row', 'data-busy': busy ? 'true' : 'false' },
        h('input', {
          type: 'checkbox',
          className: 'dsm-check',
          checked: selected === true,
          disabled: busy,
          'aria-label': fill(t('selectSession'), { title }),
          onChange: () => onSelect(),
        }),
        h('div', { className: 'dsm-row-main' },
          h('div', { className: 'dsm-session-title', title },
            h('span', null, title),
            h('span', { className: 'dsm-lastused', title: formatDate(row.lastUsedAt) }, fill(t('lastUsedTemplate'), { time: formatRelative(row.lastUsedAt, t) }))),
          h('div', { className: 'dsm-meta' },
            h('span', null, fill(t('created'), { time: formatDate(row.createdAt) })),
            h('span', null, fill(t('size'), { size: formatBytes(row.sizeBytes) })),
            row.archived ? h(Badge, { key: 'a', className: 'dsm-badge-archived' }, t('badgeArchived')) : null,
            row.pinned ? h(Badge, { key: 'p', className: 'dsm-badge-pinned' }, t('badgePinned')) : null,
            row.running
              ? h(Badge, { key: 'l', className: 'dsm-badge-live' }, t('badgeLive'))
              : row.live
                ? h(Badge, { key: 'ld', className: 'dsm-badge-loaded' }, t('badgeLoaded'))
                : null)),
        actions.length === 0 ? null : h('div', { className: 'dsm-actions' }, actions));
    }

    /**
     * Migration/export modal: the same grouped, newest-first sections as the page,
     * reduced to each session's title + storage path, with a checkbox per row.
     */
    function MigrateDialog({ sessions, archivedSet, root, t, onClose }) {
      const [selected, setSelected] = useState(() => new Set());
      const [query, setQuery] = useState('');
      const [busy, setBusy] = useState(false);
      const [stage, setStage] = useState(null);
      const [notice, setNotice] = useState(null);
      const closeRef = useRef(null);
      const latest = useRef({ busy, onClose });
      latest.current = { busy, onClose };
      const grouped = useMemo(() => groupRows(sessions, query, archivedSet), [sessions, archivedSet, query]);

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          if (latest.current.busy) return;
          event.preventDefault();
          event.stopPropagation();
          latest.current.onClose();
        };
        document.addEventListener('keydown', onKeyDown, true);
        closeRef.current?.focus?.();
        return () => document.removeEventListener('keydown', onKeyDown, true);
      }, []);

      const toggle = (id) => {
        setSelected((current) => {
          const next = new Set(current);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      };

      const openFolder = async () => {
        try {
          await apiRef.current.openFolder();
        } catch (openError) {
          setNotice({ kind: 'error', text: openError instanceof Error ? openError.message : String(openError) });
        }
      };

      const doExport = async () => {
        if (busy || selected.size === 0) return;
        const ids = [...selected];
        setBusy(true);
        setStage('picking');
        setNotice(null);
        try {
          const picked = await apiRef.current.pickFolder();
          if (!picked || picked.canceled) {
            setStage(null);
            setNotice({ kind: 'info', text: t('migrateCanceled') });
            return;
          }
          setStage('exporting');
          const result = await apiRef.current.exportSessions(ids, picked.path);
          setSelected(new Set());
          setStage(null);
          setNotice({ kind: 'ok', text: fill(t('migrateSuccess'), { n: result.count ?? ids.length, path: result.targetDir ?? picked.path }) });
        } catch (exportError) {
          setStage(null);
          setNotice({ kind: 'error', text: exportError instanceof Error ? exportError.message : String(exportError) });
        } finally {
          setBusy(false);
        }
      };

      const sections = [
        { key: 'active', label: t('groupActive'), rows: grouped.active },
        { key: 'archived', label: t('groupArchived'), rows: grouped.archived },
      ];
      const busyText = stage === 'exporting' ? t('migrateExporting') : t('migratePicking');
      const visibleIds = [...grouped.active, ...grouped.archived]
        .filter((row) => typeof row.dir === 'string' && row.dir.length > 0)
        .map((row) => row.sessionId);

      return h('div', {
        className: 'dsm-modal-backdrop dsm-migrate-backdrop',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && !busy) onClose();
        },
      },
      h('div', {
        className: 'dsm-migrate',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('migrateTitle'),
      },
      h('div', { className: 'dsm-migrate-head' },
        h('div', { className: 'dsm-migrate-title' }, t('migrateTitle')),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          title: root || undefined,
          onClick: openFolder,
        }, h(Icon, { name: 'folder', size: 14 }), fill(t('openStorageFolder'), { path: root || '—' })),
        h('button', {
          ref: closeRef,
          type: 'button',
          className: 'dsm-iconbtn',
          title: t('close'),
          'aria-label': t('close'),
          disabled: busy,
          onClick: onClose,
        }, h(Icon, { name: 'close', size: 16 }))),
      h('div', { className: 'dsm-migrate-toolbar' },
        h('input', {
          className: 'dsm-search',
          type: 'search',
          value: query,
          placeholder: t('migrateSearchPlaceholder'),
          'aria-label': t('migrateSearchPlaceholder'),
          onChange: (event) => setQuery(event.currentTarget.value),
        }),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy || visibleIds.length === 0,
          onClick: () => setSelected((current) => new Set([...current, ...visibleIds])),
        }, t('selectAllCurrent')),
        selected.size > 0 ? h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: () => setSelected(new Set()),
        }, t('clearSelection')) : null),
      h('div', { className: 'dsm-migrate-body' },
        h('div', { className: 'dsm-migrate-hint' }, t('migrateHint')),
        sections.map((section) => h('section', { className: 'dsm-group', key: `m:${section.key}` },
          h('div', { className: 'dsm-group-head' },
            h('span', null, section.label),
            h('span', { className: 'dsm-count' }, String(section.rows.length))),
          section.rows.length === 0
            ? h('div', { className: 'dsm-group-empty', key: 'empty' }, t('groupEmpty'))
            : section.rows.map((row) => {
              const title = row.title ?? t('untitled');
              const checked = selected.has(row.sessionId);
              const canSelect = typeof row.dir === 'string' && row.dir.length > 0;
              return h('div', {
                key: row.sessionId,
                className: 'dsm-migrate-row',
                'data-checked': checked ? 'true' : 'false',
                'data-busy': busy ? 'true' : 'false',
              },
              h('div', { className: 'dsm-row-main' },
                h('div', { className: 'dsm-session-title', title }, title),
                h('div', { className: 'dsm-meta' },
                  h('span', { className: 'dsm-mono dsm-path', title: row.dir ?? '' }, fill(t('migrateAddress'), { path: row.dir ?? '—' })))),
              h('input', {
                type: 'checkbox',
                className: 'dsm-check',
                checked,
                disabled: busy || !canSelect,
                'aria-label': fill(t('selectSession'), { title }),
                onChange: () => toggle(row.sessionId),
              }));
            })))),
      notice === null ? null : h('div', { className: 'dsm-migrate-notice' },
        h('div', {
          className: `dsm-notice ${notice.kind === 'ok' ? 'dsm-notice-ok' : notice.kind === 'info' ? 'dsm-notice-info' : 'dsm-notice-error'}`,
        }, notice.text)),
      h('div', { className: 'dsm-migrate-foot' },
        h('div', { className: 'dsm-migrate-status' },
          busy ? h(React.Fragment, null, h('span', { className: 'dsm-spin' }), busyText) : fill(t('migrateSelected'), { n: selected.size })),
        h('button', { type: 'button', className: 'dsm-btn', disabled: busy, onClick: onClose }, t('confirmCancel')),
        h('button', {
          type: 'button',
          className: 'dsm-btn dsm-btn-primary',
          disabled: busy || selected.size === 0,
          onClick: doExport,
        }, t('migrateConfirm')))));
    }

    /** Strict import dialog: pick one v4 session file or exported session folder, validate, then import. */
    function ImportDialog({ t, onClose, onImported, onGroupImport }) {
      const [busy, setBusy] = useState(false);
      const [stage, setStage] = useState(null);
      const [source, setSource] = useState(null);
      const [info, setInfo] = useState(null);
      const [notice, setNotice] = useState(null);
      const closeRef = useRef(null);
      const latest = useRef({ busy, onClose });
      latest.current = { busy, onClose };

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          if (latest.current.busy) return;
          event.preventDefault();
          event.stopPropagation();
          latest.current.onClose();
        };
        document.addEventListener('keydown', onKeyDown, true);
        closeRef.current?.focus?.();
        return () => document.removeEventListener('keydown', onKeyDown, true);
      }, []);

      const inspectSource = async (path) => {
        setSource(path);
        setInfo(null);
        setNotice(null);
        setBusy(true);
        setStage('inspect');
        try {
          const next = await apiRef.current.inspectImport(path);
          setInfo(next);
          setBusy(false);
          setStage(null);
        } catch (error) {
          setNotice({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
          setBusy(false);
          setStage(null);
        }
      };

      const chooseFile = async () => {
        setNotice(null);
        try {
          const picked = await apiRef.current.pickFile();
          if (picked && !picked.canceled && typeof picked.path === 'string') await inspectSource(picked.path);
        } catch (error) {
          setNotice({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
        }
      };

      const chooseFolder = async () => {
        setNotice(null);
        try {
          const picked = await apiRef.current.pickFolder('import');
          if (picked && !picked.canceled && typeof picked.path === 'string') await inspectSource(picked.path);
        } catch (error) {
          setNotice({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
        }
      };

      const confirmImport = async () => {
        if (busy || info === null || source === null) return;
        setBusy(true);
        setStage('import');
        setNotice(null);
        try {
          const result = await apiRef.current.importSession(source);
          await onImported(result);
        } catch (error) {
          setNotice({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
          setBusy(false);
          setStage(null);
        }
      };

      const row = (label, value, mono) => h('div', { className: 'dsm-import-row' },
        h('span', { className: 'dsm-import-label' }, label),
        h('span', { className: `dsm-import-value${mono ? ' dsm-mono' : ''}` }, value));
      const busyText = stage === 'import' ? t('importImporting') : t('importInspecting');

      return h('div', {
        className: 'dsm-modal-backdrop',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && !busy) onClose();
        },
      },
      h('div', {
        className: 'dsm-modal dsm-import-modal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('importTitle'),
      },
      h('div', { className: 'dsm-modal-title' }, h(Icon, { name: 'import', size: 18 }), t('importTitle')),
      h('div', { className: 'dsm-import-hint' }, t('importHint')),
      h('div', { className: 'dsm-import-picks' },
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: onGroupImport,
          title: t('importGroup'),
        }, h(Icon, { name: 'import', size: 14 }), t('importGroup')),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: chooseFile,
        }, h(Icon, { name: 'folder', size: 14 }), t('importPickFile')),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: chooseFolder,
        }, h(Icon, { name: 'folder', size: 14 }), t('importPickFolder'))),
      notice === null ? null : h('div', {
        className: `dsm-notice ${notice.kind === 'ok' ? 'dsm-notice-ok' : notice.kind === 'info' ? 'dsm-notice-info' : 'dsm-notice-error'}`,
      }, notice.text),
      info === null ? null : h('div', { className: 'dsm-import-preview' },
        row(t('importSourceLabel'), info.source, true),
        row(t('importTypeLabel'), info.kind === 'file' ? t('importKindFile') : t('importKindFolder')),
        row(t('importSessionIdLabel'), info.sessionId, true),
        row(t('importCwdLabel'), info.cwd ?? t('importCwdNone'), true),
        row(t('importTargetLabel'), info.targetDir, true),
        row(t('importWorkspaceLabel'), info.workspace
          ? fill(t('importWorkspaceMatched'), { name: info.workspace.title || info.workspace.path })
          : t('importWorkspaceNone'))),
      busy ? h('div', { className: 'dsm-import-hint' }, h('span', { className: 'dsm-spin' }), busyText) : null,
      h('div', { className: 'dsm-modal-actions' },
        h('button', {
          ref: closeRef,
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: onClose,
        }, t('importCancel')),
        h('button', {
          type: 'button',
          className: 'dsm-btn dsm-btn-primary',
          disabled: busy || info === null,
          onClick: confirmImport,
        }, t('importConfirm')))));
    }

    /** Group import: browse a local folder, drag/click-select many files/folders, validate all-or-nothing, then import. */
    function GroupImportDialog({ t, onClose, onImported, onSingleImport }) {
      const [busy, setBusy] = useState(false);
      const [stage, setStage] = useState(null);
      const [browsePath, setBrowsePath] = useState('');
      const [parentPath, setParentPath] = useState(null);
      const [entries, setEntries] = useState([]);
      const [pathInput, setPathInput] = useState('');
      const [selected, setSelected] = useState(() => new Set());
      const [info, setInfo] = useState(null);
      const [notice, setNotice] = useState(null);
      const closeRef = useRef(null);
      const dragRef = useRef(null);
      const anchorRef = useRef(null);
      const latest = useRef({ busy, onClose });
      latest.current = { busy, onClose };

      async function browse(target) {
        if (busy) return;
        setBusy(true);
        setStage('browse');
        setNotice(null);
        setInfo(null);
        try {
          const result = await apiRef.current.browse(target);
          setBrowsePath(result.path);
          setParentPath(result.parent === undefined ? null : result.parent);
          setEntries(Array.isArray(result.entries) ? result.entries : []);
          setPathInput(result.path);
          setSelected(new Set());
          dragRef.current = null;
          anchorRef.current = null;
        } catch (error) {
          setNotice({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
        } finally {
          setBusy(false);
          setStage(null);
        }
      }

      useEffect(() => {
        browse('');
      }, []);

      useEffect(() => {
        setInfo(null);
      }, [selected]);

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          if (latest.current.busy) return;
          event.preventDefault();
          event.stopPropagation();
          latest.current.onClose();
        };
        document.addEventListener('keydown', onKeyDown, true);
        closeRef.current?.focus?.();
        return () => document.removeEventListener('keydown', onKeyDown, true);
      }, []);

      useEffect(() => {
        const onUp = () => {
          dragRef.current = null;
        };
        window.addEventListener('mouseup', onUp);
        return () => window.removeEventListener('mouseup', onUp);
      }, []);

      const toggleEntry = (entry, index) => {
        anchorRef.current = index;
        setSelected((current) => {
          const next = new Set(current);
          if (next.has(entry.path)) next.delete(entry.path);
          else next.add(entry.path);
          return next;
        });
      };
      const selectAllEntries = () => {
        anchorRef.current = null;
        setSelected(new Set(entries.map((entry) => entry.path)));
      };
      const clearSelection = () => {
        anchorRef.current = null;
        setSelected(new Set());
      };
      const onRowMouseDown = (event, index) => {
        if (busy || event.button !== 0) return;
        const tag = event.target && event.target.tagName ? event.target.tagName : '';
        if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'A') return;
        const entry = entries[index];
        if (entry === undefined) return;
        if (event.shiftKey && anchorRef.current !== null) {
          const from = Math.min(anchorRef.current, index);
          const to = Math.max(anchorRef.current, index);
          const addition = entries.slice(from, to + 1).map((item) => item.path);
          setSelected((current) => new Set([...current, ...addition]));
          event.preventDefault();
          return;
        }
        event.preventDefault();
        dragRef.current = { anchor: index };
        anchorRef.current = index;
        setSelected(new Set([entry.path]));
      };
      const onRowMouseEnter = (index) => {
        if (busy || dragRef.current === null) return;
        const from = Math.min(dragRef.current.anchor, index);
        const to = Math.max(dragRef.current.anchor, index);
        setSelected(new Set(entries.slice(from, to + 1).map((item) => item.path)));
      };
      const onRowDoubleClick = (entry) => {
        if (entry.kind === 'directory') browse(entry.path);
      };

      const selectedPaths = [...selected];
      const inspectSelected = async () => {
        if (busy || selectedPaths.length === 0) return;
        setBusy(true);
        setStage('inspect');
        setNotice(null);
        setInfo(null);
        try {
          const result = await apiRef.current.inspectImportBatch(selectedPaths);
          setInfo(result);
        } catch (error) {
          setNotice({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
        } finally {
          setBusy(false);
          setStage(null);
        }
      };
      const confirmImport = async () => {
        if (busy || info === null || selectedPaths.length === 0) return;
        setBusy(true);
        setStage('import');
        setNotice(null);
        try {
          const result = await apiRef.current.importSessionBatch(selectedPaths);
          await onImported(result);
        } catch (error) {
          setNotice({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
          setBusy(false);
          setStage(null);
        }
      };

      const busyText = stage === 'import' ? t('importImporting') : stage === 'inspect' ? t('importInspecting') : t('importBrowsing');
      const selectedCount = selected.size;

      return h('div', {
        className: 'dsm-modal-backdrop',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && !busy) onClose();
        },
      },
      h('div', {
        className: 'dsm-modal dsm-import-modal dsm-group-modal',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('groupImportTitle'),
      },
      h('div', { className: 'dsm-modal-title' }, h(Icon, { name: 'import', size: 18 }), t('groupImportTitle')),
      h('div', { className: 'dsm-import-hint' }, t('groupImportHint')),
      h('div', { className: 'dsm-browser-nav' },
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy || parentPath === null,
          onClick: () => browse(parentPath),
        }, h(Icon, { name: 'back', size: 14 }), t('importBrowserUp')),
        h('input', {
          className: 'dsm-search dsm-browser-pathinput',
          type: 'text',
          value: pathInput,
          disabled: busy,
          'aria-label': t('importBrowserGo'),
          onChange: (event) => setPathInput(event.currentTarget.value),
          onKeyDown: (event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              browse(pathInput);
            }
          },
        }),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy || pathInput.trim().length === 0,
          onClick: () => browse(pathInput),
        }, t('importBrowserGo')),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: () => browse(browsePath),
        }, t('importBrowserRefresh'))),
      notice === null ? null : h('div', {
        className: `dsm-notice ${notice.kind === 'ok' ? 'dsm-notice-ok' : notice.kind === 'info' ? 'dsm-notice-info' : 'dsm-notice-error'}`,
      }, notice.text),
      h('div', { className: 'dsm-browser-toolbar' },
        h('span', { className: 'dsm-browser-hint' }, t('importBrowserHint')),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy || entries.length === 0,
          onClick: selectAllEntries,
        }, t('importBrowserSelectAll')),
        selectedCount > 0 ? h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: clearSelection,
        }, t('importBrowserClear')) : null),
      h('div', { className: 'dsm-browser-list' },
        busy && stage === 'browse'
          ? h('div', { className: 'dsm-group-empty' }, h('span', { className: 'dsm-spin' }), t('importBrowsing'))
          : entries.length === 0
            ? h('div', { className: 'dsm-group-empty' }, t('importBrowserEmpty'))
            : entries.map((entry, index) => {
              const checked = selected.has(entry.path);
              return h('div', {
                key: entry.path,
                className: 'dsm-browser-row',
                'data-selected': checked ? 'true' : 'false',
                onMouseDown: (event) => onRowMouseDown(event, index),
                onMouseEnter: () => onRowMouseEnter(index),
                onDoubleClick: () => onRowDoubleClick(entry),
              },
              h('input', {
                type: 'checkbox',
                className: 'dsm-check',
                checked,
                disabled: busy,
                'aria-label': fill(t('selectSession'), { title: entry.name }),
                onChange: () => toggleEntry(entry, index),
              }),
              h('span', { className: 'dsm-browser-icon' }, h(Icon, { name: entry.kind === 'directory' ? 'folder' : 'file', size: 15 })),
              h('span', { className: 'dsm-browser-name', title: entry.path }, entry.name),
              h('span', { className: 'dsm-browser-meta' }, entry.kind === 'directory'
                ? t('importBrowserFolder')
                : `${t('importBrowserFile')} · ${formatBytes(entry.size)}`));
            })),
      info === null ? null : h('div', { className: 'dsm-import-preview dsm-browser-summary' },
        h('div', { className: 'dsm-import-hint' }, fill(t('importBatchValid'), { n: info.count })),
        info.items.map((item) => {
          const group = item.workspace
            ? fill(t('importWorkspaceMatched'), { name: item.workspace.title || item.workspace.path })
            : t('importWorkspaceNone');
          return h('div', { className: 'dsm-import-row', key: item.source },
            h('span', { className: 'dsm-import-label' }, item.kind === 'file' ? t('importKindFile') : t('importKindFolder')),
            h('span', { className: 'dsm-import-value dsm-path' }, `${item.source} · ${item.sessionId} · ${group}`));
        })),
      h('div', { className: 'dsm-browser-status' },
        h('span', { className: 'dsm-migrate-status' }, busy
          ? h(React.Fragment, null, h('span', { className: 'dsm-spin' }), busyText)
          : fill(t('migrateSelected'), { n: selectedCount }))),
      h('div', { className: 'dsm-modal-actions' },
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: onSingleImport,
        }, t('importSingleBack')),
        h('button', {
          ref: closeRef,
          type: 'button',
          className: 'dsm-btn',
          disabled: busy,
          onClick: onClose,
        }, t('importCancel')),
        info === null
          ? h('button', {
            type: 'button',
            className: 'dsm-btn dsm-btn-primary',
            disabled: busy || selectedCount === 0,
            onClick: inspectSelected,
          }, fill(t('importInspectSelected'), { n: selectedCount }))
          : h(React.Fragment, null,
            h('button', {
              type: 'button',
              className: 'dsm-btn',
              disabled: busy,
              onClick: () => setInfo(null),
            }, t('importReselect')),
            h('button', {
              type: 'button',
              className: 'dsm-btn dsm-btn-primary',
              disabled: busy,
              onClick: confirmImport,
            }, fill(t('importConfirmBatch'), { n: info.count }))))));
    }

    /** The session management page rendered into the `main` keyed slot. */
    function SessionManagerPage(props) {
      const t = ctxLocaleRef.current;
      // Live archive set shared with the sidebar's native archive control. The shell
      // passes this hook to every `main` occupant; fall back to the fetched flags if
      // it is ever absent.
      const useWorkspaces = props ? props.useWorkspaces : undefined;
      const archivedIds = typeof useWorkspaces === 'function'
        ? useWorkspaces((snapshot) => (snapshot === undefined || snapshot === null ? undefined : snapshot.archivedSessionIds))
        : null;
      const archivedSet = useMemo(() => {
        if (archivedIds === null || archivedIds === undefined) return null;
        return archivedIds instanceof Set ? archivedIds : new Set(archivedIds);
      }, [archivedIds]);
      const [phase, setPhase] = useState('loading');
      const [data, setData] = useState(null);
      const [error, setError] = useState(null);
      const [notice, setNotice] = useState(null);
      const [query, setQuery] = useState('');
      const [busy, setBusy] = useState({});
      const [confirming, setConfirming] = useState(null);
      const [stopArchiving, setStopArchiving] = useState(null);
      const [migrateOpen, setMigrateOpen] = useState(false);
      const [importOpen, setImportOpen] = useState(false);
      const [groupImportOpen, setGroupImportOpen] = useState(false);
      const [batchSelected, setBatchSelected] = useState(() => new Set());
      const [batchBusy, setBatchBusy] = useState(null);
      const [batchStop, setBatchStop] = useState(null);
      const noticeTimer = useRef(null);

      const load = useCallback(async () => {
        try {
          const next = await apiRef.current.list();
          setData(next);
          setError(null);
          setPhase('ready');
        } catch (loadError) {
          setError(loadError instanceof Error ? loadError.message : String(loadError));
          setPhase((current) => (current === 'ready' ? 'ready' : 'error'));
        }
      }, []);

      useEffect(() => {
        load();
      }, [load]);

      useEffect(() => () => {
        if (noticeTimer.current !== null) clearTimeout(noticeTimer.current);
      }, []);

      const showNotice = useCallback((kind, text) => {
        setNotice({ kind, text });
        if (noticeTimer.current !== null) clearTimeout(noticeTimer.current);
        noticeTimer.current = setTimeout(() => setNotice(null), 6000);
      }, []);

      const refreshCatalog = useCallback(async () => {
        try {
          await ctxRef.current.sessions.refresh();
        } catch (refreshError) {
          console.warn('[session-manager] session catalog refresh failed:', refreshError);
        }
      }, []);

      const markBusy = useCallback((key, value) => {
        setBusy((current) => {
          const next = { ...current };
          if (value) next[key] = true;
          else delete next[key];
          return next;
        });
      }, []);

      const archive = useCallback(async (row, stopActivity) => {
        const key = `archive:${row.sessionId}`;
        markBusy(key, true);
        try {
          await apiRef.current.archive(row.sessionId, stopActivity === true);
          await load();
          showNotice('ok', fill(t('noticeArchived'), { title: row.title ?? t('untitled') }));
        } catch (archiveError) {
          if (archiveError && archiveError.code === 'session-active') {
            setStopArchiving(row);
          } else {
            showNotice('error', archiveError instanceof Error ? archiveError.message : String(archiveError));
          }
        } finally {
          markBusy(key, false);
        }
      }, [load, markBusy, showNotice, t]);

      const unarchive = useCallback(async (row) => {
        const key = `unarchive:${row.sessionId}`;
        markBusy(key, true);
        try {
          await apiRef.current.unarchive(row.sessionId);
          await load();
          showNotice('ok', fill(t('noticeUnarchived'), { title: row.title ?? t('untitled') }));
        } catch (unarchiveError) {
          showNotice('error', unarchiveError instanceof Error ? unarchiveError.message : String(unarchiveError));
        } finally {
          markBusy(key, false);
        }
      }, [load, markBusy, showNotice, t]);

      const confirmStopArchive = useCallback(async () => {
        const row = stopArchiving;
        if (row === null) return;
        setStopArchiving(null);
        await archive(row, true);
      }, [archive, stopArchiving]);

      const confirmDelete = useCallback(async () => {
        const row = confirming;
        if (row === null) return;
        const key = `delete:${row.sessionId}`;
        setConfirming(null);
        markBusy(key, true);
        try {
          await apiRef.current.remove(row.sessionId);
          await refreshCatalog();
          await load();
          showNotice('ok', fill(t('noticeDeleted'), { title: row.title ?? t('untitled') }));
        } catch (deleteError) {
          showNotice('error', deleteError instanceof Error ? deleteError.message : String(deleteError));
        } finally {
          markBusy(key, false);
        }
      }, [confirming, load, markBusy, refreshCatalog, showNotice, t]);

      const grouped = useMemo(() => (data === null ? { active: [], archived: [] } : groupRows(data.sessions, query, archivedSet)), [data, query, archivedSet]);
      const summary = useMemo(() => {
        if (data === null) return { total: 0, active: 0, archived: 0, bytes: 0 };
        const all = groupRows(data.sessions, '', archivedSet);
        return {
          total: data.sessions.length,
          active: all.active.length,
          archived: all.archived.length,
          bytes: typeof data.counts?.bytes === 'number' ? data.counts.bytes : 0,
        };
      }, [data, archivedSet]);
      const storageRoots = data !== null && Array.isArray(data.roots) && data.roots.length > 0
        ? data.roots
        : (data?.root ? [data.root] : []);
      const storageRootText = storageRoots.length > 0 ? storageRoots.join(' · ') : '—';
      const batchRows = useMemo(() => {
        if (data === null || batchSelected.size === 0) return [];
        return data.sessions
          .filter((row) => batchSelected.has(row.sessionId))
          .map((row) => ({
            ...row,
            archived: archivedSet === null ? row.archived === true : archivedSet.has(row.sessionId),
          }));
      }, [data, batchSelected, archivedSet]);
      const visibleRows = useMemo(() => [...grouped.active, ...grouped.archived], [grouped]);
      const anyBusy = Object.keys(busy).length > 0 || batchBusy !== null;

      useEffect(() => {
        if (data === null) return;
        setBatchSelected((current) => {
          if (current.size === 0) return current;
          const known = new Set(data.sessions.map((row) => row.sessionId));
          const next = new Set([...current].filter((id) => known.has(id)));
          return next.size === current.size ? current : next;
        });
      }, [data]);

      const toggleBatchSelect = (id) => {
        setBatchSelected((current) => {
          const next = new Set(current);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      };
      const selectAllVisibleRows = () => {
        setBatchSelected((current) => {
          const next = new Set(current);
          for (const row of visibleRows) next.add(row.sessionId);
          return next;
        });
      };
      const clearBatchSelection = () => setBatchSelected(new Set());
      const errorText = (value) => (value instanceof Error ? value.message : String(value));
      const runArchiveRows = async (rows, stopActivity) => {
        const done = [];
        const active = [];
        const errors = [];
        for (const row of rows) {
          try {
            await apiRef.current.archive(row.sessionId, stopActivity === true);
            done.push(row);
          } catch (archiveError) {
            if (!stopActivity && archiveError && archiveError.code === 'session-active') active.push(row);
            else errors.push(errorText(archiveError));
          }
        }
        return { done, active, errors };
      };
      const batchArchiveSelected = async () => {
        const rows = batchRows.filter((row) => !row.archived);
        if (rows.length === 0 || batchBusy !== null) return;
        setBatchBusy('archive');
        let outcome;
        try {
          outcome = await runArchiveRows(rows, false);
        } catch (archiveError) {
          setBatchBusy(null);
          showNotice('error', errorText(archiveError));
          return;
        }
        setBatchBusy(null);
        if (outcome.active.length > 0) {
          setBatchStop({ rows: outcome.active, done: outcome.done.length, errors: outcome.errors });
          return;
        }
        await load();
        clearBatchSelection();
        if (outcome.errors.length > 0) {
          showNotice('error', fill(t('batchPartial'), { done: outcome.done.length, failed: outcome.errors.length, message: outcome.errors[0] }));
        } else if (outcome.done.length > 0) {
          showNotice('ok', fill(t('batchArchived'), { n: outcome.done.length }));
        }
      };
      const confirmBatchStop = async () => {
        const pending = batchStop;
        if (pending === null) return;
        setBatchStop(null);
        setBatchBusy('archive');
        let outcome;
        try {
          outcome = await runArchiveRows(pending.rows, true);
        } catch (archiveError) {
          setBatchBusy(null);
          showNotice('error', errorText(archiveError));
          return;
        }
        setBatchBusy(null);
        await load();
        clearBatchSelection();
        const done = pending.done + outcome.done.length;
        const errors = [...pending.errors, ...outcome.errors];
        if (errors.length > 0) showNotice('error', fill(t('batchPartial'), { done, failed: errors.length, message: errors[0] }));
        else if (done > 0) showNotice('ok', fill(t('batchArchived'), { n: done }));
      };
      const cancelBatchStop = async () => {
        const pending = batchStop;
        if (pending === null) return;
        setBatchStop(null);
        await load();
        clearBatchSelection();
        const activeMessage = fill(t('batchActivePending'), { n: pending.rows.length });
        if (pending.errors.length > 0) showNotice('error', fill(t('batchPartial'), { done: pending.done, failed: pending.errors.length, message: pending.errors[0] }));
        else if (pending.done > 0) showNotice('error', `${fill(t('batchArchived'), { n: pending.done })} · ${activeMessage}`);
        else showNotice('error', activeMessage);
      };
      const batchUnarchiveSelected = async () => {
        const rows = batchRows.filter((row) => row.archived);
        if (rows.length === 0 || batchBusy !== null) return;
        setBatchBusy('unarchive');
        const done = [];
        const errors = [];
        for (const row of rows) {
          try {
            await apiRef.current.unarchive(row.sessionId);
            done.push(row);
          } catch (unarchiveError) {
            errors.push(errorText(unarchiveError));
          }
        }
        setBatchBusy(null);
        await load();
        clearBatchSelection();
        if (errors.length > 0) showNotice('error', fill(t('batchPartial'), { done: done.length, failed: errors.length, message: errors[0] }));
        else if (done.length > 0) showNotice('ok', fill(t('batchUnarchived'), { n: done.length }));
      };
      const hasArchivable = batchRows.some((row) => !row.archived);
      const hasUnarchivable = batchRows.some((row) => row.archived);

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          if (confirming !== null || stopArchiving !== null || batchStop !== null || migrateOpen || importOpen || groupImportOpen) return;
          if (event.defaultPrevented) return;
          try {
            ctxRef.current.layout.selectPanel(null);
          } catch {
            /* panel already closed */
          }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
      }, [confirming, stopArchiving, batchStop, migrateOpen, importOpen, groupImportOpen]);

      const back = () => {
        try {
          ctxRef.current.layout.selectPanel(null);
        } catch {
          /* already closed */
        }
      };

      const renderRow = (row) => h(SessionRow, {
        key: row.sessionId,
        row,
        t,
        busy: batchBusy !== null
          || busy[`archive:${row.sessionId}`] === true
          || busy[`unarchive:${row.sessionId}`] === true
          || busy[`delete:${row.sessionId}`] === true,
        selected: batchSelected.has(row.sessionId),
        onSelect: () => toggleBatchSelect(row.sessionId),
        onArchive: (target) => archive(target, false),
        onUnarchive: (target) => unarchive(target),
        onDelete: () => setConfirming(row),
      });

      const header = h('div', { className: 'dsm-topbar' },
        h('div', { className: 'dsm-heading' },
          h('div', { className: 'dsm-title' }, t('title')),
          h('div', { className: 'dsm-sub' }, fill(t('subtitle'), {
            total: summary.total,
            active: summary.active,
            archived: summary.archived,
            size: formatBytes(summary.bytes),
          })),
          h('div', { className: 'dsm-storage', title: storageRootText },
            h('span', { className: 'dsm-storage-label' }, t('storageFolder')),
            h('span', { className: 'dsm-storage-path dsm-mono' }, storageRootText))),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: anyBusy,
          onClick: () => setImportOpen(true),
          title: t('import'),
        }, h(Icon, { name: 'import', size: 14 }), t('import')),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: data === null,
          onClick: () => {
            setMigrateOpen(true);
            load();
          },
          title: t('migrate'),
        }, h(Icon, { name: 'migrate', size: 14 }), t('migrate')),
        h('button', { type: 'button', className: 'dsm-btn', onClick: back, title: t('back') }, h(Icon, { name: 'back', size: 14 }), t('back')),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: phase === 'loading' || anyBusy,
          onClick: () => {
            setPhase('loading');
            load();
          },
          title: t('refresh'),
        }, h(Icon, { name: 'refresh', size: 14 }), t('refresh')));

      const toolbar = h('div', { className: 'dsm-toolbar' },
        h('input', {
          className: 'dsm-search',
          type: 'search',
          value: query,
          placeholder: t('searchPlaceholder'),
          'aria-label': t('searchPlaceholder'),
          onChange: (event) => setQuery(event.currentTarget.value),
        }),
        h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: anyBusy || visibleRows.length === 0,
          onClick: selectAllVisibleRows,
        }, t('selectAllCurrent')),
        batchSelected.size > 0 ? h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: anyBusy,
          onClick: clearBatchSelection,
        }, t('clearSelection')) : null,
        batchSelected.size > 0 ? h('span', { className: 'dsm-batch-info' }, fill(t('migrateSelected'), { n: batchSelected.size })) : null,
        batchSelected.size > 0 ? h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: anyBusy || !hasArchivable,
          onClick: batchArchiveSelected,
        }, h(Icon, { name: 'archive', size: 14 }), t('batchArchive')) : null,
        batchSelected.size > 0 ? h('button', {
          type: 'button',
          className: 'dsm-btn',
          disabled: anyBusy || !hasUnarchivable,
          onClick: batchUnarchiveSelected,
        }, h(Icon, { name: 'unarchive', size: 14 }), t('batchUnarchive')) : null);

      const body = [];
      if (error !== null) {
        body.push(h('div', { className: 'dsm-error', key: 'error' },
          h('span', null, fill(t('loadError'), { message: error })),
          h('button', { type: 'button', className: 'dsm-btn', onClick: () => { setPhase('loading'); load(); } }, t('retry'))));
      }
      if (notice !== null) {
        body.push(h('div', { className: `dsm-notice ${notice.kind === 'ok' ? 'dsm-notice-ok' : 'dsm-notice-error'}`, key: 'notice' }, notice.text));
      }
      if (phase === 'loading' && data === null) {
        body.push(h('div', { className: 'dsm-empty', key: 'loading' }, h('span', { className: 'dsm-spin' }), t('loading')));
      } else if (data !== null) {
        const sections = [
          { key: 'active', label: t('groupActive'), rows: grouped.active },
          { key: 'archived', label: t('groupArchived'), rows: grouped.archived },
        ];
        for (const section of sections) {
          body.push(h('section', { className: 'dsm-group', key: `s:${section.key}` },
            h('div', { className: 'dsm-group-head' },
              h('span', null, section.label),
              h('span', { className: 'dsm-count' }, String(section.rows.length))),
            section.rows.length === 0
              ? h('div', { className: 'dsm-group-empty', key: 'empty' }, t('groupEmpty'))
              : section.rows.map(renderRow)));
        }
      }

      return h('div', { className: 'dsm-root' },
        h('style', null, CSS),
        header,
        toolbar,
        h('div', { className: 'dsm-scroll' }, body),
        h('div', { className: 'dsm-footer' }, t('footerHint')),
        confirming === null ? null : h(DeleteDialog, {
          session: confirming,
          t,
          busy: busy[`delete:${confirming.sessionId}`] === true,
          onCancel: () => setConfirming(null),
          onConfirm: confirmDelete,
        }),
        stopArchiving === null ? null : h(ArchiveStopDialog, {
          session: stopArchiving,
          t,
          busy: busy[`archive:${stopArchiving.sessionId}`] === true,
          onCancel: () => setStopArchiving(null),
          onConfirm: confirmStopArchive,
        }),
        batchStop === null ? null : h(BatchStopDialog, {
          count: batchStop.rows.length,
          t,
          busy: batchBusy === 'archive',
          onCancel: cancelBatchStop,
          onConfirm: confirmBatchStop,
        }),
        migrateOpen ? h(MigrateDialog, {
          sessions: data?.sessions ?? [],
          archivedSet,
          root: storageRootText === '—' ? '' : storageRootText,
          t,
          onClose: () => setMigrateOpen(false),
        }) : null,
        importOpen ? h(ImportDialog, {
          t,
          onClose: () => setImportOpen(false),
          onImported: async (result) => {
            setImportOpen(false);
            setGroupImportOpen(false);
            await refreshCatalog();
            await load();
            if (result && Array.isArray(result.items)) {
              const ungrouped = result.items.filter((item) => !item.workspaceAttached).length;
              if (ungrouped > 0) showNotice('ok', fill(t('importBatchNoticeUngrouped'), { n: result.count, ungrouped }));
              else showNotice('ok', fill(t('importBatchNotice'), { n: result.count }));
            } else if (result && result.workspaceAttached) {
              showNotice('ok', fill(t('importNoticeGrouped'), { name: result.workspaceTitle || 'workspace' }));
            } else {
              showNotice('ok', t('importNoticeUngrouped'));
            }
          },
          onGroupImport: () => {
            setImportOpen(false);
            setGroupImportOpen(true);
          },
        }) : null,
        groupImportOpen ? h(GroupImportDialog, {
          t,
          onClose: () => setGroupImportOpen(false),
          onImported: async (result) => {
            setImportOpen(false);
            setGroupImportOpen(false);
            await refreshCatalog();
            await load();
            if (result && Array.isArray(result.items)) {
              const ungrouped = result.items.filter((item) => !item.workspaceAttached).length;
              if (ungrouped > 0) showNotice('ok', fill(t('importBatchNoticeUngrouped'), { n: result.count, ungrouped }));
              else showNotice('ok', fill(t('importBatchNotice'), { n: result.count }));
            } else if (result && result.workspaceAttached) {
              showNotice('ok', fill(t('importNoticeGrouped'), { name: result.workspaceTitle || 'workspace' }));
            } else {
              showNotice('ok', t('importNoticeUngrouped'));
            }
          },
          onSingleImport: () => {
            setGroupImportOpen(false);
            setImportOpen(true);
          },
        }) : null);
    }

    /** Client half: dictionaries, the top-bar button, and the management page. */
    const inject = ['slots', 'locale', 'layout', 'sessions'];

    /**
     * Client plugin body.
     * @param ctx - client root context.
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-manager: dictionaries');
      const t = ctx.locale.bind(NS);
      ctxRef = { current: ctx };
      ctxLocaleRef = { current: t };
      apiRef = { current: clientApi() };

      ctx.slots.inject('conversation.header.leading', () => ctx.slots.register({
        name: 'conversation.header.leading',
        locale: NS,
      }, TopBarButton));

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: 'session-manager',
        locale: NS,
      }, SessionManagerPage));
    }

    return { inject, apply };
  },
});
