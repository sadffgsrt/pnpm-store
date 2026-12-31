// Sandbox test for the store cleaner: synthetic store only, never touches a real store.
// Run: node test/sandbox-test.mjs
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const lib = (name) => new URL(`../lib/${name}`, import.meta.url).href
const { createSnapshot, verifySnapshot, restoreStore } = await import(lib('store-ops.js'))
const { scanStoreFiles } = await import(lib('scan.js'))
const { buildCleanupList } = await import(lib('list.js'))

function assert(cond, msg) {
  if (!cond) { console.error('FAIL:', msg); process.exitCode = 1 } else { console.log('ok  :', msg) }
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-sandbox-store-'))
try {
  const store = path.join(root, 'store')
  const filesRoot = path.join(store, 'files')
  fs.mkdirSync(path.join(filesRoot, 'ab'), { recursive: true })
  fs.mkdirSync(path.join(filesRoot, 'cd'), { recursive: true })
  fs.writeFileSync(path.join(filesRoot, 'ab', '1111'), 'orphan-one')
  fs.writeFileSync(path.join(filesRoot, 'cd', '2222'), 'orphan-two')
  fs.writeFileSync(path.join(filesRoot, 'cd', '3333'), 'shared-content')
  fs.linkSync(path.join(filesRoot, 'cd', '3333'), path.join(root, 'shared-link'))
  fs.writeFileSync(path.join(store, 'index.db'), 'SQLite format 3\u0000' + 'x'.repeat(100))

  const scan = scanStoreFiles(store)
  assert(scan.files.length === 3, 'scan sees 3 store files')
  assert(scan.orphanCount === 2, 'scan finds 2 orphan files (nlink == 1)')
  assert(scan.sharedCount === 1, 'scan finds 1 shared file (nlink > 1)')
  assert(scan.errors.length === 0, 'scan has no errors')

  const snapDir = path.join(root, 'snap')
  const snap = await createSnapshot({ storeDir: store, snapshotDir: snapDir })
  assert(snap.manifest.files.length === 2, 'snapshot covers the 2 orphan files only')
  const manifest = await verifySnapshot(snapDir)
  assert(manifest.files.length === 2, 'snapshot verifies')

  fs.rmSync(path.join(filesRoot, 'ab', '1111'))
  fs.rmSync(path.join(filesRoot, 'cd', '2222'))
  fs.writeFileSync(path.join(store, 'index.db'), 'changed')
  const restored = await restoreStore({ storeDir: store, snapshotDir: snapDir })
  assert(restored.restored === true, 'restore succeeds')
  assert(restored.verifyErrors.length === 0, 'restore verifies hashes')
  assert(fs.existsSync(path.join(filesRoot, 'ab', '1111')), 'orphan 1 restored')
  assert(fs.existsSync(path.join(filesRoot, 'cd', '2222')), 'orphan 2 restored')

  fs.writeFileSync(path.join(filesRoot, 'ab', '1111'), 'different')
  const conflict = await restoreStore({ storeDir: store, snapshotDir: snapDir })
  assert(conflict.restored === false && conflict.conflictCount === 1, 'conflict refuses overwrite by default')

  // list + preview filter semantics
  const records = [
    { key: 'k1', name: 'pkg-a', version: '1.0.0', files: { 'a.js': { digest: 'aa' + '1'.repeat(126) } } },
    { key: 'k2', name: 'pkg-b', version: '2.0.0', files: { 'b.js': { digest: 'bb' + '2'.repeat(126) } } },
  ]
  const storeFiles = [
    { relPath: 'aa/' + '1'.repeat(126), bytes: 100, nlink: 1, state: 'orphan', exec: false },
    { relPath: 'bb/' + '2'.repeat(126), bytes: 200, nlink: 1, state: 'orphan', exec: false },
    { relPath: 'cc/' + '3'.repeat(126), bytes: 300, nlink: 1, state: 'orphan', exec: false },
    { relPath: 'dd/' + '4'.repeat(126), bytes: 400, nlink: 3, state: 'shared', exec: false },
  ]
  const profile = { dependencies: { 'pkg-a': '^1.0.0' }, bundles: [] }
  const full = buildCleanupList({ storeFiles, records, profile })
  assert(full.summary.orphanCount === 3, 'list shows all 3 orphans')
  assert(full.summary.attributedOrphans === 2 && full.summary.unattributedOrphans === 1, 'attribution marks 1 file unattributed')
  const filtered = buildCleanupList({ storeFiles, records, profile, filter: { plugins: ['pkg-b'], versions: ['2.0.0'] } })
  assert(filtered.summary.orphanCount === 3, 'preview filter does not shrink the execution set')
  assert(filtered.summary.filteredOrphans === 1, 'preview filter marks 1 hit')
} finally {
  fs.rmSync(root, { recursive: true, force: true })
}
