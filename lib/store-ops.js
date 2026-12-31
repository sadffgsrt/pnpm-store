/**
 * Snapshot / prune / restore for the pnpm store (v11 layout).
 *
 * Safety rules (PRD v0.5):
 *  - A snapshot of every orphan file (nlink == 1) plus `index.db` is taken and
 *    SHA-256 verified BEFORE any deletion.
 *  - Prune is delegated to pnpm's own `store prune` with an explicit
 *    `--store-dir`; the resolved store path must equal the target.
 *  - Rollback restores ONLY the store files + index.db and verifies hashes;
 *    it never touches the profile's node_modules or plugin registration.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { ORPHAN, scanStoreFiles, isSqliteFile } from './scan.js'

const HASH_ALGO = 'sha256'

export function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash(HASH_ALGO)
    const stream = fs.createReadStream(filePath)
    stream.on('error', reject)
    stream.on('data', chunk => hash.update(chunk))
    stream.on('end', () => resolve(hash.digest('hex')))
  })
}

export function copyFileReal(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.copyFileSync(src, dst) // real copy, never a hard link
}

/**
 * Take a snapshot of the current orphan set + index.db into `snapshotDir`.
 * Returns a manifest written to `manifest.json`.
 */
export async function createSnapshot({ storeDir, snapshotDir, log = () => {} }) {
  const scan = scanStoreFiles(storeDir)
  if (scan.errors.length > 0) {
    throw new Error(`store 扫描存在错误，拒绝生成快照: ${scan.errors.slice(0, 3).join('; ')}`)
  }
  const orphans = scan.files.filter(f => f.state === ORPHAN)
  if (orphans.length === 0) {
    return { empty: true, manifest: null }
  }
  const filesRoot = path.join(storeDir, 'files')
  const payloadRoot = path.join(snapshotDir, 'payload', 'files')
  const manifest = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    storeDir,
    files: [],
    totalBytes: 0,
  }
  log(`快照: 复制 ${orphans.length} 个孤立文件到 ${payloadRoot}`)
  let done = 0
  for (const f of orphans) {
    const src = path.join(filesRoot, f.relPath)
    const dst = path.join(payloadRoot, f.relPath)
    copyFileReal(src, dst)
    const hash = await sha256File(dst)
    const srcHash = await sha256File(src)
    if (hash !== srcHash) {
      throw new Error(`快照校验失败: ${f.relPath} 复制后哈希不一致`)
    }
    manifest.files.push({ path: f.relPath, bytes: f.bytes, nlink: f.nlink, sha256: hash })
    manifest.totalBytes += f.bytes
    done++
    if (done % 500 === 0) log(`快照: 已校验 ${done}/${orphans.length}`)
  }
  // index.db snapshot (real copy) + hash
  const dbPath = path.join(storeDir, 'index.db')
  if (!fs.existsSync(dbPath) || !isSqliteFile(dbPath)) {
    throw new Error(`索引文件缺失或不是有效的 SQLite: ${dbPath}`)
  }
  const dbCopy = path.join(snapshotDir, 'payload', 'index.db')
  copyFileReal(dbPath, dbCopy)
  const dbHash = await sha256File(dbCopy)
  const dbSrcHash = await sha256File(dbPath)
  if (dbHash !== dbSrcHash) {
    throw new Error('快照校验失败: index.db 复制后哈希不一致')
  }
  manifest.index = { path: 'index.db', bytes: fs.statSync(dbCopy).size, sha256: dbHash }
  fs.mkdirSync(snapshotDir, { recursive: true })
  fs.writeFileSync(path.join(snapshotDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
  log(`快照完成: ${orphans.length} 个文件 / ${manifest.totalBytes} 字节`)
  return { empty: false, manifest }
}

/** Verify every file listed in a snapshot manifest against disk. */
export async function verifySnapshot(snapshotDir) {
  const manifestPath = path.join(snapshotDir, 'manifest.json')
  if (!fs.existsSync(manifestPath)) throw new Error('快照缺少 manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const payloadRoot = path.join(snapshotDir, 'payload', 'files')
  for (const entry of manifest.files || []) {
    const p = path.join(payloadRoot, entry.path)
    if (!fs.existsSync(p)) throw new Error(`快照文件缺失: ${entry.path}`)
    const h = await sha256File(p)
    if (h !== entry.sha256) throw new Error(`快照文件哈希不匹配: ${entry.path}`)
  }
  if (manifest.index) {
    const db = path.join(snapshotDir, 'payload', manifest.index.path)
    if (!fs.existsSync(db)) throw new Error('快照缺少 index.db')
    const h = await sha256File(db)
    if (h !== manifest.index.sha256) throw new Error('快照 index.db 哈希不匹配')
  }
  return manifest
}

/** Read a snapshot's manifest.json, or null when missing/unreadable. */
export function readSnapshotManifest(snapshotDir) {
  const manifestPath = path.join(snapshotDir, 'manifest.json')
  if (!fs.existsSync(manifestPath)) return null
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    return manifest && Array.isArray(manifest.files) ? manifest : null
  } catch {
    return null
  }
}

/**
 * Find the newest usable snapshot for `storeDir` under `snapshotRoot`.
 * Used after a Host restart, when in-memory state is gone but the snapshot
 * payload is still on disk.
 */
export function findLatestSnapshot(snapshotRoot, storeDir) {
  if (!fs.existsSync(snapshotRoot)) return null
  let best = null
  for (const name of fs.readdirSync(snapshotRoot)) {
    if (!name.startsWith('snapshot-')) continue
    const dir = path.join(snapshotRoot, name)
    const manifest = readSnapshotManifest(dir)
    if (!manifest) continue
    if (storeDir && path.resolve(String(manifest.storeDir || '')).toLowerCase() !== path.resolve(storeDir).toLowerCase()) continue
    if (!best || new Date(manifest.createdAt || 0) > new Date(best.manifest.createdAt || 0)) {
      best = { dir, manifest }
    }
  }
  if (!best) return null
  return {
    dir: best.dir,
    createdAt: best.manifest.createdAt,
    files: best.manifest.files.length,
    totalBytes: best.manifest.totalBytes,
  }
}

/**
 * List every snapshot directory under `snapshotRoot`, newest first.
 * @param {string} snapshotRoot
 * @returns {{ dir: string, name: string, createdAt: string|null, files: number, totalBytes: number, bytes: number, storeDir: string|null, valid: boolean }[]}
 */
export function listSnapshots(snapshotRoot) {
  if (!snapshotRoot || !fs.existsSync(snapshotRoot)) return []
  const out = []
  for (const name of fs.readdirSync(snapshotRoot)) {
    if (!name.startsWith('snapshot-')) continue
    const dir = path.join(snapshotRoot, name)
    let stat
    try { stat = fs.statSync(dir) } catch { continue }
    if (!stat.isDirectory()) continue
    const manifest = readSnapshotManifest(dir)
    let bytes = 0
    try {
      for (const rel of walkFiles(dir)) {
        try { bytes += fs.statSync(path.join(dir, rel)).size } catch { /* ignore */ }
      }
    } catch { /* ignore */ }
    out.push({
      dir,
      name,
      createdAt: manifest?.createdAt || null,
      files: manifest?.files?.length ?? 0,
      totalBytes: manifest?.totalBytes ?? 0,
      bytes,
      storeDir: manifest?.storeDir || null,
      valid: Boolean(manifest),
    })
  }
  out.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  return out
}

/** Recursively list file paths relative to `root` (safe against symlink loops). */
function walkFiles(root) {
  const result = []
  const stack = ['']
  while (stack.length) {
    const rel = stack.pop()
    const abs = rel ? path.join(root, rel) : root
    let entries
    try { entries = fs.readdirSync(abs, { withFileTypes: true }) } catch { continue }
    for (const e of entries) {
      const childRel = rel ? path.join(rel, e.name) : e.name
      if (e.isDirectory()) stack.push(childRel)
      else if (e.isFile()) result.push(childRel)
    }
  }
  return result
}

/**
 * Delete one snapshot directory. Refuses anything outside `snapshotRoot` or not
 * named `snapshot-*`. Deletion is permanent (files are removed, not trashed).
 */
export function deleteSnapshot(snapshotRoot, snapshotDir) {
  if (!snapshotRoot || !snapshotDir) throw new Error('缺少快照路径')
  const root = path.resolve(snapshotRoot)
  const target = path.resolve(snapshotDir)
  if (path.dirname(target).toLowerCase() !== root.toLowerCase()) {
    throw new Error('拒绝删除：目标不在快照根目录内')
  }
  const base = path.basename(target)
  if (!/^snapshot-\d+$/.test(base)) {
    throw new Error('拒绝删除：目录名不是 snapshot-<时间戳>')
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    throw new Error('快照目录不存在')
  }
  let bytes = 0
  let files = 0
  for (const rel of walkFiles(target)) {
    try { bytes += fs.statSync(path.join(target, rel)).size; files++ } catch { /* ignore */ }
  }
  fs.rmSync(target, { recursive: true, force: true })
  return { deleted: true, dir: target, name: base, files, bytes }
}

/**
 * Resolve the pnpm entry used by the running DSH installation.
 *
 * The Host may run inside the Electron main process, where process.execPath is
 * the Desktop launcher (<app>/DeepSeek Harness.exe) and the bundled runtime
 * lives under <app>/resources/runtime/... . In a plain Node host the runtime
 * sits next to the CLI install (<install>/runtime/...). Try both layouts by
 * walking up from every known anchor, including Electron's resourcesPath.
 */
export function resolvePnpmRuntime() {
  const starts = []
  if (process.env.DSH_INSTALL_DIR) starts.push(process.env.DSH_INSTALL_DIR)
  if (process.resourcesPath) starts.push(process.resourcesPath)
  starts.push(path.dirname(process.execPath))

  const candidateRoots = new Set()
  for (const start of starts) {
    let dir = path.resolve(start)
    for (let depth = 0; depth < 12; depth++) {
      candidateRoots.add(dir)
      candidateRoots.add(path.join(dir, 'resources'))
      const parent = path.dirname(dir)
      if (parent === dir) break
      dir = parent
    }
  }

  for (const root of candidateRoots) {
    const pnpmEntry = path.join(root, 'runtime', 'primary-runtime', 'dependencies', 'pnpm', 'dist', 'pnpm.mjs')
    const nodeExe = path.join(root, 'runtime', 'primary-runtime', 'dependencies', 'node', 'bin', 'node.exe')
    if (fs.existsSync(pnpmEntry) && fs.existsSync(nodeExe)) {
      return { nodeExe, pnpmEntry, runtimeRoot: root }
    }
  }
  return { nodeExe: process.execPath, pnpmEntry: null, runtimeRoot: null }
}

function runProcess(exe, args, { cwd, env, timeoutMs = 30 * 60 * 1000, log = () => {} } = {}) {
  return new Promise((resolve) => {
    const child = spawn(exe, args, { cwd, env, windowsHide: true })
    let stdout = '', stderr = ''
    const timer = setTimeout(() => { try { child.kill() } catch { /* ignore */ } }, timeoutMs)
    child.stdout.on('data', d => { stdout += d.toString(); log(d.toString()) })
    child.stderr.on('data', d => { stderr += d.toString(); log(d.toString()) })
    child.on('error', (err) => { clearTimeout(timer); resolve({ code: -1, stdout, stderr: stderr + String(err) }) })
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }) })
  })
}

/**
 * Run `pnpm store prune` against the explicit store dir.
 * The caller must already have a verified snapshot.
 */
export async function runPrune({ storeDir, profileDir, pnpmRuntime, log = () => {} }) {
  const { nodeExe, pnpmEntry } = pnpmRuntime
  if (!pnpmEntry) throw new Error('找不到 DSH 内置 pnpm 运行时')
  const storeParent = path.dirname(storeDir)
  const env = { ...process.env }
  for (const k of ['NPM_CONFIG_STORE_DIR', 'PNPM_HOME', 'PNPM_STORE_DIR', 'npm_config_store_dir', 'npm_config_cache_dir']) {
    delete env[k]
  }
  // verify store path first
  const check = await runProcess(nodeExe, [pnpmEntry, 'store', 'path', '--dir', profileDir, '--store-dir', storeParent], { cwd: profileDir, env })
  if (check.code !== 0) throw new Error(`pnpm store path 失败: ${check.stderr.slice(0, 300)}`)
  const resolved = check.stdout.trim().split(/\r?\n/).pop().trim()
  if (path.resolve(resolved).toLowerCase() !== path.resolve(storeDir).toLowerCase()) {
    throw new Error(`安全中止：pnpm 解析到的 store 是 ${resolved}，不是目标 ${storeDir}`)
  }
  const before = scanStoreFiles(storeDir)
  const result = await runProcess(nodeExe, [pnpmEntry, 'store', 'prune', '--dir', profileDir, '--store-dir', storeParent], { cwd: profileDir, env, log })
  const after = scanStoreFiles(storeDir)
  return {
    exitCode: result.code,
    stdout: result.stdout,
    stderr: result.stderr,
    before: { files: before.files.length, bytes: before.totalBytes, orphans: before.orphanCount, orphanBytes: before.orphanBytes },
    after: { files: after.files.length, bytes: after.totalBytes, orphans: after.orphanCount, orphanBytes: after.orphanBytes },
  }
}

/**
 * Restore ONLY the store (files + index.db) from a snapshot.
 * Refuses when a snapshot file would overwrite a file that exists with
 * different content (conflict) unless `overwrite` is true.
 */
export async function restoreStore({ storeDir, snapshotDir, overwrite = false, log = () => {} }) {
  const manifest = await verifySnapshot(snapshotDir)
  const payloadRoot = path.join(snapshotDir, 'payload', 'files')
  const storeFilesRoot = path.join(storeDir, 'files')
  const conflicts = []
  for (const entry of manifest.files || []) {
    const dst = path.join(storeFilesRoot, entry.path)
    if (fs.existsSync(dst)) {
      const h = await sha256File(dst)
      if (h !== entry.sha256) conflicts.push(entry.path)
    }
  }
  if (conflicts.length > 0 && !overwrite) {
    return { restored: false, conflicts: conflicts.slice(0, 50), conflictCount: conflicts.length }
  }
  // save current index before replacing it
  const dbPath = path.join(storeDir, 'index.db')
  if (fs.existsSync(dbPath)) {
    const backupPath = `${dbPath}.before-restore-${Date.now()}`
    copyFileReal(dbPath, backupPath)
  }
  let restored = 0
  for (const entry of manifest.files || []) {
    const dst = path.join(storeFilesRoot, entry.path)
    if (fs.existsSync(dst)) {
      const h = await sha256File(dst)
      if (h === entry.sha256) continue
    }
    copyFileReal(path.join(payloadRoot, entry.path), dst)
    restored++
  }
  if (manifest.index) {
    copyFileReal(path.join(snapshotDir, 'payload', manifest.index.path), dbPath)
  }
  // verify restored hashes
  const verifyErrors = []
  for (const entry of manifest.files || []) {
    const dst = path.join(storeFilesRoot, entry.path)
    if (!fs.existsSync(dst)) { verifyErrors.push(`缺失 ${entry.path}`); continue }
    const h = await sha256File(dst)
    if (h !== entry.sha256) verifyErrors.push(`哈希不匹配 ${entry.path}`)
  }
  if (manifest.index) {
    const h = await sha256File(dbPath)
    if (h !== manifest.index.sha256) verifyErrors.push('index.db 哈希不匹配')
  }
  return { restored: true, restoredFiles: restored, conflicts: [], verifyErrors }
}
