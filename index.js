/**
 * Host entry for the DSH pnpm store cleaner.
 *
 * Registers HTTP routes under /dsh-pnpm-store-cleaner/* for the client panel:
 *   GET  /status     -> profile/store/pnpm info + current job state
 *   POST /scan       -> run a read-only scan, build the cleanup list
 *   POST /snapshot   -> take a snapshot (required before prune)
 *   POST /prune      -> snapshot (if not yet) + pnpm store prune + result
 *   POST /restore    -> restore store from the latest snapshot (conflicts -> refuse unless overwrite)
 *   POST /export     -> export the list/result as JSON or CSV
 *
 * Safety: every mutation route requires an explicit `confirm: true` body field.
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { resolveStoreDir, readProfilePlugins, scanStoreFiles, readPackageIndex } from './lib/scan.js'
import { buildCleanupList } from './lib/list.js'
import { resolvePluginNames } from './lib/plugin-names.js'
import { createSnapshot, verifySnapshot, runPrune, restoreStore, resolvePnpmRuntime, findLatestSnapshot, listSnapshots, deleteSnapshot } from './lib/store-ops.js'

const ROUTE_PREFIX = '/dsh-pnpm-store-cleaner'

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) { reject(new Error('request body too large')); req.destroy(); return }
      chunks.push(c)
    })
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')
      if (!text.trim()) return resolve({})
      try { resolve(JSON.parse(text)) } catch (e) { reject(new Error('invalid JSON body')) }
    })
    req.on('error', reject)
  })
}

export const name = 'dsh-pnpm-store-cleaner'

export function apply(ctx) {
  ctx.inject(['webServer'], (hostCtx) => {
    const host = hostCtx
    const state = {
      job: null,            // { type, phase, startedAt, progress, error }
      lastScan: null,       // { scannedAt, profileDir, storeDir, summary, items }
      lastSnapshot: null,   // { dir, createdAt, files, totalBytes }
      lastResult: null,     // prune result
    }
    let disposed = false

    const profileDir = () => {
      const envDir = process.env.DSH_PROFILE_DIR
      if (envDir && fs.existsSync(envDir)) return envDir
      const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
      const name = process.env.DSH_PROFILE || 'desktop'
      return path.join(home, 'profiles', name)
    }

    const snapshotRoot = () => path.join(os.homedir(), '.dsh', 'pnpm-store-cleaner', 'snapshots')

    async function doScan(filter) {
      const pDir = profileDir()
      const storeDir = resolveStoreDir(pDir)
      if (!storeDir) throw new Error('无法从 profile 的 .modules.yaml 解析 storeDir')
      const profile = readProfilePlugins(pDir)
      const scan = scanStoreFiles(storeDir)
      const idx = readPackageIndex(storeDir)
      const list = buildCleanupList({ storeFiles: scan.files, records: idx.records, profile, filter })
      // Resolve Chinese display names for every plugin name that appears in
      // the cleanup list, plus every installed plugin offered in the filter.
      const referenced = new Set(list.installedPlugins)
      for (const item of list.items) for (const n of item.plugins || []) referenced.add(n)
      for (const item of list.items) for (const p of item.packages || []) if (p.name) referenced.add(p.name)
      const pluginNames = resolvePluginNames(pDir, [...referenced])
      // Adopt the newest snapshot already on disk for this store (e.g. after a
      // Host restart) so the prune button can use it immediately.
      if (!state.lastSnapshot) {
        const found = findLatestSnapshot(snapshotRoot(), storeDir)
        if (found) state.lastSnapshot = found
      }
      state.lastScan = {
        scannedAt: new Date().toISOString(),
        profileDir: pDir,
        storeDir,
        summary: list.summary,
        items: list.items,
        installedPlugins: list.installedPlugins,
        pluginNames,
        scanErrors: [...scan.errors, ...idx.errors],
      }
      return state.lastScan
    }

    function guardMutating(req, res, body) {
      if (body?.confirm !== true) {
        sendJson(res, 400, { ok: false, error: '需要显式确认: 请求体必须包含 confirm: true' })
        return false
      }
      return true
    }

    async function withJob(type, res, fn) {
      if (state.job && state.job.phase === 'running') {
        sendJson(res, 409, { ok: false, error: `已有任务在运行: ${state.job.type}` })
        return
      }
      state.job = { type, phase: 'running', startedAt: Date.now(), progress: 0, error: null }
      try {
        const result = await fn()
        state.job = { type, phase: 'done', startedAt: state.job.startedAt, finishedAt: Date.now(), progress: 100, error: null }
        sendJson(res, 200, { ok: true, result })
      } catch (e) {
        state.job = { type, phase: 'failed', startedAt: state.job.startedAt, finishedAt: Date.now(), progress: 0, error: String(e?.message || e) }
        sendJson(res, 500, { ok: false, error: String(e?.message || e) })
      }
    }

    const routes = [
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/status`,
        handler: (req, res) => {
          if (req.method !== 'GET') { res.writeHead(405, { allow: 'GET' }); res.end(); return }
          const pDir = profileDir()
          const storeDir = resolveStoreDir(pDir)
          // After a Host restart the in-memory state is gone, but snapshot
          // payloads may still be on disk. Adopt the newest snapshot that
          // belongs to this store so the panel can continue from it.
          if (!state.lastSnapshot) {
            const found = findLatestSnapshot(snapshotRoot(), storeDir)
            if (found) state.lastSnapshot = found
          }
          sendJson(res, 200, {
            ok: true,
            profileDir: pDir,
            storeDir,
            job: state.job,
            lastScan: state.lastScan ? { scannedAt: state.lastScan.scannedAt, summary: state.lastScan.summary, pluginNames: state.lastScan.pluginNames } : null,
            lastSnapshot: state.lastSnapshot,
            lastResult: state.lastResult,
          })
        },
      },
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/scan`,
        handler: async (req, res) => {
          if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); res.end(); return }
          let body
          try { body = await readJsonBody(req) } catch (e) { sendJson(res, 400, { ok: false, error: e.message }); return }
          try {
            const scan = await doScan(body.filter)
            sendJson(res, 200, { ok: true, scan })
          } catch (e) {
            sendJson(res, 500, { ok: false, error: String(e?.message || e) })
          }
        },
      },
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/snapshots`,
        handler: (req, res) => {
          if (req.method !== 'GET') { res.writeHead(405, { allow: 'GET' }); res.end(); return }
          try {
            sendJson(res, 200, { ok: true, snapshots: listSnapshots(snapshotRoot()) })
          } catch (e) {
            sendJson(res, 500, { ok: false, error: String(e?.message || e) })
          }
        },
      },
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/delete-snapshot`,
        handler: async (req, res) => {
          if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); res.end(); return }
          let body
          try { body = await readJsonBody(req) } catch (e) { sendJson(res, 400, { ok: false, error: e.message }); return }
          if (!guardMutating(req, res, body)) return
          try {
            const result = deleteSnapshot(snapshotRoot(), body.dir)
            // If the deleted snapshot was the remembered latest one, drop it.
            if (state.lastSnapshot && path.resolve(state.lastSnapshot.dir).toLowerCase() === path.resolve(String(body.dir)).toLowerCase()) {
              state.lastSnapshot = null
            }
            sendJson(res, 200, { ok: true, result })
          } catch (e) {
            sendJson(res, 400, { ok: false, error: String(e?.message || e) })
          }
        },
      },
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/snapshot`,
        handler: async (req, res) => {
          if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); res.end(); return }
          let body
          try { body = await readJsonBody(req) } catch (e) { sendJson(res, 400, { ok: false, error: e.message }); return }
          if (!guardMutating(req, res, body)) return
          await withJob('snapshot', res, async () => {
            const storeDir = resolveStoreDir(profileDir())
            if (!storeDir) throw new Error('无法解析 storeDir')
            const dir = path.join(snapshotRoot(), `snapshot-${Date.now()}`)
            const snap = await createSnapshot({ storeDir, snapshotDir: dir })
            if (snap.empty) return { empty: true }
            state.lastSnapshot = { dir, createdAt: snap.manifest.createdAt, files: snap.manifest.files.length, totalBytes: snap.manifest.totalBytes }
            return state.lastSnapshot
          })
        },
      },
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/prune`,
        handler: async (req, res) => {
          if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); res.end(); return }
          let body
          try { body = await readJsonBody(req) } catch (e) { sendJson(res, 400, { ok: false, error: e.message }); return }
          if (!guardMutating(req, res, body)) return
          await withJob('prune', res, async () => {
            const pDir = profileDir()
            const storeDir = resolveStoreDir(pDir)
            if (!storeDir) throw new Error('无法解析 storeDir')
            // 1) snapshot must exist and verify before any deletion
            let snapDir = body.snapshotDir || state.lastSnapshot?.dir
            if (!snapDir || !fs.existsSync(snapDir)) {
              snapDir = path.join(snapshotRoot(), `snapshot-${Date.now()}`)
              const snap = await createSnapshot({ storeDir, snapshotDir: snapDir })
              if (snap.empty) throw new Error('没有孤立文件需要清理')
              state.lastSnapshot = { dir: snapDir, createdAt: snap.manifest.createdAt, files: snap.manifest.files.length, totalBytes: snap.manifest.totalBytes }
            }
            const manifest = await verifySnapshot(snapDir)
            if (path.resolve(manifest.storeDir).toLowerCase() !== path.resolve(storeDir).toLowerCase()) {
              throw new Error(`快照目标 store (${manifest.storeDir}) 与当前 store (${storeDir}) 不一致，拒绝执行`)
            }
            // 1b) drift guard: current orphan set must equal the snapshot file set
            const current = scanStoreFiles(storeDir)
            const currentOrphans = new Set(current.files.filter(f => f.state === 'orphan').map(f => f.relPath))
            const snapSet = new Set((manifest.files || []).map(f => f.path))
            const newOrphans = [...currentOrphans].filter(p => !snapSet.has(p))
            const vanished = [...snapSet].filter(p => !currentOrphans.has(p))
            if (newOrphans.length > 0 || vanished.length > 0) {
              throw new Error(`store 在快照后发生变化：新增孤立 ${newOrphans.length} 个、已消失 ${vanished.length} 个，请重新生成快照后再清理`)
            }
            // 2) prune
            const runtime = resolvePnpmRuntime()
            const result = await runPrune({ storeDir, profileDir: pDir, pnpmRuntime: runtime })
            state.lastResult = { ...result, snapshotDir: snapDir, finishedAt: new Date().toISOString() }
            if (result.exitCode !== 0) {
              return { ...state.lastResult, warning: 'pnpm prune 返回非零退出码，可使用回退恢复 store' }
            }
            return state.lastResult
          })
        },
      },
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/restore`,
        handler: async (req, res) => {
          if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); res.end(); return }
          let body
          try { body = await readJsonBody(req) } catch (e) { sendJson(res, 400, { ok: false, error: e.message }); return }
          if (!guardMutating(req, res, body)) return
          await withJob('restore', res, async () => {
            const storeDir = resolveStoreDir(profileDir())
            if (!storeDir) throw new Error('无法解析 storeDir')
            const snapDir = body.snapshotDir || state.lastSnapshot?.dir
            if (!snapDir || !fs.existsSync(snapDir)) throw new Error('没有可用的快照')
            const result = await restoreStore({ storeDir, snapshotDir: snapDir, overwrite: body.overwrite === true })
            return result
          })
        },
      },
      {
        kind: 'exact',
        path: `${ROUTE_PREFIX}/export`,
        handler: async (req, res) => {
          if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }); res.end(); return }
          let body
          try { body = await readJsonBody(req) } catch (e) { sendJson(res, 400, { ok: false, error: e.message }); return }
          const format = body.format === 'csv' ? 'csv' : 'json'
          const items = state.lastScan?.items || []
          if (format === 'json') {
            sendJson(res, 200, { ok: true, format: 'json', data: { scannedAt: state.lastScan?.scannedAt, summary: state.lastScan?.summary, items } })
            return
          }
          const header = 'relPath,state,bytes,nlink,packages,plugins\n'
          const rows = items.map(i => {
            const pk = (i.packages || []).map(p => `${p.name}@${p.version}`).join('|')
            const pl = (i.plugins || []).join('|')
            const esc = (s) => `"${String(s).replace(/"/g, '""')}"`
            return [esc(i.relPath), i.state, i.bytes, i.nlink, esc(pk), esc(pl)].join(',')
          }).join('\n')
          res.writeHead(200, { 'cache-control': 'no-store', 'content-type': 'text/csv; charset=utf-8' })
          res.end(header + rows)
        },
      },
    ]

    const disposers = []
    try {
      for (const route of routes) {
        // Register each route as an effect so unloading the plugin disposes it.
        host.effect(() => host.webServer.register(route), `dsh-pnpm-store-cleaner: ${route.path}`)
        disposers.push(route)
      }
    } catch (e) {
      // webServer.register throws on duplicate paths; earlier effects are
      // disposed automatically by the owning context.
      throw e
    }
    disposed = false
  })
}
