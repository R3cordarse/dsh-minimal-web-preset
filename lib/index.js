/**
 * dsh-minimal-web-preset
 *
 * Registers the `minimal-web` agent preset: the DSH-shipped `minimal`
 * composition plus the model-facing web tools. The source composition is read
 * from the live Loader tree at startup, so a DSH update that changes the
 * `minimal` preset flows into `minimal-web` on the next Host start or profile
 * recomposition.
 */

export const name = 'dsh-minimal-web-preset'
export const inject = ['loader', 'agentPresets']

const SOURCE_PRESET_ID = 'minimal'
const PRESET_ID = 'minimal-web'
const PRESET_ROW = '@deepseek-ai/dsh-agent-preset'
const WEB_TOOL_PACKAGE = '@deepseek-ai/dsh-tool-web'
const FILESYSTEM_PACKAGE = '@deepseek-ai/dsh-tool-fs'
const DEFAULT_SEARCH_TIMEOUT_MS = 60000

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Find the shipped `minimal` preset declaration in the Loader tree. */
function findMinimalConfig(ctx) {
  for (const entry of ctx.loader.entries()) {
    const options = entry.options
    if (!options || options.name !== PRESET_ROW) continue
    const config = options.config
    if (isRecord(config) && config.id === SOURCE_PRESET_ID && Array.isArray(config.plugins)) return config
  }
  return undefined
}

/** Return a copy of the source plugin list with a web tool row added. */
function withWebTool(plugins, options) {
  if (plugins.some(row => isRecord(row) && row.name === WEB_TOOL_PACKAGE)) return plugins

  const webTool = {
    id: 'tool-web',
    name: WEB_TOOL_PACKAGE,
    config: {
      fetch: options.fetch,
      searchTimeoutMs: options.searchTimeoutMs,
    },
  }
  const next = [...plugins]
  const filesystemRow = next.findIndex(row => isRecord(row) && row.name === FILESYSTEM_PACKAGE)
  next.splice(filesystemRow === -1 ? next.length : filesystemRow + 1, 0, webTool)
  return next
}

function readOptions(config) {
  return {
    fetch: typeof config?.fetch === 'boolean' ? config.fetch : true,
    searchTimeoutMs: typeof config?.searchTimeoutMs === 'number' && Number.isFinite(config.searchTimeoutMs)
      ? config.searchTimeoutMs
      : DEFAULT_SEARCH_TIMEOUT_MS,
  }
}

export async function apply(ctx, config = {}) {
  const options = readOptions(config)
  const source = findMinimalConfig(ctx)
  if (!source) {
    throw new Error(`dsh-minimal-web-preset: cannot find the shipped "${SOURCE_PRESET_ID}" preset declaration in the Loader tree`)
  }

  const definition = {
    id: PRESET_ID,
    name: '极简 + 联网搜索',
    description: options.fetch
      ? '极简模式的组合，额外提供 web_search 与 web_fetch 联网能力。'
      : '极简模式的组合，额外提供 web_search 联网能力。',
    order: 6,
    plugins: withWebTool(structuredClone(source.plugins), options),
  }

  const dispose = await ctx.agentPresets.register(definition)
  ctx.effect(() => dispose, 'dsh-minimal-web-preset.registration')
}
