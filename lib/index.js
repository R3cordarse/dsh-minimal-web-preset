/**
 * dsh-minimal-web-preset
 *
 * Component `dsh-minimal-web-preset`: registers the `minimal-web` agent preset —
 * the DSH-shipped `minimal` composition plus the model-facing web tools. The
 * source composition is read from the live Loader tree at startup, so a DSH
 * update that changes the `minimal` preset flows into `minimal-web` on the next
 * Host start or profile recomposition.
 */

import {
  loadMinimalPlugins,
  readOptions,
  registerPreset,
  withWebTool,
} from './core.js'

export const name = 'dsh-minimal-web-preset'
export const inject = ['loader', 'agentPresets']

const PRESET_ID = 'minimal-web'

export async function apply(ctx, config = {}) {
  const options = readOptions(config)
  const definition = {
    id: PRESET_ID,
    name: '极简 + 联网搜索',
    description: options.fetch
      ? '极简模式的组合，额外提供 web_search 与 web_fetch 联网能力。'
      : '极简模式的组合，额外提供 web_search 联网能力。',
    order: 6,
    plugins: withWebTool(loadMinimalPlugins(ctx), options),
  }

  await registerPreset(ctx, definition, 'dsh-minimal-web-preset.registration')
}
