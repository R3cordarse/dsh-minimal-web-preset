# dsh-minimal-web-preset

DeepSeek Harness 的 `minimal-web` Agent 预设：在 DSH 自带的 `minimal` 组合上只增加联网能力（`web_search`、`web_fetch`）。

## 工作方式

本包同时是 bundle 和一个 host 插件。Host 启动（或 profile 重组）时，插件从 Loader 中读取当前安装的 `minimal` 预设声明，克隆其插件清单，插入一行 `@deepseek-ai/dsh-tool-web`，再通过 `ctx.agentPresets.register()` 注册为 `minimal-web`。

因此 DSH 升级后如果自带的 `minimal` 清单发生变化，下次 Host 启动/重组时 `minimal-web` 会自动跟随，不需要手动同步 YAML。已有会话仍保留旧 revision，新会话才使用新定义。

## 安装

```sh
dsh plugin --profile web add dsh-minimal-web-preset
```

也可以在 DSH 的插件管理里把本包作为 bundle 安装。安装后在**新建会话**的预选模式中选择「极简 + 联网搜索」。

需要 profile 中存在声明式的 `minimal` 预设（当前 Web profile 自带）。本包没有 `engines.dsh` 版本限制。

## 配置

bundle 默认给 host 插件传入：

```yaml
fetch: true
searchTimeoutMs: 60000
```

只需要 `web_search`、不要 `web_fetch` 时，在 profile 的 `cordis.patch.yml` 中覆盖该行（`config` 整体替换，未写的字段用插件默认值）：

```yaml
- id: minimal-web-host
  config:
    fetch: false
```

## 细节

- 预设 id 固定为 `minimal-web`，显示名为「极简 + 联网搜索」，顺序为 6。
- 如果源 `minimal` 里已经有 `@deepseek-ai/dsh-tool-web` 行，本插件会沿用那一行，不再插入重复行。
- 找不到源 `minimal` 声明时，本插件激活失败并给出诊断信息。
- 读取源声明使用 Loader 的 `entries()` 和 `agentPresets` 服务；这两个 API 若在未来的 DSH 版本中变化，可能需要随版本适配。
- 预置中的 web provider（搜索/抓取）在 Host 层由 `dsh-base` 挂载，本包不重复挂载。

## License

MIT
