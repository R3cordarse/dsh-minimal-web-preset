/**
 * Shared helpers for the dsh-minimal-web-preset components.
 *
 * Both components read the live `minimal` declaration from the Loader tree at
 * startup and derive their own plugin list from a deep clone of it, so an
 * upstream DSH change to `minimal` flows into every preset this package
 * registers on the next Host start or profile recomposition.
 */

export const SOURCE_PRESET_ID = 'minimal'
export const PRESET_ROW = '@deepseek-ai/dsh-agent-preset'
export const WEB_TOOL_PACKAGE = '@deepseek-ai/dsh-tool-web'
export const FILESYSTEM_PACKAGE = '@deepseek-ai/dsh-tool-fs'
export const FILESYSTEM_SEARCH_PACKAGE = '@deepseek-ai/dsh-tool-fs-search'
export const DEFAULT_SEARCH_TIMEOUT_MS = 60000

export function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Find the shipped `minimal` preset declaration in the Loader tree. */
export function findMinimalConfig(ctx) {
  for (const entry of ctx.loader.entries()) {
    const options = entry.options
    if (!options || options.name !== PRESET_ROW) continue
    const config = options.config
    if (isRecord(config) && config.id === SOURCE_PRESET_ID && Array.isArray(config.plugins)) return config
  }
  return undefined
}

/**
 * Return a deep clone of the shipped `minimal` plugin list, or throw with a
 * diagnostic when the declaration is missing.
 */
export function loadMinimalPlugins(ctx) {
  const source = findMinimalConfig(ctx)
  if (!source) {
    throw new Error(`dsh-minimal-web-preset: cannot find the shipped "${SOURCE_PRESET_ID}" preset declaration in the Loader tree`)
  }
  return structuredClone(source.plugins)
}

function findRowIndex(plugins, name) {
  return plugins.findIndex(row => isRecord(row) && row.name === name)
}

/** Return a copy of the plugin list with a web tool row added after the filesystem rows. */
export function withWebTool(plugins, options) {
  if (findRowIndex(plugins, WEB_TOOL_PACKAGE) !== -1) return plugins

  const webTool = {
    id: 'tool-web',
    name: WEB_TOOL_PACKAGE,
    config: {
      fetch: options.fetch,
      searchTimeoutMs: options.searchTimeoutMs,
    },
  }
  const next = [...plugins]
  let anchor = -1
  for (const [index, row] of next.entries()) {
    if (!isRecord(row)) continue
    if (row.name === FILESYSTEM_PACKAGE || row.name === FILESYSTEM_SEARCH_PACKAGE) anchor = index
  }
  next.splice(anchor === -1 ? next.length : anchor + 1, 0, webTool)
  return next
}

/**
 * Return a copy of the plugin list whose filesystem tool row reads, writes, and
 * edits: the shipped `minimal` row is updated in place (by name), or a complete
 * row is appended when the source composition has none. `readImage` keeps its
 * source value, and `applyPatch` stays unset because it follows `edit` in
 * `@deepseek-ai/dsh-tool-fs`.
 */
export function withFilesystemTools(plugins) {
  const next = [...plugins]
  const index = findRowIndex(next, FILESYSTEM_PACKAGE)
  if (index === -1) {
    next.push({
      id: 'tool-fs',
      name: FILESYSTEM_PACKAGE,
      config: { read: true, readImage: true, write: true, edit: true },
    })
    return next
  }
  const row = next[index]
  next[index] = {
    ...row,
    config: {
      ...(isRecord(row.config) ? row.config : {}),
      read: true,
      write: true,
      edit: true,
    },
  }
  return next
}

/**
 * Return a copy of the plugin list with a filesystem search row (`glob`,
 * `grep`) added after the filesystem tool row. `sampleOverCapGlobResults` is a
 * required field of `@deepseek-ai/dsh-tool-fs-search` and has no fallback.
 */
export function withFileSearchTool(plugins) {
  if (findRowIndex(plugins, FILESYSTEM_SEARCH_PACKAGE) !== -1) return plugins

  const next = [...plugins]
  const fsIndex = findRowIndex(next, FILESYSTEM_PACKAGE)
  next.splice(fsIndex === -1 ? next.length : fsIndex + 1, 0, {
    id: 'tool-fs-search',
    name: FILESYSTEM_SEARCH_PACKAGE,
    config: { sampleOverCapGlobResults: false },
  })
  return next
}

export function readOptions(config) {
  return {
    fetch: typeof config?.fetch === 'boolean' ? config.fetch : true,
    searchTimeoutMs: typeof config?.searchTimeoutMs === 'number' && Number.isFinite(config.searchTimeoutMs)
      ? config.searchTimeoutMs
      : DEFAULT_SEARCH_TIMEOUT_MS,
  }
}

/** Register a preset definition and tie its disposer to this plugin's fiber. */
export async function registerPreset(ctx, definition, label) {
  const dispose = await ctx.agentPresets.register(definition)
  ctx.effect(() => dispose, label)
}
