# DSH 会话管理器 / DSH Session Manager

[中文](#中文) | [English](#english)

一个**纯本地**的 DeepSeek Harness（DSH）小插件，在 Web 界面中增加一个会话管理页。

A small, local-only **DeepSeek Harness (DSH)** plugin that adds a session management page to the Web UI.

源码仓库 / Source: <https://github.com/orz-ing/dsh-session-manager>

---

## 中文

插件直接使用 DSH 的服务与存储，不维护自己的会话状态：

- 会话列表与标题来自 `sessionPersistence` / `sessionQuery`；
- 归档状态来自 `workspaceRegistry`（与左侧栏原生归档按钮同一份集合）；
- 每个会话的存储目录取自持久化快照的 `location.path`，因此 DSH 配置了自定义存储根目录时会自动跟随；只有快照没有绝对 location 时才回退到 `<DSH_HOME>/sessions`。

### 功能

- 对话页顶栏的 **「会话管理」按钮**；
- 管理页：每个会话一行（标题 + **最近使用时间**、创建时间、大小、带颜色的状态徽标），总体分为 **未归档 / 已归档** 两段，每段内按最近使用时间倒序；
- **归档 / 取消归档**：写入与左侧栏原生归档按钮相同的归档集合；运行中的会话会先询问是否停止其工作；
- **会话迁移 / 导出**：管理页顶栏「会话迁移」按钮打开「会话记录」弹窗——同样两段式、相同排序、带搜索框和「全选当前结果 / 清空选择」，每行只显示会话名称 + 存储地址，右侧是勾选框；顶部右侧有「打开会话存放文件夹」按钮；勾选后点「确定导出」打开 Windows 文件夹选择器，选中目标文件夹后把所选会话文件夹复制一份过去（原会话保留）；弹窗之外的列表不再显示会话 ID/地址；
- **严格导入**：管理页顶栏「导入会话」按钮；只接受单个当前格式（v4）会话日志文件，或只包含该文件的导出会话文件夹；校验压缩模式、zstd 帧/校验和、v4 头部结构、事件 JSON 与 seq 连续性，拒绝子代理/旧代格式/额外文件/已存在 ID；直接选文件时会自动按会话 ID 建文件夹对齐格式；cwd 在本机有匹配工作区时自动归组，否则导入为未分组；导入弹窗左侧另有「群体导入」按钮，进入文件夹浏览器后可用勾选/拖动框选/Shift 加选批量选定多个文件/文件夹，统一校验，任一项不合规则整批拒绝，全部通过才一起导入；
- **批量操作**：主列表和迁移弹窗都有勾选框与「全选当前结果」；主列表支持批量归档/取消归档（运行中的会话会汇总后询问一次是否停止并归档），删除仍逐条确认；
- **彻底删除**：删除会话存储文件夹，并清理工作区登记、归档/置顶集合、投影缓存行、绑定定时任务与子代理子会话日志；
- 页面顶栏**只读显示会话存储根目录**（可选中复制）；
- 注册 **`session_manager` Agent 工具**（`list` / `archive` / `unarchive` / `export` / `import` / `import-batch` / `delete`）。

显示/隐藏只使用 DSH 原生归档状态；插件不保存私有会话状态或 `state.json`。

所有数据只在本机流转：插件不发起外部网络请求、不需要管理员权限、不会上传会话数据。插件没有配置项，也不需要任何 API key 或其他凭据。

> ⚠️ **破坏性操作**：「彻底删除」会立即删除会话日志文件，无法撤销；「归档」可恢复，删除不可恢复。

---

### 背景

DSH 把每个会话持久化为压缩 JSONL 日志，存放在其配置的会话存储根目录下（桌面版默认 `%DSH_HOME%\sessions\<project>\<session-id>\`）。Web 侧栏的会话列表来自 Host 会话目录（最终来自持久化存储）。DSH 有内置的「归档」；本插件只使用这个原生归档状态以及 DSH 的存储位置，不维护私有显示状态。

- **归档 / 取消归档**：调用与侧栏原生归档相同的 workspace registry API，两边始终一致；归档运行中的会话会先询问是否停止工作。
- **删除**：按 DSH 快照位置推导会话目录并递归删除，同时清理所有引用该会话 id 的派生状态（工作区登记、归档/置顶集合、投影缓存行、定时任务、子代理子会话日志）。
- **会话迁移 / 导出**：通过原生 Windows 文件夹选择器把所选会话目录复制到用户选择的文件夹（每个会话放到 `<目标>\<编码后的会话文件夹>\`），原会话保留；拒绝把会话存储根目录或其子目录作为目标，也不会覆盖已存在的导出文件夹。
- 所有操作都有安全门（见下）。

### 功能一览

| 功能 | 说明 |
| --- | --- |
| 顶栏入口 | `conversation.header.leading` 槽位，是否有打开会话都可用；图标 + 文字，窄窗口仅图标 |
| 管理页 | 注册在 `main` 槽位的整页面板，通过 `ctx.layout.selectPanel('session-manager')` 打开；两段式（未归档/已归档），段内按最近使用时间倒序 |
| 归档 / 取消归档 | 每行的归档切换按钮，写入与左侧栏原生归档相同的 registry 状态；运行中会话弹出“停止并归档”确认 |
| 彻底删除 | 删除目录 + 清理派生状态；有确认对话框，API/工具路径必须 `confirm: true` |
| 会话迁移 / 导出 | 「会话迁移」打开「会话记录」弹窗：同样两段、同样排序，每行仅标题 + 存储地址 + 勾选框，带搜索框、全选/清空；顶部有「打开会话存放文件夹」按钮；底栏「确定导出」打开 Windows 文件夹选择器并把所选会话文件夹复制到目标 |
| 严格导入 | 「导入会话」只接受单个当前 v4 会话日志文件或只含该文件的导出会话文件夹（与后端压缩模式一致）；校验 zstd 帧/校验和、v4 头部、事件 JSON 与连续 seq，拒绝子代理/旧代格式/额外文件/已存在 ID；裸文件自动套会话 ID 文件夹；cwd 在本机有匹配工作区时自动 attach |
| 群体导入 | 导入弹窗最左侧「群体导入」打开本地文件夹浏览器；可勾选/按住鼠标跨行框选/Shift 加选多个文件与文件夹（可混合），支持全选当前目录；点「检测所选」统一校验，任一项不合规整批拒绝，全部通过后确认才一起导入 |
| 批量操作 | 行勾选框 + 全选当前结果 + 批量归档/取消归档；批量归档遇到运行中会话时汇总确认一次后再停止并归档；删除仍逐条确认 |
| 搜索与分组 | 按标题/工作区路径/会话存储路径/会话 ID 过滤（覆盖两段）；会话标题后以虚化括号显示最近使用时间 |
| 状态徽标 | 带圆点与淡色底的同色边框：运行中（绿色，仅 agent 实际运行时）、已加载（灰色，内存中但空闲）、已归档、已置顶 |
| 存储路径 | 页面顶栏显示根据 DSH 持久化位置推导的存储根目录；每个会话的存储地址在「会话迁移」弹窗里显示；「打开文件夹」只打开这些根目录 |
| Agent 工具 | `session_manager`：`list` / `archive` / `unarchive` / `export` / `import` / `import-batch` / `delete` |
| 国际化 | 中英文界面文案，跟随宿主语言；含插件图标与元数据 |
| 隐私 | 无外部网络请求、无遥测、全部本地 |

### 环境要求

- DSH Desktop **0.2.2-rc.5**（已测试）。其他版本可能可用，但需复验持久化服务与存储布局假设。
- Windows（开发与测试环境为 Windows）。插件只使用 Node.js 内置模块与 Web API；「打开文件夹 / 选择文件 / 选择文件夹」依赖 Windows Explorer 与 Windows PowerShell，仅 Windows 可用；群体导入浏览器属于 Web 界面的一部分；其他平台未测试。
- **不需要管理员权限**：会话数据位于当前用户自己的 DSH home 下（或 DSH 配置的持久化根目录）。

这是一个独立的 MIT 许可 DSH bundle。从本地克隆安装时使用 `link:` 依赖；发布到 npm 是可选的。

### 安装

1. 克隆本仓库（或复制发布包）到**固定目录**，例如：

   ```text
   git clone https://github.com/orz-ing/dsh-session-manager D:\dsh-plugins\session-manager
   ```

   DSH 以 `link:` 方式安装本地 bundle —— 安装后该目录必须保留在原位，否则下次重启 DSH 时插件会“消失”。

2. 安装到 DSH profile。推荐通过 DSH Agent 可用的 Plugin Manager 工具：

   ```text
   plugin_manager  action=install_bundle  target=<本目录绝对路径>
   ```

   （包名：`dsh-session-manager`，行 id：`session-manager`。）

3. 若按钮未立即出现，刷新一次 Web 界面。

4. 点击对话页顶栏左侧的 **会话管理**。

#### 更新

```text
plugin_manager  action=remove_bundle     target=dsh-session-manager
plugin_manager  action=install_bundle    target=<本目录绝对路径>
```

#### 卸载

```text
plugin_manager  action=remove_bundle  target=dsh-session-manager
```

卸载**不会**删除任何会话，也不会改变归档状态；只会移除界面和工具。

### 使用

- **顶栏按钮**：打开会话管理页；`Esc` 关闭页面或取消对话框。
- **两段式列表**：从上到下依次为 **未归档**、**已归档**；每段内部按最近使用时间倒序。标题后的虚化括号是最近使用时间（一周内用相对时间，更早显示日期）。
- **会话行**：显示标题 + 最近使用时间、创建时间、大小和带底色的状态徽标（已归档 / 已置顶 / 运行中 / 已加载）。绿色 **运行中** 徽标仅在该会话的 agent 实际运行时出现；灰色 **已加载** 徽标表示会话已在 Host 内存中但处于空闲。可用操作取决于状态：
  - *归档 / 取消归档* —— 与左侧栏原生归档共享同一状态；运行中的会话会先询问是否停止工作；
  - *彻底删除* —— 弹出确认框，需勾选「我已了解此操作不可撤销」后删除按钮才可用。
- **刷新**：重新读取会话存储。删除成功后插件还会调用客户端会话服务（`ctx.sessions.refresh()`），侧栏列表无需刷新页面即可同步；归档状态额外从宿主 workspace 快照实时读取，因此从左侧栏归档/取消归档会立即反映到本页。
- **会话迁移**：管理页顶栏的「会话迁移」按钮打开标题为「会话记录」的上层弹窗。列表使用与外面完全相同的两段式分组和最近使用时间排序，并带有自己的搜索框（匹配标题、存储地址、工作区与会话 ID）、「全选当前结果」「清空选择」；每行只有会话名称 + 存储地址和一个右侧勾选框；没有归档/删除按钮，也不显示会话 ID。弹窗顶部右侧有「打开会话存放文件夹」按钮（打开推导出的会话存储根目录）。勾选一个或多个会话后点底栏「确定导出」，会打开 Windows 文件夹选择器；选定目标文件夹后，每个所选会话的文件夹会被复制到 `<目标>\<会话文件夹>\`。原会话保留不动；若目标里已存在同名文件夹则拒绝覆盖。
- **选择与批量**：页面工具栏提供「全选当前结果」「清空选择」，以及针对已勾选行的批量归档/取消归档。批量归档先处理空闲会话，遇到运行中的会话会汇总后询问一次是否「停止并归档」；不提供批量删除。
- **导入会话**：顶栏「导入会话」按钮打开弹窗，可选择一个**会话文件**或一个**导出的会话文件夹**；先校验并预览（来源、类型、会话 ID、原工作区、导入位置、工作区匹配），确认后才复制。严格规则：
  - 仅当前 **v4** 格式：`session.v4.jsonl` 或 `session.v4.jsonl.zstd`，且扩展名必须与当前 DSH 后端的压缩模式一致（从现有会话检测；默认 zstd）；
  - 直接选文件时，文件名必须恰为该规范名；导入会自动用会话 ID 建文件夹并对齐 `<存储根>\<projectKey(cwd)>\<编码后的会话 ID>\`；
  - 选文件夹时，文件夹里必须**恰好只有一个**这样的日志文件、不能有其它文件，文件夹名必须等于编码后的会话 ID；
  - 完整校验：zstd 帧结构与校验和、头部（严格 v4 字段、顶层非子代理、无 parentSession、delegationDepth 0）、合法 UTF-8 且以换行结尾、每一行事件都是含 type/time/data 的合法 JSON 且 seq 从 0 连续递增；
  - 会话 ID 不能已存在（磁盘/DSH 持久化/内存），目标目录不能存在；不覆盖任何已存在内容；
  - 保留原始 cwd：本机若有工作区解析到同一路径则 `attachSession` 归组，否则仍导入但为未分组并在预览中提示；符号链接、旧代格式、多文件导出目录、额外文件一律拒绝。
  - 异机说明：DSH 会话头的 cwd 不可变，导入不会改工作区；只有本机存在相同工作区路径时才能自动归组。
- **群体导入**：导入弹窗最左侧「群体导入」按钮打开文件夹浏览器。路径框输入后回车/「转到」、上级、刷新、双击文件夹进入；目录项按文件夹优先排序。可用勾选框逐项选择、按住鼠标跨行拖动连续框选、Shift 点击追加范围；提供「全选当前目录」「清空选择」。点击「检测所选」会把选中的所有路径（文件/文件夹可混合）逐一严格校验；**只要有任意一项不合规，整批拒绝且不导入任何内容**。全部通过后显示预览（来源、会话 ID、工作区匹配），确认后整批导入；复制阶段失败会回滚已写入的目标。两个单体按钮（会话文件 / 会话文件夹）保留作为保底。
- **存储路径**：页面顶栏显示从 DSH 持久化位置推导出的会话存储根目录；每个会话的存储地址在「会话迁移」弹窗里显示。

#### Agent 工具

| 动作 | 参数 | 效果 |
| --- | --- | --- |
| `list` | — | 列出会话及 id、标题、工作区、大小、最近使用/创建时间、运行中/已加载/已归档/已置顶标记和会话存储根路径 |
| `archive` | `sessionId`、可选 `stopActivity` | 写入与侧栏归档相同的归档集合；有运行中工作时拒绝，除非 `stopActivity: true` |
| `unarchive` | `sessionId` | 从归档集合移除（恢复侧栏默认视图） |
| `export` | `sessionIds`、`targetDir` | 把所选会话文件夹复制到会话存储根目录之外的绝对路径目标；原会话不变 |
| `import` | `importPath` | 严格校验一个 v4 会话日志文件或导出的单会话文件夹并复制进会话库（裸文件自动套文件夹），cwd 有匹配工作区时 attach |
| `import-batch` | `importPaths` | 校验全部选中项后整批导入；任一项不合规整批拒绝，复制失败回滚 |
| `delete` | `sessionId`、`confirm: true` | 永久删除会话记录；缺 `confirm: true` 会被拒绝 |

工具描述要求 AI 只在用户明确点名某会话时归档/删除/导入，且删除前必须得到用户明确确认；导出仅在用户要求时执行；批量导入只针对用户明确选中的项目。

### 安全模型

- **归档一致性**：归档/取消归档调用 `workspaceRegistry.archiveSession` / `unarchiveSession`——即侧栏读取的同一个归档集合，因此侧栏会同步隐藏/恢复该行；运行中的会话不会被静默停止：页面先询问，Agent 工具则要求显式 `stopActivity: true`（首次调用会返回 HTTP 409 活动拒绝）。
- **删除前拒绝运行中的会话**：检查 `ctx.sessions.get(id)`、Agent 注册表与 `workspace/session-activity` 事件瀑布；有运行中的回合、子代理或任务即拒绝（HTTP 409）。
- **删除前取得写所有权**：对每个待删会话执行 `sessionPersistence.open(id, 'write')`，删除后释放。Windows 上会话写锁是**命名内核信号量**（不占文件句柄），`fs.rm` 不会因“正在运行”而失败；显式取得写所有权消除了这个竞态。
- **路径校验**：会话目录取自 DSH 持久化快照的 `location.path`（必须是绝对路径、位于某个存储根下且目录名等于编码后的会话 id，拒绝符号链接/非目录）；仅有快照没有 location 时才回退到 `<DSH_HOME>/sessions` 的 JSONL 布局，并做同样的 basename/符号链接校验。
- **导入严格且先校验后写入**：不会复制未校验的文件；校验当前 v4 格式、与后端一致的压缩模式、zstd 帧/校验和、头部结构、事件 JSON 与 seq 连续性、单文件目录形态、符号链接、已存在 ID、目标冲突；坏文件被拒绝时会话库不受影响。群体导入先校验全部选中项，任一项不合规则整批拒绝；复制使用临时目录暂存，复制失败会回滚已写入目标。只支持顶层会话（不含子代理/子会话）、当前 v4 日志，且不改变会话 cwd。
- **导出只复制不移动**：会话迁移/导出不会移动或删除原会话；拒绝把任何会话存储根目录或其子目录作为目标，拒绝覆盖已存在的导出目标，并拒绝复制会话目录中的符号链接。文件夹选择器通过 Windows PowerShell 的 STA `FolderBrowserDialog` 实现；「打开文件夹」只对推导出的存储根目录调用资源管理器。
- **两段确认**：HTTP 路由与 Agent 工具都要求 `confirm: true`；Web 端还需要勾选确认框。
- **子代理保护**：内部子代理会话（`origin: subagent`）不展示、不能单独删除；删除父会话只会级联删除其自身的子代理日志。
- **不自动提权**：全部操作在当前用户权限内完成；失败时返回明确错误，绝不触发 UAC。

### 涉及的数据

| 数据 | 位置 |
| --- | --- |
| 会话日志 | DSH 持久化根（由各快照的 `location.path` 推导；默认 `%DSH_HOME%\sessions\<projectKey(cwd)>\<encodedSessionId>\session[.vN].jsonl[.zstd]`） |
| 工作区登记（归档/置顶/记账） | `%DSH_HOME%\storages\workspace.json` —— 通过公开的 workspace Registry API |
| 投影缓存 | `%DSH_HOME%\storages\session_projcache` —— 删除会话时 best-effort 清理 |
| 定时任务 | `%DSH_HOME%\storages\schedule.json` —— 删除会话时 best-effort 清理 |
| HTTP API | `/session-manager/api/{list,archive,unarchive,export,import,import-batch,import/inspect,import/inspect-batch,browse,pick-file,open-folder,pick-folder,delete}` —— 同源路由，受 DSH connection 信任围栏保护 |

插件**不保留任何私有状态文件**。**不会**触碰：附件（内容寻址、可能被共享）、用户自建备份（`*.bak-*`、`session-backups-*`）、工作区目录、其他会话。

### 迁移性与限制

- **存储根跟随 DSH**：会话目录从 `sessionPersistence` 快照的 `location.path` 解析；`<DSH_HOME>/sessions` 仅在快照没有绝对 location 时作为回退。只要后端保持“每会话一个目录”的布局，配置了不同 JSONL 根目录的部署无需改代码也能使用。
- **版本耦合**：目录操作仍假设 DSH 的每会话目录布局（`<root>/<project>/<encoded session id>/<log file>`）与 workspace registry API。导入还限定当前 v4 日志格式与后端压缩模式，未来 DSH 格式升级会被明确拒绝（不会写坏数据），直到更新校验器。若未来 DSH 改变布局或服务，可能需要适配；列表会安全地显示 `dirExists=false` 或返回错误，而不是乱碰路径。
- **Windows 限定操作**：打开存储文件夹与原生导出/导入的文件/文件夹选择器使用 `explorer.exe`/Windows PowerShell；其他平台未测试。群体导入浏览器属于 Web 界面。
- **显示状态只由归档控制**：没有单独的隐藏会话状态；请使用归档与侧栏的已归档视图。

### 目录结构

```text
.
├── package.json         # DSH bundle 清单（Host + Client 入口）
├── cordis.patch.yml     # 插入 session-manager 行
├── index.js             # Host 半边：路由、列表、归档/取消归档、单个/批量导入/导出、删除、文件/文件夹选择、目录浏览、Agent 工具
├── client.js            # Client 半边：顶栏按钮 + 管理页（选择/批量）+ 会话迁移/导入/群体导入弹窗（React，无构建步骤）
├── locale/{en,zh}.json
├── icon.svg
├── docs/                # 设计与安全说明（尽量与代码保持同步）
└── README.md / README.zh.md
```

### 文档

- [设计说明](docs/DESIGN.md) —— 架构、存储布局、导入校验与界面流程。
- [安全说明](docs/SECURITY.md) —— 数据处理、外部进程、破坏性操作防护与威胁模型。

提交 issue 时请使用合成示例，不要附上真实会话日志、个人路径或 API key。

### 开发

无依赖、无构建步骤。修改 `index.js`（Host）或 `client.js`（Client）后，对两个文件执行 `node --check`，再卸载并重新安装 bundle，刷新 Web 界面即可。

### 许可

MIT — 见 `LICENSE`。

---

## English

It works with DSH's own services and storage instead of keeping private session state:

- the session list and titles come from `sessionPersistence` / `sessionQuery`;
- archive state comes from `workspaceRegistry` — the same set the sidebar's native archive control reads and writes;
- each session's storage directory is taken from its persistence snapshot's `location.path`, so a custom persistence root is followed automatically (`<DSH_HOME>/sessions` is only a fallback when a snapshot has no location).

### Features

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

### Background

DSH persists every chat session as a compressed JSONL log under its configured session store (for the default desktop deployment: `%DSH_HOME%\sessions\<project>\<session-id>\`). The Web sidebar builds its session list from the Host session catalog, which in turn lists the persistence store. DSH offers a built-in native *archive* flag; the plugin uses only that native flag and keeps no private visibility state.

- **Archive / unarchive** calls the workspace registry API used by the sidebar archive control, so both surfaces always agree; archiving a running session asks before stopping its work.
- **Delete** recursively removes the session directory derived from DSH's snapshot location and cleans every derived reference to that session id (workspace accounting, archive/pin sets, projection-cache row, schedules, and subagent descendant logs).
- **Migrate/export** copies selected session directories into a user-chosen folder via the native Windows folder picker (each into `<target>\<encoded session folder>\`), leaving the originals in place; it refuses targets inside any session store root and never overwrites an existing exported folder.

### Feature matrix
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

### Requirements

- DSH Desktop **0.2.2-rc.5** (tested). Other versions may work, but the persistence services and storage layout assumptions should be re-verified.
- Windows (developed and tested on Windows). The plugin only uses Node.js built-in modules and Web APIs; opening the storage folder and the native export/import file and folder pickers use Windows Explorer and Windows PowerShell, so those actions are Windows-only. The group-import folder browser is part of the Web UI; other platforms are untested.
- No administrator rights required: sessions live under the user's own DSH home directory (or wherever DSH's persistence root is configured).

This is a standalone MIT-licensed DSH bundle. Installing it from a local clone uses a `link:` dependency; publishing it to npm is optional.

### Install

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

#### Update

```text
plugin_manager  action=remove_bundle     target=dsh-session-manager
plugin_manager  action=install_bundle    target=<absolute path to this folder>
```

#### Uninstall

```text
plugin_manager  action=remove_bundle  target=dsh-session-manager
```

Uninstalling the plugin does **not** delete any session or change archive flags; it only removes the UI and tool.

### Usage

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

#### Agent tool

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

### Safety model

- **Archive consistency**: archive/unarchive go through `workspaceRegistry.archiveSession` / `unarchiveSession` — the exact archive set the sidebar reads — so the sidebar hides or restores the row accordingly. A running session is never silently stopped: the page asks, and the tool requires `stopActivity: true` after an explicit activity refusal (HTTP 409).
- **No live sessions for delete**: delete first checks `ctx.sessions.get(id)`, the agent registry and the `workspace/session-activity` waterfall; any running turn, subagent or job refuses the operation (HTTP 409).
- **Write ownership before delete**: each target is opened with `sessionPersistence.open(id, 'write')` before removal and released afterwards. On Windows the session write lock is a named kernel semaphore (not a file handle), so `fs.rm` would *not* fail for a running session — the explicit ownership claim closes that race.
- **Path validation**: storage directories come from DSH's persistence snapshot `location.path` (validated to be an absolute file under a store root whose directory name matches the encoded session id, non-symlink directory); when no location is present the default `<DSH_HOME>/sessions` JSONL layout is used with the same basename/symlink checks.
- **Import is strict and pre-validated**: it never copies an unvalidated file; it checks the current v4 format, backend compression match, zstd frames/checksums, header shape, event JSON/seq continuity, single-file folder shape, symlinks, existing IDs and target collisions before writing. A bad file is rejected while the session store is untouched. Group import validates every selected item first and rejects the entire batch if any fails; imported copies are staged in temporary directories and rollback on copy failure. Import is limited to top-level sessions (no subagents/children), current v4 logs only, and does not change the session's cwd.
- **Export is copy-only**: migration/export never moves or deletes originals; it refuses a target inside any session store root, refuses existing destination folders, and rejects symlinks encountered in a session directory. The folder picker runs Windows PowerShell's STA `FolderBrowserDialog`; the “open folder” action opens only the derived storage root(s) with Explorer.
- **Two-step confirmation**: the HTTP route and Agent tool require `confirm: true`; the UI additionally requires a checkbox.
- **Subagent protection**: internal subagent sessions (`origin: subagent`) are not listed and cannot be deleted directly; deleting a parent session cascades only to its own subagent logs.
- **No elevation**: every operation stays within the current user's privileges; failures return clear errors and never trigger UAC.

### Data

| Data | Location |
| --- | --- |
| Session logs | DSH persistence root (from each snapshot's `location.path`; default `%DSH_HOME%\sessions\<projectKey(cwd)>\<encodedSessionId>\session[.vN].jsonl[.zstd]`) |
| Workspace registry (archive/pin/accounting) | `%DSH_HOME%\storages\workspace.json` — via the public workspace Registry API |
| Projection cache | `%DSH_HOME%\storages\session_projcache` — best-effort cleanup on delete |
| Schedules | `%DSH_HOME%\storages\schedule.json` — best-effort cleanup on delete |
| HTTP API | `/session-manager/api/{list,archive,unarchive,export,import,import-batch,import/inspect,import/inspect-batch,browse,pick-file,open-folder,pick-folder,delete}` — same-origin routes behind the DSH connection trust fence |

The plugin keeps **no private state file**. **Not** touched: attachments (content-addressed, possibly shared), user-created session backups (`*.bak-*`, `session-backups-*`), workspace directories, or any other session.

### Portability and limitations

- **Storage root follows DSH**: session directories are resolved from `sessionPersistence` snapshots' `location.path`; `<DSH_HOME>/sessions` is only a fallback when no absolute location exists. A deployment that configures a different JSONL root works without code changes as long as the backend keeps its per-session directory layout.
- **Version coupling**: directory operations still assume DSH's per-session directory layout (`<root>/<project>/<encoded session id>/<log file>`) and the workspace registry API. Import is additionally limited to the current v4 log format and the backend's compression mode, so a future DSH format version will be rejected (not corrupted) until the plugin's validator is updated. A future DSH version that changes the layout or services may require changes; listings fall back to `dirExists=false` / safe errors rather than touching arbitrary paths.
- **Windows-only UI actions**: opening the storage folder and the native export/import file/folder pickers use `explorer.exe` and Windows PowerShell; other platforms are untested.
- **Visibility is archive-only**: there is no separate hidden-session state; use archive (and the sidebar's archived view) instead.

### Repository layout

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

### Documentation

- [Design notes](docs/DESIGN.md) — architecture, storage layout, import validation, and UI flow.
- [Security notes](docs/SECURITY.md) — data handling, external processes, destructive-operation guards, and threat model.

When reporting an issue, use synthetic examples; never include real session logs, personal paths, or API keys.

### Development

There are no dependencies or build step. Edit `index.js` (Host) or `client.js` (Client), run `node --check` on both files, then remove and reinstall the bundle and refresh the Web UI.

### License

MIT — see `LICENSE`.
