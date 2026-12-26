import assert from 'node:assert/strict'
import { test } from 'node:test'

import * as webComponent from '../lib/index.js'
import * as plusComponent from '../lib/plus-preset.js'

const PERSONA = '@deepseek-ai/dsh-persona'
const TOOL_FS = '@deepseek-ai/dsh-tool-fs'
const TOOL_FS_SEARCH = '@deepseek-ai/dsh-tool-fs-search'
const TOOL_WEB = '@deepseek-ai/dsh-tool-web'

/** A representative copy of the shipped minimal composition. */
function minimalPlugins() {
  return [
    {
      id: 'persona',
      name: PERSONA,
      config: { prefix: 'You are a helpful software engineer assistant.', complete: true, includeRuntimeContext: false },
    },
    {
      id: 'tool-fs',
      name: TOOL_FS,
      config: { read: false, readImage: true, write: false, edit: false },
    },
    {
      id: 'compaction',
      name: 'cordis:group',
      group: true,
      isolate: { compaction: true },
      config: [
        { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
        { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
      ],
    },
    {
      id: 'persistent-shell',
      name: 'cordis:group',
      group: true,
      isolate: { terminals: true },
      config: [
        { id: 'pty', name: '@deepseek-ai/dsh-terminal' },
        { id: 'terminal-bash', name: '@deepseek-ai/dsh-terminal-bash', config: { timeoutMs: 300000 } },
        { id: 'persistent-bash', name: '@deepseek-ai/dsh-tool-bash-persistent', config: { timeoutMs: 300000 } },
      ],
    },
  ]
}

function createHost(plugins = minimalPlugins()) {
  const source = { id: 'minimal', order: 4, plugins }
  const registrations = []
  const effects = []
  const ctx = {
    loader: { entries: () => [{ options: { name: '@deepseek-ai/dsh-agent-preset', config: source } }] },
    agentPresets: {
      register: async definition => {
        registrations.push(definition)
        return () => {}
      },
    },
    effect: (fn, label) => {
      effects.push({ fn, label })
    },
  }
  return { ctx, registrations, effects, source }
}

function namesOf(plugins) {
  return plugins.map(row => row.name)
}

function rowsNamed(plugins, name) {
  return plugins.filter(row => row && row.name === name)
}

test('component metadata', () => {
  assert.equal(webComponent.name, 'dsh-minimal-web-preset')
  assert.equal(plusComponent.name, 'dsh-minimal-plus-preset')
  assert.deepEqual(webComponent.inject, ['loader', 'agentPresets'])
  assert.deepEqual(plusComponent.inject, ['loader', 'agentPresets'])
})

test('minimal-web keeps the shipped minimal composition and inserts tool-web after tool-fs', async () => {
  const { ctx, registrations, effects, source } = createHost()
  const before = structuredClone(source)

  await webComponent.apply(ctx, { fetch: true, searchTimeoutMs: 60000 })

  assert.equal(registrations.length, 1)
  assert.equal(effects.length, 1)
  assert.equal(effects[0].label, 'dsh-minimal-web-preset.registration')

  const preset = registrations[0]
  assert.equal(preset.id, 'minimal-web')
  assert.equal(preset.name, '极简 + 联网搜索')
  assert.equal(preset.order, 6)
  assert.match(preset.description, /web_search/)
  assert.match(preset.description, /web_fetch/)
  assert.deepEqual(namesOf(preset.plugins), [PERSONA, TOOL_FS, TOOL_WEB, 'cordis:group', 'cordis:group'])

  const [webTool] = rowsNamed(preset.plugins, TOOL_WEB)
  assert.deepEqual(webTool, {
    id: 'tool-web',
    name: TOOL_WEB,
    config: { fetch: true, searchTimeoutMs: 60000 },
  })

  // The shipped filesystem row stays as-is, and the source declaration is untouched.
  assert.deepEqual(rowsNamed(preset.plugins, TOOL_FS)[0].config, {
    read: false,
    readImage: true,
    write: false,
    edit: false,
  })
  assert.equal(rowsNamed(preset.plugins, TOOL_FS_SEARCH).length, 0)
  assert.deepEqual(source, before)
})

test('minimal-web honours fetch: false', async () => {
  const { ctx, registrations } = createHost()
  await webComponent.apply(ctx, { fetch: false })

  const preset = registrations[0]
  assert.match(preset.description, /web_search 联网能力/)
  assert.doesNotMatch(preset.description, /web_fetch/)
  assert.deepEqual(rowsNamed(preset.plugins, TOOL_WEB)[0].config, { fetch: false, searchTimeoutMs: 60000 })
})

test('minimal-plus enables the filesystem tools and adds tool-fs-search and tool-web', async () => {
  const { ctx, registrations, effects, source } = createHost()
  const before = structuredClone(source)

  await plusComponent.apply(ctx, { fetch: true, searchTimeoutMs: 60000 })

  assert.equal(registrations.length, 1)
  assert.equal(effects.length, 1)
  assert.equal(effects[0].label, 'dsh-minimal-web-preset.plus-registration')

  const preset = registrations[0]
  assert.equal(preset.id, 'minimal-plus')
  assert.equal(preset.name, '不极简的极简模式')
  assert.equal(preset.order, 8)
  for (const tool of ['read', 'write', 'edit', 'apply_patch', 'glob', 'grep', 'web_search', 'web_fetch']) {
    assert.match(preset.description, new RegExp(tool))
  }
  assert.deepEqual(namesOf(preset.plugins), [
    PERSONA,
    TOOL_FS,
    TOOL_FS_SEARCH,
    TOOL_WEB,
    'cordis:group',
    'cordis:group',
  ])

  // Exactly one of each row; no duplicates.
  assert.equal(rowsNamed(preset.plugins, TOOL_FS).length, 1)
  assert.equal(rowsNamed(preset.plugins, TOOL_FS_SEARCH).length, 1)
  assert.equal(rowsNamed(preset.plugins, TOOL_WEB).length, 1)

  // tool-fs is the shipped row with read/write/edit turned on; readImage stays,
  // applyPatch stays unset because it follows edit.
  const fsRow = rowsNamed(preset.plugins, TOOL_FS)[0]
  assert.deepEqual(fsRow, {
    id: 'tool-fs',
    name: TOOL_FS,
    config: { read: true, readImage: true, write: true, edit: true },
  })
  assert.equal('applyPatch' in fsRow.config, false)

  // tool-fs-search requires sampleOverCapGlobResults explicitly.
  assert.deepEqual(rowsNamed(preset.plugins, TOOL_FS_SEARCH)[0], {
    id: 'tool-fs-search',
    name: TOOL_FS_SEARCH,
    config: { sampleOverCapGlobResults: false },
  })

  assert.deepEqual(rowsNamed(preset.plugins, TOOL_WEB)[0], {
    id: 'tool-web',
    name: TOOL_WEB,
    config: { fetch: true, searchTimeoutMs: 60000 },
  })

  // The source declaration is untouched.
  assert.deepEqual(source, before)
})

test('minimal-plus honours fetch: false', async () => {
  const { ctx, registrations } = createHost()
  await plusComponent.apply(ctx, { fetch: false })

  const preset = registrations[0]
  assert.match(preset.description, /web_search 联网能力/)
  assert.doesNotMatch(preset.description, /web_fetch/)
  assert.deepEqual(rowsNamed(preset.plugins, TOOL_WEB)[0].config, { fetch: false, searchTimeoutMs: 60000 })
})

test('rows already present in the source composition are reused, not duplicated', async () => {
  const plugins = minimalPlugins()
  plugins.splice(2, 0,
    { id: 'tool-fs-search', name: TOOL_FS_SEARCH, config: { sampleOverCapGlobResults: true } },
    { id: 'tool-web', name: TOOL_WEB, config: { fetch: false, searchTimeoutMs: 1234 } },
  )
  const { ctx, registrations } = createHost(plugins)

  await plusComponent.apply(ctx, { fetch: true })
  const preset = registrations[0]

  assert.equal(rowsNamed(preset.plugins, TOOL_FS_SEARCH).length, 1)
  assert.equal(rowsNamed(preset.plugins, TOOL_WEB).length, 1)
  // The source rows are kept verbatim when reused.
  assert.deepEqual(rowsNamed(preset.plugins, TOOL_FS_SEARCH)[0].config, { sampleOverCapGlobResults: true })
  assert.deepEqual(rowsNamed(preset.plugins, TOOL_WEB)[0].config, { fetch: false, searchTimeoutMs: 1234 })
})

test('minimal-plus appends a complete tool-fs row when the source composition has none', async () => {
  const plugins = minimalPlugins().filter(row => row.name !== TOOL_FS)
  const { ctx, registrations } = createHost(plugins)
  await plusComponent.apply(ctx, { fetch: true })

  const preset = registrations[0]
  assert.deepEqual(namesOf(preset.plugins), [
    PERSONA,
    'cordis:group',
    'cordis:group',
    TOOL_FS,
    TOOL_FS_SEARCH,
    TOOL_WEB,
  ])
  assert.deepEqual(rowsNamed(preset.plugins, TOOL_FS)[0], {
    id: 'tool-fs',
    name: TOOL_FS,
    config: { read: true, readImage: true, write: true, edit: true },
  })
})

test('a missing minimal declaration fails each component with its diagnostic', async () => {
  const ctx = {
    loader: { entries: () => [] },
    agentPresets: { register: async () => () => {} },
    effect: () => {},
  }
  const expected = /cannot find the shipped "minimal" preset declaration in the Loader tree/
  await assert.rejects(() => webComponent.apply(ctx, {}), expected)
  await assert.rejects(() => plusComponent.apply(ctx, {}), expected)
})

test('the two components register independently of each other', async () => {
  const web = createHost()
  const plus = createHost()

  await webComponent.apply(web.ctx, {})
  await plusComponent.apply(plus.ctx, {})

  assert.deepEqual(web.registrations.map(preset => preset.id), ['minimal-web'])
  assert.deepEqual(plus.registrations.map(preset => preset.id), ['minimal-plus'])
})
