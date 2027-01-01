# pnpm store cleaner for DSH

DeepSeek Harness（DSH）插件：**pnpm store 孤立依赖清理面板**。在插件管理页新增「pnpm store 清理」标签页，用于查看 pnpm store 中不再被引用的孤立依赖文件；执行清理前先生成整次快照并校验，清理失败或结果异常时可仅恢复 store。

版本 0.1.3 · Apache-2.0 License

## 功能

- **只读扫描**：读取当前 profile 的 pnpm store（v11 布局），按硬链接数区分孤立文件（`nlink == 1`）与共享文件（`nlink > 1`），并汇总孤立文件数、字节数、共享保留数、未归属数。
- **清理列表**：展示每个孤立文件的相对路径、状态、包名@版本、归属插件（中文名 + 包名）、字节数、筛选命中。
- **两级筛选预览**：一级按插件名称（读取已装包 `locale/zh.json` 的 `meta.title`，缺失时回退包名），二级按所选插件的版本号联动；**筛选只改变列表展示，不改变实际清理集合**，界面已标注。
- **导出**：清理列表可导出 JSON / CSV。
- **整次快照**：执行清理前把全部孤立文件与 `index.db` 真实复制到快照目录并逐文件 SHA-256 校验；清理前会检测 store 是否在快照后发生变化。
- **执行清理**：以 `--store-dir <store 所在目录的父目录>` 调用 pnpm 官方 `store prune`（先经 `pnpm store path` 解析并核对为当前目标 store），执行前校验目标路径、备份一致性与孤立集合。
- **仅恢复 store**：从快照恢复文件与 `index.db` 并做哈希校验；清理后的新变化若与快照冲突，默认拒绝覆盖（可勾选强制覆盖）。
- **快照管理**：列出磁盘快照（名称、创建时间、文件数、实际占用），支持单条删除与删除全部，均带页内二次确认。

## 截图

![扫描结果与清理列表](assets/screenshot-1.png)

![执行预览与清理结果](assets/screenshot-2.png)

截图由本仓库根目录的 `screenshots.json` 声明（插件市场详情页使用，1–8 张相对路径图）。

## 安装

### 通过 npm 安装到 DSH profile（推荐）

插件已发布到 npm registry（`@sadffgsrt/dsh-pnpm-store-cleaner`，最新版本见 [npmjs](https://www.npmjs.com/package/@sadffgsrt/dsh-pnpm-store-cleaner)）。用 DSH 自带的插件命令把它装进指定 profile：

```bash
dsh plugin --profile desktop add @sadffgsrt/dsh-pnpm-store-cleaner
```

`--profile` 换成你要安装的 profile 名（DSH 桌面版默认是 `desktop`）。命令等价于在该 profile 目录下执行 `pnpm add @sadffgsrt/dsh-pnpm-store-cleaner`，安装完成后重启 DSH 或刷新插件，即可在插件页看到「pnpm store 清理」标签页。

> 安装包版本由 `engines` 约束：DSH 桌面版 `0.4.0-rc.1` 及以上、Node `^22.19.0 || >=24.0.0`。

### 作为目录插件安装

1. 在 DSH 中打开 **插件** 页。
2. 点击右上角 **添加插件**，选择本地目录（即本仓库根目录 `dsh-pnpm-store-cleaner/` 或克隆后的目录）。
3. 安装完成后，插件页顶部会出现「pnpm store 清理」标签页。

### 从压缩包安装

`npm pack` 生成的 `sadffgsrt-dsh-pnpm-store-cleaner-0.1.3.tgz` 解压后，按上面的「添加插件」选择解压出的目录。

也可以直接下载 GitHub Release（v0.1.3）的附件 `sadffgsrt-dsh-pnpm-store-cleaner-0.1.3.tgz`：
<https://github.com/sadffgsrt/pnpm-store/releases/download/v0.1.3/sadffgsrt-dsh-pnpm-store-cleaner-0.1.3.tgz>

> 本插件没有运行时第三方依赖（仅使用 Node 内置模块与宿主提供的 React 等模块），无需 `npm install`。

## 使用

1. 打开 **插件 → pnpm store 清理**。
2. 点击 **扫描**，查看孤立文件总数、字节数与清理列表。
3. 可选：点击一级插件名称（如「WSL 执行环境」）与二级版本号做筛选预览。
4. 点击 **生成快照并校验**（或直接点击 **确认执行清理**，会先自动生成并校验快照）。
5. 在页内确认卡片中点击 **确认执行清理**，插件将：
   - 校验快照完整性、目标 store 路径；
   - 重新扫描确认孤立集合与快照清单完全一致（不一致则拒绝并提示重建快照）；
   - 调用 pnpm `store prune` 并展示清理前后文件数、释放字节、退出码。
6. 如需回退，在结果区点击 **回退（仅恢复 store）**，确认后恢复文件与 `index.db` 并校验哈希。

## Host 路由

所有路由挂在 `/dsh-pnpm-store-cleaner` 下：

| 路由 | 方法 | 说明 |
|---|---|---|
| `/status` | GET | 当前 profile、store、任务状态与最近快照 |
| `/scan` | POST | 只读扫描，返回清理列表、汇总与插件中文名映射 |
| `/snapshot` | POST | 生成整次快照并校验；需 `confirm:true` |
| `/prune` | POST | 校验快照与孤立集合后执行 `pnpm store prune`；需 `confirm:true` |
| `/restore` | POST | 从快照恢复 store 并校验；需 `confirm:true`；冲突默认拒绝 |
| `/export` | POST | 导出清理列表 JSON / CSV |
| `/snapshots` | GET | 列出磁盘快照（文件名、创建时间、文件数、字节数） |
| `/delete-snapshot` | POST | 删除指定快照目录；需 `confirm:true`；仅接受快照根目录下的 `snapshot-<时间戳>` |

## 安全约束

- 扫描阶段不写 store；读取 `index.db` 时先复制到临时目录再只读打开。
- 执行清理前必须已有通过 SHA-256 校验的快照，且快照记录的 store 路径与当前 store 一致。
- 执行清理前重新扫描，孤立集合与快照清单不一致（新增或消失）时拒绝清理。
- `pnpm store prune` 以 `--store-dir <store 所在目录的父目录>` 调用 pnpm；调用前先执行 `pnpm store path` 核对解析结果与目标 store 一致，不一致则拒绝清理。
- 回退只恢复 store 文件与 `index.db`，不重建 profile 的 `node_modules` 硬链接，不恢复插件注册状态。
- 回退遇到冲突默认不覆盖，需用户勾选强制覆盖。
- 删除快照前必须经过页内二次确认；删除是永久的，不影响 store 本身。

## 环境要求

- DSH 桌面版 `0.4.0-rc.1` 及以上（`engines.dsh: ^0.4.0-rc.1`）
- Node `^22.19.0 || >=24.0.0`
- Windows 桌面版 profile 与 pnpm 11

## 目录结构

```
dsh-pnpm-store-cleaner/
├── package.json          插件清单（bundle patch + client + engines.dsh）
├── cordis.patch.yml      插入 id=dsh-pnpm-store-cleaner 的插件行
├── index.js              Host 入口：注册 /dsh-pnpm-store-cleaner/* 路由
├── lib/
│   ├── msgpack.js        msgpackr record 解码（读取 pnpm 11 index.db）
│   ├── scan.js           只读扫描 store / profile / 索引
│   ├── list.js           清理列表构建、归属解析、筛选预览
│   ├── plugin-names.js   插件中文名解析（读取 locale/zh.json 的 meta.title）
│   ├── store-ops.js      快照、校验、prune、仅 store 回退、快照列表与删除
│   └── client.js         Client 面板（plugins.tab）
├── locale/               中英文元数据（zh-CN.json、zh.json、en.json）
├── assets/
│   ├── icon.svg          插件图标（36×36，透明背景）
│   ├── icon-180.png      市场卡片图标位图（180×180，透明背景）
│   ├── screenshot-1.png  截图：扫描结果与清理列表
│   └── screenshot-2.png  截图：执行预览与清理结果
├── screenshots.json      市场截图声明（相对路径，1–8 张）
├── SECURITY.md           安全政策
├── test/sandbox-test.mjs 合成沙箱测试
├── CHANGELOG.md
└── LICENSE
```

## 测试

```bash
node test/sandbox-test.mjs
```

沙箱测试在临时目录构造合成 store（含孤立文件、共享文件与伪 `index.db`），验证扫描、快照、校验、恢复、冲突检测与筛选预览语义，不触碰真实 store。

## 已知限制

- 首版仅支持单机、单 profile、Windows 桌面版与 pnpm 11。
- 回退只恢复 store（文件与 `index.db`），不恢复 profile 的 `node_modules` 硬链接与插件注册状态。
- 暂停插件自动更新接口尚未接入；长任务未提供进度条。
- 没有中文 `meta.title` 的插件在筛选与展示中回退显示包名。
- 尚未提供任意历史版本查询与按版本精确清理（当前选择器仅作筛选预览）。

## 许可

Apache License 2.0，见 [LICENSE](./LICENSE)。
