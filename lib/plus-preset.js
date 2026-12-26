/**
 * dsh-minimal-web-preset/plus
 *
 * Component `dsh-minimal-plus-preset`: registers the `minimal-plus` agent
 * preset ("不极简的极简模式") — the DSH-shipped `minimal` composition plus the
 * model-facing filesystem tools (read, read_image, write, edit, apply_patch,
 * glob, grep) and the web tools (web_search, web_fetch). Like the sibling
 * component it reads the live `minimal` declaration from the Loader tree at
 * startup, so an upstream change to `minimal` flows in on the next Host start
 * or profile recomposition.
 */

import {
  loadMinimalPlugins,
  readOptions,
  registerPreset,
  withFileSearchTool,
  withFilesystemTools,
  withWebTool,
} from './core.js'

export const name = 'dsh-minimal-plus-preset'
export const inject = ['loader', 'agentPresets']

const PRESET_ID = 'minimal-plus'

export async function apply(ctx, config = {}) {
  const options = readOptions(config)
  const plugins = withWebTool(
    withFileSearchTool(withFilesystemTools(loadMinimalPlugins(ctx))),
    options,
  )
  const definition = {
    id: PRESET_ID,
    name: '不极简的极简模式',
    description: options.fetch
      ? '极简模式的骨架，加上 read、write、edit、apply_patch、glob、grep 文件工具，以及 web_search 与 web_fetch 联网能力。'
      : '极简模式的骨架，加上 read、write、edit、apply_patch、glob、grep 文件工具，以及 web_search 联网能力。',
    order: 8,
    plugins,
  }

  await registerPreset(ctx, definition, 'dsh-minimal-web-preset.plus-registration')
}
