# Changelog

本文件记录 pnpm store 清理插件的版本变更。

## 0.1.3 (2027-01-01)

修复包内命名不一致：npm 已以 `@sadffgsrt/dsh-pnpm-store-cleaner` 发布 0.1.2，但包内 `cordis.patch.yml` 的 `name` 与 `lib/client.js` 的 `id` 仍指向旧名 `@local/dsh-pnpm-store-cleaner`。本版将三处名称统一为 `@sadffgsrt/dsh-pnpm-store-cleaner`；无功能变更。0.1.2 已发布不可覆盖，故以 0.1.3 重新发布。

### 修正

- `cordis.patch.yml` 的 `name` 由 `@local/dsh-pnpm-store-cleaner` 改为 `@sadffgsrt/dsh-pnpm-store-cleaner`。
- `lib/client.js` 的模块 `id` 由 `@local/dsh-pnpm-store-cleaner` 改为 `@sadffgsrt/dsh-pnpm-store-cleaner`。
- 两份源码的 `package.json` 统一为 `@sadffgsrt/dsh-pnpm-store-cleaner@0.1.3`（`private: false`）。
- README 版本行、压缩包文件名与 GitHub Release 链接更新为 0.1.3。

## 0.1.2 (2027-01-01)

维护性重新打包：把 0.1.1 之后 main 上的文档与仓库资源更新纳入 tarball；无功能变更（代码与 0.1.1 相同）。保留 v0.1.1 的 tag 与 Release 附件不变。

### 文档

- README 新增「截图」一节（`assets/screenshot-1.png`、`assets/screenshot-2.png`，由根目录 `screenshots.json` 声明）。
- README「从压缩包安装」补充 GitHub Release 附件下载链接（更新为 v0.1.2）。
- README「目录结构」补齐 `assets/icon-180.png`、`screenshots.json`、`SECURITY.md`。
- README / CHANGELOG 的 `--store-dir` 表述与 `lib/store-ops.js` 对齐（以 store 所在目录的父目录传入，并用 `pnpm store path` 核对）。

### 打包

- `package.json` 的 `files` 新增 `SECURITY.md`；tarball 由 16 个文件增至 20 个（新增 `assets/icon-180.png`、`assets/screenshot-1.png`、`assets/screenshot-2.png`、`SECURITY.md`）。
- `test/` 仍不进入 npm 打包内容；包名仍为 `@local/dsh-pnpm-store-cleaner`，仍为 `private: true`，许可证仍为 Apache-2.0。

## 0.1.1 (2026-12-31)

版本号递增的维护性发布，无功能变更（代码与 0.1.0 相同）。

### 修正

- README「从压缩包安装」的包文件名改为 `npm pack` 实际生成的 `local-dsh-pnpm-store-cleaner-0.1.1.tgz`（原写 `pnpm-store-cleaner-0.1.0.tgz`，与实际文件名不一致）。

### 不变

- 包名仍为 `@local/dsh-pnpm-store-cleaner`，仍为 `private: true`，许可证仍为 Apache-2.0。
- `test/` 不进入 npm 打包内容（`files` 未包含 `test`），tarball 仍为 16 个文件。
- 已知限制与 0.1.0 相同，见下一条 0.1.0 记录。

## 0.1.0 (2026-12-31)

首个公开版本。

### 新增

- 只读扫描当前 profile 的 pnpm store（v11 布局），区分孤立文件（`nlink == 1`）与共享文件（`nlink > 1`），汇总孤立文件数、字节数、共享保留数、未归属数。
- 清理列表：文件路径、状态、包名@版本、归属插件（中文名 + 包名）、字节数、筛选命中；支持分页。
- 两级筛选预览：一级按插件名称（读取已装包 `locale/zh.json` 的 `meta.title`，缺失时回退包名），二级按所选插件的版本号联动；筛选只影响列表展示，不改变执行集合。
- 导出清理列表为 JSON / CSV。
- 执行前整次快照：复制孤立文件与 `index.db`，逐文件 SHA-256 校验；快照后可检测 store 漂移。
- 执行清理：以 `--store-dir <store 所在目录的父目录>` 调用 pnpm 官方 `store prune`（先经 `pnpm store path` 解析并核对为当前目标 store），执行前校验目标路径、备份一致性与孤立集合。
- 仅恢复 store 的回退：文件 + `index.db` 哈希校验，冲突默认不覆盖（可勾选强制覆盖）。
- 快照管理：列出磁盘快照（名称、创建时间、文件数、实际占用）、单条删除与删除全部，均带页内二次确认。
- 主题：跟随宿主明暗配色，全部使用 `--dsw-alias-*` 主题 token。

### 已知限制

- 首版仅支持单机、单 profile、Windows 桌面版与 pnpm 11。
- 回退只恢复 store（文件与 `index.db`），不恢复 profile 的 `node_modules` 硬链接与插件注册状态。
- 暂停自动更新接口尚未接入；长任务未提供进度条。
- `meta.title` 缺失中文标题的插件会回退显示包名（不编造映射）。
