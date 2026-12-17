# 设计说明

## 1. 目标

在 DSH Web UI 中提供一个本地会话管理页：

- 查看会话（按 DSH 原生归档状态分组，最近使用优先）；
- 归档 / 取消归档（与左侧栏原生归档共用同一状态）；
- 搜索会话；
- 会话迁移：勾选后通过 Windows 文件夹选择器选择目标目录，把所选会话目录复制一份过去；
- 彻底删除会话存储目录；
- 在页面上显示/打开会话存储根目录；
- 通过 `session_manager` Agent 工具提供同样能力。

**非目标**：不提供插件私有的「隐藏会话」状态（不改名日志、不维护私有状态文件），也不让会话从「已归档」视图隐藏。

## 2. 数据来源与路径解析

- 会话列表/元数据：`ctx.sessionPersistence.list()` / `stat()`，标题来自 `ctx.sessionQuery.readTitleSnapshots()`。运行中状态来自 `ctx.agents.get(id)?.status === 'running'`；`live` 表示 Host 内存中存在该会话实例。
- 归档/置顶：`workspaceRegistry.archivedSessionIds` / `pinnedSessionIds`；写操作走 `archiveSession` / `unarchiveSession`。归档状态在渲染时还会叠加客户端 `useWorkspaces` 快照，保证与左侧栏即时一致。
- 存储目录：优先取持久化快照的 `location.path`（指向实际日志文件），会话目录为其 `dirname`，存储根为其上两级 `dirname`；只在快照没有绝对 location 时回退到 `<DSH_HOME>/sessions` + `projectKey(cwd)` + `encodeSegment(id)`。因此 DSH 把 JSONL 持久化根配置到别处时也能跟随。
- 根目录集合：从当前快照的 `location.path` 推导（`rootOfLocation`），用于页面展示、打开文件夹、导出目标校验；没有快照时回退 `%DSH_HOME%\sessions`。
- 插件**不保存任何私有持久状态**。

## 3. 归档

- 调用 `workspaceRegistry.archiveSession(id, stopActivity?)`，与侧栏原生归档共用 `archivedSessionIds`；`stopActivity` 对应原生的“停止并归档”。
- 归档运行中会话时若 registry 抛出活动拒绝（`WorkspaceActiveSessionError`），Host 返回 `409 session-active`，客户端弹出「停止并归档」确认；Agent 工具则需要调用方显式传 `stopActivity: true`。
- 取消归档调用 `unarchiveSession(id)`。

## 4. 删除

1. 拒绝 live/活动会话：检查 `ctx.sessions.get`/`agents.get` 与 `workspace/session-activity` 瀑布（HTTP 409）。
2. 通过 `sessionQuery.traceSession` 收集子代理后代，并级联删除其日志。
3. 根据快照 `location.path`（或回退布局）解析并校验目录：basename 必须等于 `encodeSegment(id)`，拒绝符号链接/非目录。
4. 对每个持久化目标调用 `sessionPersistence.open(id, 'write')` 取得单写所有权（Windows 写锁为命名内核信号量，不占文件句柄，消除删除竞态），最后释放。
5. 递归删除目录；清理 `session_projcache`、归档/置顶集合、工作区登记、绑定定时任务；删除后若项目目录为空则移除。
6. `confirm: true` 必填；Web 端还需勾选确认框。

## 5. 会话迁移 / 导出

- 入口：管理页顶栏「会话迁移」按钮 → 上层弹窗「会话记录」。
- 数据来源：与外面相同的 `groupRows`（未归档/已归档，最近使用倒序）与搜索；每行只渲染标题 + 存储地址 + 勾选框，无归档/删除按钮、无会话 ID。
- 「打开会话存放文件夹」按钮：Host 根据持久化位置推导根目录，只对这些固定根目录启动资源管理器；不接受页面传入路径。
- 「确定导出」：先调用 `POST /session-manager/api/pick-folder`，Host 启动 Windows PowerShell（STA）的 `FolderBrowserDialog`，把选择结果返回；取消则不复制。然后调用 `POST /session-manager/api/export` 复制。
- 复制规则：每个会话复制为 `<target>\<会话目录名>\...`；只使用已校验的源目录（来自 DSH 持久化），仅复制普通文件/目录，拒绝符号链接与目标冲突；不移动/不删除原会话；目标不得等于或位于任何会话存储根目录内。
- Agent 工具提供 `export`（`sessionIds` + `targetDir`）以便指定目标目录导出。

### 5.1 导入

- 入口：管理页顶栏「导入会话」；可用「选择会话文件」（Windows `OpenFileDialog`）或「选择会话文件夹」（`FolderBrowserDialog`，import 文案）。
- 先 `POST /import/inspect` 校验并返回预览（来源、类型、会话 ID、原 cwd、导入位置、工作区匹配），确认后再 `POST /import` 复制；不会复制未通过校验的文件。
- 严格条件（只接受当前 DSH v4 格式）：
  - 文件形态：裸文件必须正好叫 `session.v4.jsonl` 或 `session.v4.jsonl.zstd`；文件夹必须只含一个该名称的文件且文件夹名等于 `encodeSegment(sessionId)`；目录内不能有额外文件/子目录/符号链接；
  - 压缩：从现有快照的 `location.path` 判断当前后端压缩模式（`zstd`/`raw`；混合则拒绝；无会话默认 zstd），扩展名必须匹配，否则会导致 DSH 整个列表报错，因此必须提前拒绝；
  - 日志：按 JSONL 后端的帧布局扫描 zstd 帧并逐帧解压/校验，要求无残缺帧、合法 UTF-8、以换行结尾；头部严格符合 v4 字段集合（普通顶层会话：`origin`/`parentSession` 不存在、`delegationDepth=0`、id 形如 `session-*`）；后续每行必须是带 `type`/`seq`/`time`/`data` 的 JSON 对象，`seq` 从 0 连续；
  - 写入前检查：目标存储根唯一且存在；会话 ID 不在持久化/内存中、目标目录不存在；项目目录由文件头 `cwd` 的 `projectKey` 计算；
  - 写入：先复制到项目目录内的临时目录，再 rename 到最终 `<root>/<projectKey>/<encodedId>/`；裸文件自动完成文件夹壳；失败清理临时目录；
  - 导入后：若本机存在路径与 `cwd` 相同的工作区则 `attachSession`；否则保留但为未分组（预览会提示）。不修改会话头 `cwd`。

### 5.2 群体导入

- 入口：导入弹窗按钮行最左侧「群体导入」，与两个单体按钮（会话文件 / 会话文件夹）并列；单体按钮保留为保底。点击后切换到文件夹浏览器弹窗，可在其中「单体导入」切回。
- 浏览：`/browse` 只读列目录（禁止符号链接、最多 2000 项、文件夹优先排序）；可输入绝对路径回车/转到、上级、刷新、双击文件夹进入；初始路径为用户主目录。返回每项的名称、绝对路径、类型与文件大小。路径浏览不复制或写入任何文件。
- 选择：行复选框逐项勾选；按住鼠标在行间拖动可连续框选（替换为连续区间）；Shift 点击行可向当前选择追加区间；支持全选当前目录/清空；切换目录会清空已选。可选择混合的文件与文件夹（同一目录内）。
- 校验：`/import/inspect-batch` 逐项调用单体 `prepareImport`，收集全部失败信息；只要有一项失败就返回 `import-batch-invalid` 并拒绝整批（不复制任何内容）。通过后再检查整批内重复会话 ID 与重复目标目录；输入路径去重、上限 200 项。
- 预览：全部通过后显示每项来源、会话 ID、工作区匹配；选择变化会清空预览，必须重新校验。
- 写入：`/import-batch` 再次完整校验，随后把每个日志复制到各自项目目录内的临时目录，全部成功后逐个检查目标不存在并 rename；任一复制/rename 失败则删除已 rename 的目标与残留临时目录（回滚）。全部写完后才按各自 `cwd` 的匹配工作区调用 `attachSession`；attach 失败只把该项记为未分组。返回每项结果与总数。
- Agent 工具对应 `import-batch`（`importPaths`），便于脚本化与测试。

## 6. UI

- 顶栏入口 `conversation.header.leading`；页面在 `main` 槽位 key=`session-manager`。
- 列表：未归档 / 已归档两段，段内按 `lastUsedAt`（会话目录文件 mtime 与标题更新时间/创建时间取最大）倒序；标题后的虚化括号显示最近使用时间。
- 状态徽标：带圆点与淡色底/同色边框——运行中（绿色，仅 agent 实际 running）、已加载（灰色，内存中但空闲）、已归档、已置顶。
- 外层行不再显示会话 ID/存储地址（地址只在迁移弹窗显示）；顶栏仍显示存储根目录。
- 主列表行与迁移弹窗都有勾选框/“全选当前结果/清空选择”；主列表支持批量归档/取消归档（批量归档对活动拒绝汇总后弹一次“停止并归档”；不提供批量删除）。
- 刷新/删除/导入后会调用 `ctx.sessions.refresh()` 刷新客户端会话目录。

## 7. 验证与数据完整性

- 使用合成会话做过：列表、归档/取消归档、导出（含字节一致性）、删除、导出冲突拒绝、导出目标为存储根拒绝；导入方面验证了：导出文件夹导入、裸 v4 zstd 文件自动套文件夹、同 cwd 工作区自动 attach（随后清理）、重复 ID 拒绝、错误文件名/无效 JSON/子代理/坏 seq/坏压缩帧/文件夹多余文件/目录名不匹配/压缩模式不匹配等拒绝路径，以及导入后删除清理。
- 导入测试中发现并修复：DSH 后端配置为 zstd 时放入 `.jsonl` 裸文件会让整个 `sessionPersistence.list()` 报错；现在导入会依据现有会话检测压缩模式，只接受匹配扩展名，校验失败不会落盘。
- 群体导入测试（合成两个 v4 导出文件夹）：含一个非法项时整批拒绝且目标目录未写入；两个合法项整批导入成功；同一会话 ID 的文件夹+内部文件同批选择被重复 ID 拒绝；验证后已删除合成会话并清理测试目录。
- 所有测试会话/导出目录均为临时合成数据，验证后已清理。

## 8. 兼容性与限制

- 目录操作依赖 DSH JSONL 后端的「每会话目录」布局与 `location.path`；换成不暴露日志路径的后端时，列表仍可工作但目录操作会安全报错。
- 归档/取消归档依赖 `workspaceRegistry`；没有该服务的组合会返回明确错误。
- 打开文件夹/选择文件夹/选择文件仅 Windows；非 Windows 平台这些项返回 501，其余功能未验证。
- 导入绑定当前 v4 日志格式、帧布局与后端压缩模式；DSH 升级格式后导入会明确拒绝直到校验器更新（不会写坏会话库）。跨机导入不改 `cwd`，路径不同或无匹配工作区时进入未分组。
- 若 DSH 升级改变持久化布局或服务契约，可能需要适配；所有路径操作都会在失败时返回错误而不是猜测路径。
