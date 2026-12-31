/**
 * Read-only scanner for a pnpm store (v11 layout) and the DSH profile.
 *
 * It never writes to the store. It classifies every file under `<store>/files`
 * by its hard-link count (nlink == 1 -> orphan candidate, nlink > 1 -> shared),
 * maps package index entries to files via their sha512 digest, and joins them
 * with the installed plugins of a profile.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { decodePackageIndex } from './msgpack.js'

/** @typedef {{ relPath: string, bytes: number, nlink: number, state: 'orphan'|'shared', exec: boolean }} StoreFile */
/** @typedef {{ key: string, name: string, version: string, files: string[], digests: string[] }} PackageRecord */

const ORPHAN = 'orphan'
const SHARED = 'shared'
const UNKNOWN = 'unknown'

function readFileHeader(filePath) {
  // SQLite header check without opening the DB (cheap and safe).
  const fd = fs.openSync(filePath, 'r')
  try {
    const buf = Buffer.alloc(16)
    const n = fs.readSync(fd, buf, 0, 16, 0)
    return n === 16 ? buf : null
  } finally {
    fs.closeSync(fd)
  }
}

export function isSqliteFile(filePath) {
  try {
    const head = readFileHeader(filePath)
    return head !== null && head.toString('latin1', 0, 15) === 'SQLite format 3'
  } catch {
    return false
  }
}

/**
 * Resolve the store directory for a profile from `<profile>/node_modules/.modules.yaml`
 * (falls back to the given hint or default). Read-only.
 */
export function resolveStoreDir(profileDir) {
  const modulesYaml = path.join(profileDir, 'node_modules', '.modules.yaml')
  if (fs.existsSync(modulesYaml)) {
    const text = fs.readFileSync(modulesYaml, 'utf8')
    // pnpm 11 writes .modules.yaml as JSON.
    try {
      const parsed = JSON.parse(text)
      if (typeof parsed?.storeDir === 'string' && parsed.storeDir) return parsed.storeDir
    } catch { /* fall through to YAML-ish scan */ }
    const m = text.match(/^storeDir:\s*(.+)$/m)
    if (m) {
      let value = m[1].trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (m[1].trim().startsWith('"')) {
        try { value = JSON.parse(m[1].trim()) } catch { /* keep raw */ }
      }
      if (value) return value
    }
  }
  return null
}

export function readProfilePlugins(profileDir) {
  const pkgPath = path.join(profileDir, 'package.json')
  if (!fs.existsSync(pkgPath)) return { dependencies: {}, bundles: [] }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
  const deps = {}
  for (const [name, range] of Object.entries(pkg.dependencies || {})) {
    deps[name] = String(range)
  }
  const bundles = Array.isArray(pkg.dsh?.profile?.bundles) ? pkg.dsh.profile.bundles : []
  return { dependencies: deps, bundles }
}

/**
 * Scan `<store>/files` and return per-file link counts and sizes.
 * Uses lstat (nlink) without following symlinks.
 */
export function scanStoreFiles(storeDir) {
  const filesRoot = path.join(storeDir, 'files')
  const files = []
  const errors = []
  if (!fs.existsSync(filesRoot)) {
    return { files, errors: [`store files 目录不存在: ${filesRoot}`], totalBytes: 0, orphanCount: 0, sharedCount: 0, orphanBytes: 0, sharedBytes: 0 }
  }
  let dirs = []
  try { dirs = fs.readdirSync(filesRoot, { withFileTypes: true }).filter(d => d.isDirectory()) } catch (e) {
    return { files, errors: [`读取 store files 目录失败: ${e.message}`], totalBytes: 0, orphanCount: 0, sharedCount: 0, orphanBytes: 0, sharedBytes: 0 }
  }
  for (const d of dirs) {
    const sub = path.join(filesRoot, d.name)
    let entries = []
    try { entries = fs.readdirSync(sub, { withFileTypes: true }) } catch (e) { errors.push(`读取 ${sub} 失败: ${e.message}`); continue }
    for (const e of entries) {
      if (!e.isFile()) continue
      const full = path.join(sub, e.name)
      try {
        const st = fs.lstatSync(full)
        if (!st.isFile()) continue
        const relPath = `${d.name}/${e.name}`
        const exec = e.name.endsWith('-exec')
        files.push({ relPath, bytes: st.size, nlink: st.nlink, state: st.nlink === 1 ? ORPHAN : SHARED, exec })
      } catch (err) {
        errors.push(`lstat ${full} 失败: ${err.message}`)
      }
    }
  }
  let orphanCount = 0, sharedCount = 0, orphanBytes = 0, sharedBytes = 0, totalBytes = 0
  for (const f of files) {
    totalBytes += f.bytes
    if (f.state === ORPHAN) { orphanCount++; orphanBytes += f.bytes } else { sharedCount++; sharedBytes += f.bytes }
  }
  return { files, errors, totalBytes, orphanCount, sharedCount, orphanBytes, sharedBytes }
}

/**
 * Read the package index (`<store>/index.db`) read-only and return package records.
 * Only `package_index` rows with a decodable msgpack payload are included.
 */
export function readPackageIndex(storeDir) {
  const dbPath = path.join(storeDir, 'index.db')
  const records = []
  const errors = []
  if (!fs.existsSync(dbPath)) return { records, errors: [`索引不存在: ${dbPath}`] }
  if (!isSqliteFile(dbPath)) return { records, errors: [`索引不是有效的 SQLite 文件: ${dbPath}`] }

  // SQLite refuses to open a WAL-mode database read-only when it cannot create
  // the -shm sidecar next to it. Copy the database (and a non-empty -wal, if
  // any) to a private temp directory and open that copy read-only. The store
  // itself is never written.
  let tempDir = null
  let db
  try {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-pnpm-index-'))
    const copyPath = path.join(tempDir, 'index.db')
    fs.copyFileSync(dbPath, copyPath)
    const walPath = `${dbPath}-wal`
    if (fs.existsSync(walPath)) {
      const walSize = fs.statSync(walPath).size
      if (walSize > 0) fs.copyFileSync(walPath, `${copyPath}-wal`)
    }
    db = new DatabaseSync(copyPath, { readOnly: true })
    const rows = db.prepare('select key, data from package_index').all()
    for (const row of rows) {
      try {
        const value = decodePackageIndex(Buffer.from(row.data))
        const name = value.name || value.manifest?.name || ''
        const version = value.version || value.manifest?.version || ''
        const files = value.files && typeof value.files === 'object' ? value.files : {}
        records.push({ key: row.key, name, version, files })
      } catch (e) {
        errors.push(`解码索引记录失败 ${String(row.key).slice(0, 40)}: ${e.message}`)
      }
    }
  } catch (e) {
    errors.push(`读取索引失败: ${e.message}`)
  } finally {
    try { db?.close() } catch { /* ignore */ }
    if (tempDir) {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch { /* ignore */ }
    }
  }
  return { records, errors }
}

/** Parse `pkg@version` from a pnpm index key when name/version are absent. */
export function parseKeyIdentity(key) {
  if (typeof key !== 'string') return { name: '', version: '' }
  const tab = key.indexOf('\t')
  const idPart = tab >= 0 ? key.slice(0, tab) : key
  // registry tarball URL: .../pkg/-/pkg-1.2.3.tgz
  const tgz = idPart.match(/\/([^/]+)\/-\/([^/]+)\.tgz$/)
  if (tgz) {
    const base = tgz[1]
    const ver = tgz[2].slice(base.length + 1)
    return { name: base, version: ver }
  }
  const at = idPart.lastIndexOf('@')
  if (at > 0) return { name: idPart.slice(0, at), version: idPart.slice(at + 1) }
  return { name: '', version: '' }
}

export { ORPHAN, SHARED, UNKNOWN }
