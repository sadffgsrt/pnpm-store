/**
 * Build the cleanup list from a scan result.
 *
 * First-release semantics (PRD v0.5):
 *  - The list shows every orphan file (nlink == 1) of the store.
 *  - Plugin / version selection is a *filter preview only*; it never changes
 *    the execution set.
 *  - Package and plugin attribution is best-effort: a file that no package
 *    index entry references is marked "未归属".
 */
import path from 'node:path'
import { ORPHAN, SHARED, UNKNOWN, parseKeyIdentity } from './scan.js'

/**
 * Build digest -> package attribution map from index records.
 * pnpm stores the digest as sha512 hex; the store path is files/<2>/<rest>[-exec].
 */
export function buildDigestAttribution(records) {
  const byDigest = new Map()
  for (const rec of records) {
    const identity = rec.name && rec.version
      ? { name: rec.name, version: rec.version }
      : parseKeyIdentity(rec.key)
    const pkg = {
      name: identity.name || rec.name || '未归属',
      version: identity.version || rec.version || '',
      key: rec.key,
    }
    for (const [relPath, entry] of Object.entries(rec.files || {})) {
      const digest = entry?.digest
      if (!digest) continue
      if (!byDigest.has(digest)) byDigest.set(digest, [])
      byDigest.get(digest).push({ ...pkg, relPath })
    }
  }
  return byDigest
}

/** Derive the store file name (hex digest + optional -exec) from a store relPath. */
export function digestOfStoreRelPath(relPath) {
  // relPath = "<2hex>/<rest>" possibly ending with "-exec"
  const parts = relPath.split('/')
  if (parts.length !== 2) return null
  let hex = parts[0] + parts[1]
  if (hex.endsWith('-exec')) hex = hex.slice(0, -5)
  return hex
}

/**
 * @param {object} input
 * @param {Array} input.storeFiles  files from scanStoreFiles
 * @param {Array} input.records     records from readPackageIndex
 * @param {object} input.profile    { dependencies, bundles }
 * @param {object} [input.filter]   { plugins: string[], versions: string[] } preview only
 */
export function buildCleanupList(input) {
  const { storeFiles, records, profile, filter } = input
  const attribution = buildDigestAttribution(records)

  // Installed plugins from profile dependencies (name -> declared range).
  const deps = profile?.dependencies || {}
  const installedNames = new Set(Object.keys(deps))
  // Normalise bundle entries: strings or { name, ... }.
  for (const b of profile?.bundles || []) {
    if (typeof b === 'string') installedNames.add(b)
    else if (b && typeof b === 'object' && typeof b.name === 'string') installedNames.add(b.name)
  }

  const pluginFilter = Array.isArray(filter?.plugins) && filter.plugins.length > 0 ? new Set(filter.plugins) : null
  const versionFilter = Array.isArray(filter?.versions) && filter.versions.length > 0 ? new Set(filter.versions) : null

  const items = []
  const summary = {
    totalFiles: storeFiles.length,
    orphanCount: 0,
    sharedCount: 0,
    orphanBytes: 0,
    sharedBytes: 0,
    unattributedOrphans: 0,
    attributedOrphans: 0,
    filteredOrphans: 0,
  }

  for (const f of storeFiles) {
    const digest = digestOfStoreRelPath(f.relPath)
    const owners = digest ? attribution.get(digest) || [] : []
    const packages = owners.map(o => ({ name: o.name, version: o.version }))
    const pluginNames = [...new Set(owners.map(o => o.name).filter(Boolean))]
    const attributed = owners.length > 0
    const item = {
      relPath: f.relPath,
      bytes: f.bytes,
      nlink: f.nlink,
      state: f.state === ORPHAN ? 'orphan' : f.state === SHARED ? 'shared' : 'unknown',
      exec: f.exec,
      packages,
      plugins: pluginNames,
      attributed,
    }
    // preview filter: mark hit, never drop items from the orphan list
    let hit = true
    if (pluginFilter) hit = hit && pluginNames.some(n => pluginFilter.has(n))
    if (versionFilter) hit = hit && packages.some(p => versionFilter.has(p.version))
    item.previewHit = hit

    if (item.state === 'orphan') {
      summary.orphanCount++
      summary.orphanBytes += f.bytes
      if (attributed) summary.attributedOrphans++ ; else summary.unattributedOrphans++
      if (hit) summary.filteredOrphans++
    } else {
      summary.sharedCount++
      summary.sharedBytes += f.bytes
    }
    items.push(item)
  }

  return { items, summary, installedPlugins: [...installedNames].sort() }
}
