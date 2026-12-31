/**
 * Resolve the display name (中文名称) of an installed DSH plugin.
 *
 * Source of truth: the plugin's own packaged locale file, the same source the
 * DSH Plugin Manager reads (`meta.title`). Preference order: the Chinese
 * locale (`zh.json` / `zh-CN.json` / `zh_CN.json`), then any other locale
 * title is NOT used as a Chinese name. When no usable title exists the
 * display name falls back to the package name, and `source` records that.
 */
import fs from 'node:fs'
import path from 'node:path'

const ZH_LOCALES = ['zh.json', 'zh-CN.json', 'zh_CN.json']

function readTitle(file) {
  try {
    const json = JSON.parse(fs.readFileSync(file, 'utf8'))
    const title = json?.meta?.title
    return typeof title === 'string' && title.trim() ? title.trim() : null
  } catch {
    return null
  }
}

/**
 * @param {string} pkgDir absolute path of the installed package
 * @returns {{ title: string|null, source: string }}
 */
export function readPluginTitle(pkgDir) {
  for (const name of ZH_LOCALES) {
    const file = path.join(pkgDir, 'locale', name)
    if (!fs.existsSync(file)) continue
    const title = readTitle(file)
    if (title) return { title, source: `locale/${name}` }
  }
  return { title: null, source: 'package-name' }
}

/**
 * @param {string} profileDir profile directory that owns node_modules
 * @param {string[]} packageNames package names to resolve
 * @returns {Record<string, { displayName: string, hasZhTitle: boolean, source: string }>}
 */
export function resolvePluginNames(profileDir, packageNames) {
  const meta = {}
  const unique = [...new Set(packageNames.filter(Boolean))]
  for (const name of unique) {
    const dir = path.join(profileDir, 'node_modules', ...name.split('/'))
    let found = { title: null, source: 'package-name' }
    if (fs.existsSync(dir)) found = readPluginTitle(dir)
    if (found.title) {
      meta[name] = { displayName: found.title, hasZhTitle: true, source: found.source }
    } else {
      meta[name] = { displayName: name, hasZhTitle: false, source: 'package-name' }
    }
  }
  return meta
}
