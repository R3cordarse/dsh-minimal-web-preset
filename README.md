# dsh-minimal-web-preset

DeepSeek Harness 的极简系 Agent 预设包：以 DSH 自带的 `minimal` 组合为底，按需加工具。一个 bundle 里挂两个 host 插件组件，互相独立：

| 组件（Loader 行 id） | 入口 | 预设 id | 显示名 | 内容 |
|---|---|---|---|---|
| `dsh-minimal-web-preset`（`minimal-web-host`） | 包根 `dsh-minimal-web-preset` | `minimal-web` | 极简 + 联网搜索 | `minimal` + `web_search`、`web_fetch` |
| `dsh-minimal-web-preset/plus`（`minimal-plus-host`） | 子路径 `dsh-minimal-web-preset/plus` | `minimal-plus` | 不极简的极简模式 | `minimal` + `read` / `read_image` / `write` / `edit` / `apply_patch`、`glob` / `grep` + `web_search` / `web_fetch` |

## 工作方式

两个组件各自独立：Host 启动（或 profile 重组）时，每个组件都从 Loader 读取当前安装的 `minimal` 预设声明，**深拷贝**其插件清单，随后插入或调整自己的行，再通过 `ctx.agentPresets.register()` 注册为对应预设。

- **`minimal-web`**：在清单里插入一行 `@deepseek-ai/dsh-tool-web`（若源清单已有该行则沿用，不重复插入），位置紧跟文件系统工具行之后。
- **`minimal-plus`**：
  - 找到源清单里的 `@deepseek-ai/dsh-tool-fs` 行，就地打开 `read` / `write` / `edit`（`readImage` 保持原值，`apply_patch` 不显式写——它跟随 `edit` 自动注册）；源清单若没有这一行，则追加一整行完整配置；
  - 在它后面插入 `@deepseek-ai/dsh-tool-fs-search`（`sampleOverCapGlobResults: false`，该字段必填），提供 `glob` / `grep`；
  - 再插入 `@deepseek-ai/dsh-tool-web`，提供 `web_search` / `web_fetch`。

因此 DSH 升级后如果自带的 `minimal` 清单发生变化，两个预设会在下次 Host 启动/重组时自动跟随，不需要手动同步 YAML。已有会话仍保留旧 revision，新会话才使用新定义。

两个组件分别注册各自的预设并各自释放；其中一个激活失败（例如找不到源 `minimal` 声明）不影响另一个。

## 安装

```sh
dsh plugin --profile web add dsh-minimal-web-preset
```

也可以在 DSH 的插件管理里把本包作为 bundle 安装。安装后在**新建会话**的预选模式中选择「极简 + 联网搜索」或「不极简的极简模式」。

需要 profile 中存在声明式的 `minimal` 预设（当前 Web profile 自带）。本包没有 `engines.dsh` 版本限制。

## 配置

bundle 默认给两个 host 组件都传入：

```yaml
fetch: true
searchTimeoutMs: 60000
```

只需要 `web_search`、不要 `web_fetch` 时，在 profile 的 `cordis.patch.yml` 中按行 id 覆盖（`config` 整体替换，未写的字段用插件默认值）：

```yaml
- id: minimal-web-host
  config:
    fetch: false

- id: minimal-plus-host
  config:
    fetch: false
```

两个组件可以单独停用（插件管理里关掉对应行，或在 profile patch 里给该行 `disabled: true`），另一个预设不受影响。

## 插件页展示

插件管理页与本包相关的标题和描述来自 locale 元信息，而不是 `package.json` 的 `description`（后者只在 locale 缺失时兜底）：

- `locale/zh.json`、`locale/en.json`：组合包与包根组件行（`dsh-minimal-web-preset`）；
- `locale/plus/zh.json`、`locale/plus/en.json`：`plus` 子路径组件行（`dsh-minimal-web-preset/plus`，即 `minimal-plus-host`）。

包根组件行与组合包共用一份文案，标题「极简 + 联网工具」，只介绍 `minimal-web`（`web_search` / `web_fetch`）；`plus` 组件行标题「极简 + 文件与联网工具」，介绍 `minimal-plus`（文件工具加联网工具）。两份文案互不复用对方的能力。

其他界面语言按语言链回退到 `en.json`。改动这些文件后需要重新安装插件（或重新发布后再安装）才会在插件页生效，因为页面读取的是 profile 中已安装的拷贝。

## 预设细节

- 预设 id 固定为 `minimal-web`（顺序 6）与 `minimal-plus`（顺序 8），显示名分别为「极简 + 联网搜索」「不极简的极简模式」。
- 如果源 `minimal` 里已经有 `@deepseek-ai/dsh-tool-web` 或 `@deepseek-ai/dsh-tool-fs-search` 行，组件会沿用那一行，不再插入重复行。
- `minimal-plus` 不写 `applyPatch` 开关：`@deepseek-ai/dsh-tool-fs` 的 `applyPatch` 默认取 `edit` 的值，开启 `edit` 即提供 `apply_patch`。
- `minimal-plus` 仍不算标准模式：不含 `AGENTS.md` / `CLAUDE.md` 指令加载（`dsh-agent-instructions`）、skills（`skill-filesystem` / `tool-skill`）、`fs-observation-policy`、plan mode、todo、subagent 等行。
- 读取源声明使用 Loader 的 `entries()` 和 `agentPresets` 服务；这两个 API 若在未来的 DSH 版本中变化，可能需要随版本适配。
- 预设中的 web provider（搜索/抓取）在 Host 层由 `dsh-base` 挂载，本包不重复挂载。

## 开发

```sh
node --test
```

## License

MIT
