window.__ModuleLoader__.load({
  id: '@sadffgsrt/dsh-pnpm-store-cleaner',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback, useRef } = React

    const NS = 'dsh-pnpm-store-cleaner'
    // Resolve against document.baseURI so the panel works when the app is
    // served under a non-root base path.
    const API = (p) => {
      const relative = `dsh-pnpm-store-cleaner/${p}`
      if (typeof document === 'undefined') return `/${relative}`
      const url = new URL(relative, document.baseURI)
      return `${url.pathname}${url.search}`
    }

    const zh = {
      tab: 'pnpm store 清理',
      title: 'pnpm store 清理',
      subtitle: '查看孤立依赖清理列表；执行删除前先生成整次快照，失败可仅恢复 store 并校验。',
      scan: '扫描',
      scanning: '扫描中…',
      rescan: '重新扫描',
      exportJson: '导出 JSON',
      exportCsv: '导出 CSV',
      filterTitle: '筛选预览',
      filterHint: '筛选仅改变列表展示，不改变实际清理集合：实际清理以孤立文件为准。',
      level1Plugins: '一级 · 插件名称（点击选中插件）',
      level2Versions: '二级 · 版本号（随选中的插件联动）',
      plugins: '插件',
      versions: '版本',
      clearFilter: '清空筛选',
      summaryOrphan: '孤立文件',
      summaryOrphanBytes: '孤立字节',
      summaryShared: '共享保留',
      summaryUnattributed: '未归属孤立',
      filteredOrphans: '筛选命中孤立文件',
      listTitle: '清理列表',
      colPath: '文件路径',
      colState: '状态',
      colPkg: '包名@版本',
      colPlugin: '归属插件',
      colBytes: '字节',
      colHit: '筛选命中',
      stateOrphan: '孤立',
      stateShared: '共享保留',
      stateUnknown: '无法确认',
      unattributed: '未归属',
      yes: '是',
      no: '否',
      empty: '暂无数据，请先扫描。',
      noOrphan: '没有发现孤立文件。',
      previewTitle: '执行预览',
      planDelete: '计划清理孤立文件',
      snapshotNeed: '执行前必须生成整次快照并校验。',
      snapshotBtn: '生成快照并校验',
      snapshotting: '生成快照并校验中…',
      snapshotDone: '快照已生成',
      snapshotFiles: '快照文件数',
      snapshotBytes: '快照字节',
      pruneBtn: '确认执行清理',
      pruneConfirm: '确认清理孤立文件？此操作会删除 store 中的孤立文件，已先生成快照。',
      pruning: '清理中…',
      resultTitle: '清理结果',
      before: '清理前',
      after: '清理后',
      freedFiles: '删除文件数',
      freedBytes: '释放字节',
      exitCode: 'pnpm 退出码',
      restoreBtn: '回退（仅恢复 store）',
      restoreConfirm: '确认从快照恢复 store（文件 + index.db）并校验？不会恢复 profile 的 node_modules 与插件注册。',
      restoring: '回退中…',
      restoreDone: '回退完成',
      restoreConflicts: '存在冲突，默认不覆盖',
      overwrite: '强制覆盖冲突文件',
      jobRunning: '有任务在运行',
      error: '错误',
      ok: '完成',
      scanErrors: '扫描告警',
      snapshotRequired: '请先生成快照并通过校验，再执行清理。',
      snapshotStaleRebuild: '快照已过期（store 在快照后发生变化），请重新生成快照后再清理。',
      snapshotNeedFailed: '生成快照失败，请查看错误信息。',
      snapshotAutoHint: '尚无可用快照：点击「确认执行清理」会先生成快照并校验，再弹出确认。',
      snapshotsTitle: '已有快照',
      snapshotsEmpty: '磁盘上没有快照。',
      snapshotDelete: '删除',
      snapshotDeleteAll: '删除全部快照',
      snapshotDeleteConfirm: '确认删除该快照？删除后不可恢复（不会影响 store 本身）。',
      snapshotDeleteAllConfirm: '确认删除全部快照？删除后不可恢复（不会影响 store 本身）。',
      snapshotDeleted: '快照已删除',
      snapshotAllDeleted: '全部快照已删除',
      snapshotSize: '大小',
      snapshotCreated: '创建时间',
      snapshotFilesLabel: '文件数',
      cancel: '取消',
      readOnlyNotice: '筛选为预览；执行清理前必须先生成并校验整次快照。',
      installed: '已安装插件',
    }
    const en = {
      tab: 'pnpm store cleaner',
      title: 'pnpm store cleaner',
      subtitle: 'Inspect orphan dependency files; a full snapshot is required before pruning, and failures can restore only the store with verification.',
      scan: 'Scan',
      scanning: 'Scanning…',
      rescan: 'Rescan',
      exportJson: 'Export JSON',
      exportCsv: 'Export CSV',
      filterTitle: 'Filter preview',
      filterHint: 'Filters only change the list view, not the execution set: pruning acts on orphan files.',
      level1Plugins: 'Level 1 · Plugin name (click to select a plugin)',
      level2Versions: 'Level 2 · Version (follows the selected plugins)',
      plugins: 'Plugins',
      versions: 'Versions',
      clearFilter: 'Clear filters',
      summaryOrphan: 'Orphan files',
      summaryOrphanBytes: 'Orphan bytes',
      summaryShared: 'Shared kept',
      summaryUnattributed: 'Unattributed orphans',
      filteredOrphans: 'Orphans matching filter',
      listTitle: 'Cleanup list',
      colPath: 'File path',
      colState: 'State',
      colPkg: 'Package@version',
      colPlugin: 'Plugin',
      colBytes: 'Bytes',
      colHit: 'Filter hit',
      stateOrphan: 'Orphan',
      stateShared: 'Shared kept',
      stateUnknown: 'Unknown',
      unattributed: 'Unattributed',
      yes: 'Yes',
      no: 'No',
      empty: 'No data yet. Scan first.',
      noOrphan: 'No orphan files found.',
      previewTitle: 'Execution preview',
      planDelete: 'Planned orphan deletions',
      snapshotNeed: 'A verified full snapshot is required before pruning.',
      snapshotBtn: 'Create and verify snapshot',
      snapshotting: 'Creating snapshot…',
      snapshotDone: 'Snapshot ready',
      snapshotFiles: 'Snapshot files',
      snapshotBytes: 'Snapshot bytes',
      pruneBtn: 'Confirm prune',
      pruneConfirm: 'Prune orphan files from the store? A snapshot has been created first.',
      pruning: 'Pruning…',
      resultTitle: 'Result',
      before: 'Before',
      after: 'After',
      freedFiles: 'Deleted files',
      freedBytes: 'Freed bytes',
      exitCode: 'pnpm exit code',
      restoreBtn: 'Restore store only',
      restoreConfirm: 'Restore the store (files + index.db) from the snapshot and verify? The profile node_modules and plugin registration are not restored.',
      restoring: 'Restoring…',
      restoreDone: 'Restore finished',
      restoreConflicts: 'Conflicts detected; overwrite is off by default',
      overwrite: 'Overwrite conflicting files',
      jobRunning: 'A job is running',
      error: 'Error',
      ok: 'Done',
      scanErrors: 'Scan warnings',
      snapshotRequired: 'Create and verify a snapshot before pruning.',
      snapshotStaleRebuild: 'The snapshot is stale (the store changed after it was taken). Rebuild it and try again.',
      snapshotNeedFailed: 'Snapshot creation failed; see the error above.',
      snapshotAutoHint: 'No usable snapshot yet: clicking "Confirm prune" creates and verifies one first, then asks for confirmation.',
      snapshotsTitle: 'Snapshots on disk',
      snapshotsEmpty: 'No snapshots on disk.',
      snapshotDelete: 'Delete',
      snapshotDeleteAll: 'Delete all snapshots',
      snapshotDeleteConfirm: 'Delete this snapshot? This cannot be undone (the store itself is not affected).',
      snapshotDeleteAllConfirm: 'Delete all snapshots? This cannot be undone (the store itself is not affected).',
      snapshotDeleted: 'Snapshot deleted',
      snapshotAllDeleted: 'All snapshots deleted',
      snapshotSize: 'Size',
      snapshotCreated: 'Created',
      snapshotFilesLabel: 'Files',
      cancel: 'Cancel',
      readOnlyNotice: 'Filters are preview only; a verified full snapshot is required before pruning.',
      installed: 'Installed plugins',
    }

    function fmtBytes(n) {
      if (!Number.isFinite(n)) return '-'
      if (n < 1024) return `${n} B`
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
      if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
      return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
    }

    async function postJson(url, body) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body || {}),
      })
      const text = await res.text()
      let data
      try { data = JSON.parse(text) } catch { data = { ok: false, error: text.slice(0, 300) } }
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`)
      return data
    }

    function Panel(props) {
      const t = props.t || ((k) => zh[k] || k)
      const [status, setStatus] = useState(null)
      const [scan, setScan] = useState(null)
      const [busy, setBusy] = useState('')
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [pluginFilter, setPluginFilter] = useState([])
      const [versionFilter, setVersionFilter] = useState([])
      const [result, setResult] = useState(null)
      const [snapshot, setSnapshot] = useState(null)
      const [snapshots, setSnapshots] = useState([])
      const [pendingDeleteSnapshot, setPendingDeleteSnapshot] = useState(null)
      const [page, setPage] = useState(0)
      const pageSize = 100
      const [overwrite, setOverwrite] = useState(false)
      const mounted = useRef(true)

      const loadStatus = useCallback(async () => {
        try {
          const res = await fetch(API('status'))
          const data = await res.json()
          if (mounted.current) setStatus(data)
        } catch (e) { /* ignore */ }
      }, [])

      const loadSnapshots = useCallback(async () => {
        try {
          const res = await fetch(API('snapshots'))
          const data = await res.json()
          if (mounted.current && data.ok) setSnapshots(data.snapshots || [])
        } catch (e) { /* ignore */ }
      }, [])

      useEffect(() => {
        mounted.current = true
        loadStatus()
        loadSnapshots()
        return () => { mounted.current = false }
      }, [loadStatus, loadSnapshots])

      const runScan = useCallback(async () => {
        setBusy('scan'); setError(''); setNotice('')
        try {
          const data = await postJson(API('scan'), { filter: { plugins: pluginFilter, versions: versionFilter } })
          if (mounted.current) {
            setScan(data.scan)
            setPage(0)
            // Refresh status so a snapshot already on disk becomes usable.
            loadStatus()
          }
        } catch (e) { if (mounted.current) setError(String(e.message || e)) }
        finally { if (mounted.current) setBusy('') }
      }, [pluginFilter, versionFilter, loadStatus])

      const createSnapshot = useCallback(async () => {
        setBusy('snapshot'); setError(''); setNotice('')
        try {
          const data = await postJson(API('snapshot'), { confirm: true })
          if (mounted.current) {
            setSnapshot(data.result)
            setNotice(t('snapshotDone'))
            loadStatus()
            loadSnapshots()
          }
          return data.result
        } catch (e) { if (mounted.current) setError(String(e.message || e)); return null }
        finally { if (mounted.current) setBusy('') }
      }, [t, loadStatus])

      const deleteSnapshotNow = useCallback(async (dir) => {
        setBusy('delete-snapshot'); setError(''); setNotice('')
        try {
          await postJson(API('delete-snapshot'), { confirm: true, dir })
          if (mounted.current) {
            setPendingDeleteSnapshot(null)
            setNotice(t('snapshotDeleted'))
            loadSnapshots()
            loadStatus()
          }
        } catch (e) { if (mounted.current) setError(String(e.message || e)) }
        finally { if (mounted.current) setBusy('') }
      }, [t, loadSnapshots, loadStatus])

      const deleteAllSnapshotsNow = useCallback(async () => {
        setBusy('delete-snapshot'); setError(''); setNotice('')
        try {
          for (const s of snapshots) {
            await postJson(API('delete-snapshot'), { confirm: true, dir: s.dir })
          }
          if (mounted.current) {
            setPendingDeleteSnapshot(null)
            setNotice(t('snapshotAllDeleted'))
            loadSnapshots()
            loadStatus()
          }
        } catch (e) { if (mounted.current) setError(String(e.message || e)) }
        finally { if (mounted.current) setBusy('') }
      }, [snapshots, t, loadSnapshots, loadStatus])

      const [pending, setPending] = useState(null) // 'prune' | 'restore'
      const [staleDir, setStaleDir] = useState(null) // snapshot dir rejected as stale
      // A snapshot from this Host session stays usable after the panel
      // re-renders, so prefer the live status value when local state is empty.
      const activeSnapshot = snapshot && snapshot.dir
        ? snapshot
        : (status?.lastSnapshot && status.lastSnapshot.dir !== staleDir ? status.lastSnapshot : null)

      const doPrune = useCallback(async () => {
        if (!activeSnapshot || !activeSnapshot.dir) { setError(t('snapshotRequired')); return }
        const triedDir = activeSnapshot.dir
        setBusy('prune'); setError(''); setNotice(''); setPending(null)
        try {
          const data = await postJson(API('prune'), { confirm: true, snapshotDir: triedDir })
          if (mounted.current) { setResult(data.result); setNotice(t('ok')); setStaleDir(null); loadStatus() }
        } catch (e) {
          if (mounted.current) {
            const msg = String(e?.message || e)
            setError(msg)
            // Snapshot drifted or is no longer verifiable: mark it stale so the
            // next click rebuilds one instead of hitting the same dead end.
            if (/store 在快照后发生变化|快照文件缺失|哈希不匹配/.test(msg)) {
              setStaleDir(triedDir)
              setSnapshot(null)
              setNotice(t('snapshotStaleRebuild'))
            }
          }
        }
        finally { if (mounted.current) setBusy('') }
      }, [activeSnapshot, t, loadStatus])

      const runPrune = useCallback(async () => {
        // Always give feedback: when no usable snapshot exists, create one first
        // and then open the in-page confirmation instead of silently doing nothing.
        if (!activeSnapshot || !activeSnapshot.dir) {
          const snap = await createSnapshot()
          if (snap && snap.dir) { setStaleDir(null); setPending('prune'); return }
          return
        }
        setPending('prune')
      }, [activeSnapshot, createSnapshot])

      const doRestore = useCallback(async () => {
        const snapDir = activeSnapshot?.dir || status?.lastSnapshot?.dir
        if (!snapDir) { setError(t('snapshotRequired')); return }
        setBusy('restore'); setError(''); setNotice(''); setPending(null)
        try {
          const data = await postJson(API('restore'), { confirm: true, snapshotDir: snapDir, overwrite })
          if (mounted.current) {
            if (data.result && data.result.restored === false) {
              setError(`${t('restoreConflicts')} (${data.result.conflictCount})`)
            } else {
              setNotice(t('restoreDone'))
            }
          }
        } catch (e) { if (mounted.current) setError(String(e.message || e)) }
        finally { if (mounted.current) setBusy('') }
      }, [activeSnapshot, status, overwrite, t])

      const runRestore = useCallback(async () => {
        const snapDir = activeSnapshot?.dir || status?.lastSnapshot?.dir
        if (!snapDir) { setError(t('snapshotRequired')); return }
        setPending('restore')
      }, [activeSnapshot, status])

      const exportData = useCallback(async (format) => {
        setBusy('export'); setError('')
        try {
          const res = await fetch(API('export'), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ format }),
          })
          const text = await res.text()
          if (!res.ok) throw new Error(text.slice(0, 200) || `HTTP ${res.status}`)
          const blob = new Blob([text], { type: format === 'csv' ? 'text/csv' : 'application/json' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = `pnpm-store-cleanup.${format}`
          a.style.display = 'none'
          document.body.appendChild(a)
          a.click()
          setTimeout(() => { try { a.remove() } catch { /* ignore */ } URL.revokeObjectURL(url) }, 1000)
        } catch (e) { if (mounted.current) setError(String(e.message || e)) }
        finally { if (mounted.current) setBusy('') }
      }, [])

      const items = scan?.items || []
      const orphanItems = useMemo(() => items.filter(i => i.state === 'orphan'), [items])
      const pluginNames = scan?.pluginNames || (status?.lastScan?.pluginNames || {})
      const displayName = useCallback((name) => {
        const meta = pluginNames[name]
        return (meta && meta.displayName) || name
      }, [pluginNames])

      // Level 1: plugin categories (keyed by package name, shown by Chinese title).
      // Only plugins that actually own orphan files are offered as categories.
      const categories = useMemo(() => {
        const map = new Map()
        for (const it of orphanItems) {
          for (const n of it.plugins || []) {
            if (!map.has(n)) map.set(n, { key: n, count: 0, bytes: 0, versions: new Set() })
            const c = map.get(n)
            c.count++
            c.bytes += it.bytes
            for (const p of it.packages || []) if (p.name === n && p.version) c.versions.add(p.version)
          }
        }
        if (orphanItems.some(i => !(i.plugins || []).length)) {
          const c = { key: '__unattributed__', count: 0, bytes: 0, versions: new Set() }
          for (const it of orphanItems) if (!(it.plugins || []).length) { c.count++; c.bytes += it.bytes }
          map.set('__unattributed__', c)
        }
        return [...map.values()].sort((a, b) => b.count - a.count)
      }, [orphanItems])

      // Level 2: versions under the selected plugin category (or all when none).
      const versionOptions = useMemo(() => {
        const s = new Set()
        const pools = pluginFilter.length === 0
          ? orphanItems
          : orphanItems.filter(i => pluginFilter.includes('__unattributed__')
              ? !(i.plugins || []).length
              : (i.plugins || []).some(n => pluginFilter.includes(n)))
        for (const it of pools) {
          for (const p of it.packages || []) if (p.version) s.add(p.version)
        }
        return [...s].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      }, [orphanItems, pluginFilter])

      // Filter preview is computed locally so clicking chips immediately changes
      // the visible list; it never changes the orphan execution set.
      const filteredOrphans = useMemo(() => orphanItems.filter(i => {
        const hitPlugin = pluginFilter.length === 0
          || pluginFilter.includes('__unattributed__') && !(i.plugins || []).length
          || (i.plugins || []).some(n => pluginFilter.includes(n))
        const hitVersion = versionFilter.length === 0
          || (i.packages || []).some(p => versionFilter.includes(p.version))
        return hitPlugin && hitVersion
      }), [orphanItems, pluginFilter, versionFilter])
      const paged = useMemo(() => filteredOrphans.slice(page * pageSize, (page + 1) * pageSize), [filteredOrphans, page])
      const pageCount = Math.max(1, Math.ceil(filteredOrphans.length / pageSize))

      const toggle = (arr, setArr, v) => {
        setArr(arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v])
        setPage(0)
      }

      const togglePlugin = (v) => {
        const next = pluginFilter.includes(v) ? pluginFilter.filter(x => x !== v) : [...pluginFilter, v]
        setPluginFilter(next)
        // Versions listed under the previous category no longer apply.
        setVersionFilter([])
        setPage(0)
      }

      const s = scan?.summary

      const style = {
        root: { padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14, color: 'var(--dsw-alias-label-primary)' },
        card: { border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 10, padding: 14, background: 'var(--dsw-alias-bg-layer-1)' },
        row: { display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' },
        btn: { padding: '6px 12px', borderRadius: 8, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', cursor: 'pointer' },
        btnPrimary: { padding: '6px 12px', borderRadius: 8, border: '1px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-button-primary-fill)', color: 'var(--dsw-alias-label-primary-foreground)', cursor: 'pointer' },
        btnDanger: { padding: '6px 12px', borderRadius: 8, border: '1px solid var(--dsw-alias-state-error-primary)', background: 'var(--dsw-alias-state-error-primary)', color: 'var(--dsw-alias-label-primary-foreground)', cursor: 'pointer' },
        muted: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12 },
        error: { color: 'var(--dsw-alias-state-error-primary)', fontSize: 13, whiteSpace: 'pre-wrap' },
        ok: { color: 'var(--dsw-alias-state-success-primary)', fontSize: 13 },
        table: { width: '100%', borderCollapse: 'collapse', fontSize: 12 },
        th: { textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid var(--dsw-alias-border-l1)', whiteSpace: 'nowrap', color: 'var(--dsw-alias-label-secondary)' },
        td: { padding: '6px 8px', borderBottom: '1px solid var(--dsw-alias-border-l1)', verticalAlign: 'top' },
        pathCell: { wordBreak: 'break-all', maxWidth: 420 },
        chip: { display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 11, marginRight: 4, marginBottom: 4, border: '1px solid var(--dsw-alias-border-l2)', color: 'var(--dsw-alias-label-primary)' },
        chipOn: { display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 11, marginRight: 4, marginBottom: 4, border: '1px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-interactive-bg-hover-accent)', color: 'var(--dsw-alias-brand-text)' },
      }

      return h('div', { style: style.root },
        h('div', null,
          h('div', { style: { fontSize: 18, fontWeight: 600 } }, t('title')),
          h('div', { style: style.muted }, t('subtitle')),
        ),
        error ? h('div', { style: style.error }, `${t('error')}: ${error}`) : null,
        notice ? h('div', { style: style.ok }, notice) : null,
        busy ? h('div', { style: style.muted }, busy === 'scan' ? t('scanning') : busy === 'prune' ? t('pruning') : busy === 'restore' ? t('restoring') : busy) : null,

        h('div', { style: { ...style.card, ...style.row } },
          h('button', { style: style.btnPrimary, disabled: !!busy, onClick: runScan }, busy === 'scan' ? t('scanning') : t('scan')),
          h('button', { style: style.btn, disabled: !!busy || !scan, onClick: () => exportData('json') }, t('exportJson')),
          h('button', { style: style.btn, disabled: !!busy || !scan, onClick: () => exportData('csv') }, t('exportCsv')),
          status ? h('span', { style: style.muted }, `profile: ${status.profileDir}`) : null,
          status ? h('span', { style: style.muted }, `store: ${status.storeDir || '-'}`) : null,
        ),

        h('div', { style: style.card },
          h('div', { style: { fontWeight: 600, marginBottom: 6 } }, t('filterTitle')),
          h('div', { style: style.muted }, t('filterHint')),
          h('div', { style: { marginTop: 8 } }, h('div', { style: style.muted }, t('level1Plugins'))),
          h('div', { style: { marginTop: 4, maxHeight: 150, overflow: 'auto' } },
            categories.length === 0 ? h('span', { style: style.muted }, t('empty')) :
              categories.map(c => h('span', {
                key: c.key, style: pluginFilter.includes(c.key) ? style.chipOn : style.chip, role: 'button', tabIndex: 0,
                title: c.key === '__unattributed__' ? t('unattributed') : c.key,
                onClick: () => togglePlugin(c.key),
                onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') togglePlugin(c.key) },
              }, `${c.key === '__unattributed__' ? t('unattributed') : displayName(c.key)} (${c.count})`))
          ),
          h('div', { style: { marginTop: 8 } }, h('div', { style: style.muted }, t('level2Versions'))),
          h('div', { style: { marginTop: 4, maxHeight: 140, overflow: 'auto' } },
            versionOptions.length === 0 ? h('span', { style: style.muted }, t('empty')) :
              versionOptions.map(v => h('span', {
                key: v, style: versionFilter.includes(v) ? style.chipOn : style.chip, role: 'button', tabIndex: 0,
                onClick: () => toggle(versionFilter, setVersionFilter, v),
                onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') toggle(versionFilter, setVersionFilter, v) },
              }, v))
          ),
          h('div', { style: { marginTop: 8 } },
            h('button', { style: style.btn, disabled: !pluginFilter.length && !versionFilter.length, onClick: () => { setPluginFilter([]); setVersionFilter([]) } }, t('clearFilter')),
            h('span', { style: { ...style.muted, marginLeft: 10 } }, `${t('summaryOrphan')}: ${s ? s.orphanCount : '-'} / ${t('filteredOrphans')}: ${filteredOrphans.length}`),
          ),
        ),

        s ? h('div', { style: { ...style.card, ...style.row } },
          h('span', null, `${t('summaryOrphan')}: ${s.orphanCount}`),
          h('span', null, `${t('summaryOrphanBytes')}: ${fmtBytes(s.orphanBytes)}`),
          h('span', null, `${t('summaryShared')}: ${s.sharedCount}`),
          h('span', null, `${t('summaryUnattributed')}: ${s.unattributedOrphans}`),
        ) : null,

        scan ? h('div', { style: style.card },
          h('div', { style: { fontWeight: 600, marginBottom: 6 } }, `${t('listTitle')} (${filteredOrphans.length})`),
          filteredOrphans.length === 0 ? h('div', { style: style.muted }, t('noOrphan')) :
            h('div', { style: { overflow: 'auto', maxHeight: 420 } },
              h('table', { style: style.table },
                h('thead', null, h('tr', null,
                  h('th', { style: style.th }, t('colPath')),
                  h('th', { style: style.th }, t('colState')),
                  h('th', { style: style.th }, t('colPkg')),
                  h('th', { style: style.th }, t('colPlugin')),
                  h('th', { style: style.th }, t('colBytes')),
                  h('th', { style: style.th }, t('colHit')),
                )),
                h('tbody', null, paged.map(i => h('tr', { key: i.relPath },
                  h('td', { style: { ...style.td, ...style.pathCell } }, i.relPath),
                  h('td', { style: style.td }, t('stateOrphan')),
                  h('td', { style: style.td }, (i.packages || []).length ? i.packages.map(p => `${p.name}@${p.version}`).join(', ') : t('unattributed')),
                  h('td', { style: style.td }, (i.plugins || []).length
                    ? i.plugins.map(n => `${displayName(n)}（${n}）`).join(', ')
                    : t('unattributed')),
                  h('td', { style: style.td }, fmtBytes(i.bytes)),
                  h('td', { style: style.td }, t('yes')),
                ))),
              )
            ),
          h('div', { style: { ...style.row, marginTop: 8 } },
            h('button', { style: style.btn, disabled: page <= 0, onClick: () => setPage(page - 1) }, '‹'),
            h('span', { style: style.muted }, `${page + 1} / ${pageCount}`),
            h('button', { style: style.btn, disabled: page >= pageCount - 1, onClick: () => setPage(page + 1) }, '›'),
          ),
        ) : h('div', { style: style.muted }, t('empty')),

        scan ? h('div', { style: style.card },
          h('div', { style: { fontWeight: 600, marginBottom: 6 } }, t('previewTitle')),
          h('div', { style: { marginBottom: 6 } }, `${t('planDelete')}: ${s.orphanCount} / ${fmtBytes(s.orphanBytes)}`),
          h('div', { style: { ...style.muted, marginBottom: 8 } }, t('snapshotNeed')),
          h('div', { style: style.row },
            h('button', { style: style.btnPrimary, disabled: !!busy, onClick: createSnapshot }, busy === 'snapshot' ? t('snapshotting') : t('snapshotBtn')),
            h('button', { style: style.btnDanger, disabled: !!busy, onClick: runPrune }, busy === 'prune' ? t('pruning') : (busy === 'snapshot' ? t('snapshotting') : t('pruneBtn'))),
          ),
          activeSnapshot && activeSnapshot.dir ? h('div', { style: { ...style.muted, marginTop: 8 } },
            `${t('snapshotDone')}: ${activeSnapshot.dir} · ${t('snapshotFiles')} ${activeSnapshot.files} · ${t('snapshotBytes')} ${fmtBytes(activeSnapshot.totalBytes)}`) : h('div', { style: { ...style.muted, marginTop: 8 } }, t('snapshotAutoHint')),
          error ? h('div', { style: { ...style.error, marginTop: 8 } }, `${t('error')}: ${error}`) : null,
          pending === 'prune' ? h('div', { style: { ...style.card, marginTop: 8, border: '1px solid var(--dsw-alias-state-error-primary)' } },
            h('div', null, t('pruneConfirm')),
            h('div', { style: { ...style.row, marginTop: 8 } },
              h('button', { style: style.btnDanger, disabled: !!busy, onClick: doPrune }, busy === 'prune' ? t('pruning') : t('pruneBtn')),
              h('button', { style: style.btn, disabled: !!busy, onClick: () => setPending(null) }, t('cancel')),
            ),
          ) : null,
        ) : null,

        h('div', { style: style.card },
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
            h('div', { style: { fontWeight: 600 } }, `${t('snapshotsTitle')} (${snapshots.length})`),
            snapshots.length > 0 ? h('button', {
              style: style.btn, disabled: !!busy,
              onClick: () => setPendingDeleteSnapshot('__all__'),
            }, t('snapshotDeleteAll')) : null,
          ),
          snapshots.length === 0 ? h('div', { style: { ...style.muted, marginTop: 6 } }, t('snapshotsEmpty')) :
            h('div', { style: { marginTop: 6 } }, snapshots.map(s => h('div', {
              key: s.dir,
              style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '4px 0', borderBottom: '1px solid var(--dsw-alias-border-l1)' },
            },
              h('div', { style: { fontSize: 12, wordBreak: 'break-all' } },
                h('div', null, s.name),
                h('div', { style: { color: 'var(--dsw-alias-label-secondary)' } },
                  `${t('snapshotCreated')}: ${s.createdAt || '-'} · ${t('snapshotFilesLabel')}: ${s.files} · ${t('snapshotSize')}: ${fmtBytes(s.bytes)}`),
              ),
              h('button', {
                style: style.btn, disabled: !!busy,
                onClick: () => setPendingDeleteSnapshot(s.dir),
              }, t('snapshotDelete')),
            ))),
          pendingDeleteSnapshot === '__all__' ? h('div', { style: { ...style.card, marginTop: 8, border: '1px solid var(--dsw-alias-state-error-primary)' } },
            h('div', null, t('snapshotDeleteAllConfirm')),
            h('div', { style: { ...style.row, marginTop: 8 } },
              h('button', { style: style.btnDanger, disabled: !!busy, onClick: deleteAllSnapshotsNow }, t('snapshotDeleteAll')),
              h('button', { style: style.btn, disabled: !!busy, onClick: () => setPendingDeleteSnapshot(null) }, t('cancel')),
            ),
          ) : pendingDeleteSnapshot ? h('div', { style: { ...style.card, marginTop: 8, border: '1px solid var(--dsw-alias-state-error-primary)' } },
            h('div', null, t('snapshotDeleteConfirm')),
            h('div', { style: { fontSize: 12, wordBreak: 'break-all', marginTop: 4 } }, pendingDeleteSnapshot),
            h('div', { style: { ...style.row, marginTop: 8 } },
              h('button', { style: style.btnDanger, disabled: !!busy, onClick: () => deleteSnapshotNow(pendingDeleteSnapshot) }, t('snapshotDelete')),
              h('button', { style: style.btn, disabled: !!busy, onClick: () => setPendingDeleteSnapshot(null) }, t('cancel')),
            ),
          ) : null,
        ),

        result ? h('div', { style: style.card },
          h('div', { style: { fontWeight: 600, marginBottom: 6 } }, t('resultTitle')),
          h('div', null, `${t('before')}: ${result.before.files} files / ${fmtBytes(result.before.bytes)} (orphan ${result.before.orphans})`),
          h('div', null, `${t('after')}: ${result.after.files} files / ${fmtBytes(result.after.bytes)} (orphan ${result.after.orphans})`),
          h('div', null, `${t('freedFiles')}: ${result.before.files - result.after.files}`),
          h('div', null, `${t('freedBytes')}: ${fmtBytes(result.before.bytes - result.after.bytes)}`),
          h('div', null, `${t('exitCode')}: ${result.exitCode}`),
          h('div', { style: { ...style.row, marginTop: 8 } },
            h('label', { style: style.row },
              h('input', { type: 'checkbox', checked: overwrite, onChange: (e) => setOverwrite(e.target.checked) }),
              t('overwrite'),
            ),
            h('button', { style: style.btn, disabled: !!busy, onClick: runRestore }, busy === 'restore' ? t('restoring') : t('restoreBtn')),
          ),
          pending === 'restore' ? h('div', { style: { ...style.card, marginTop: 8, border: '1px solid var(--dsw-alias-state-error-primary)' } },
            h('div', null, t('restoreConfirm')),
            h('div', { style: { ...style.row, marginTop: 8 } },
              h('button', { style: style.btnDanger, disabled: !!busy, onClick: doRestore }, busy === 'restore' ? t('restoring') : t('restoreBtn')),
              h('button', { style: style.btn, disabled: !!busy, onClick: () => setPending(null) }, t('cancel')),
            ),
          ) : null,
        ) : null,
      )
    }

    function CleanerTab(props) {
      const t = (key) => {
        const loc = props.t
        if (typeof loc === 'function') {
          try {
            const v = loc(key)
            if (typeof v === 'string' && v && v !== key) return v
          } catch { /* ignore */ }
        }
        return zh[key] || key
      }
      return h(Panel, { t })
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, 'zh-CN': zh, en }), 'dsh-pnpm-store-cleaner: locale')
        const t = typeof ctx.locale.bind === 'function' ? ctx.locale.bind(NS) : (key) => zh[key] || key
        ctx.slots.inject('plugins.tab', () => ctx.slots.register({
          name: 'plugins.tab',
          id: NS,
          order: 5,
          label: () => 'pnpm store 清理',
          locale: NS,
          inject: () => ({ t }),
        }, CleanerTab))
      },
    }
  },
})
