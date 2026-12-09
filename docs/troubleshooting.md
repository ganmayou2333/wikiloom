# 故障排查

按症状定位问题。每一条都给出可直接执行的检查命令。

## 检查工作流失败

在仓库的 Actions 页面打开失败的那次运行，按步骤定位失败原因。

- 缺少一级标题：每个页面必须以 `# 标题` 开头，且代码块里的 `#` 不算数。
- 附件不被允许：`wiki.config.json` 的 `attachments.allowedExtensions` 列出允许的扩展名，附件需放在 `content/public/` 及其任意子目录下。
- 附件超过大小上限：`attachments.maxBytes` 控制单文件字节上限，默认 5 MiB。
- 图片不存在：Markdown 中的图片引用必须在仓库内能找到对应文件。
- 站内链接失效：构建期会校验页面之间的相对链接，失效即阻止合并。

本地复现全部检查：

```bash
npm ci
npm run check
```

## 自动合并没有发生

自动合并只在同时满足下列条件时才会执行，任一不满足都会保持 PR 开放：

- `wiki.config.json` 的 `automation.mode` 为 `auto`；
- 提交者位于 `automation.trustedAuthors` 中，且名单不为空；
- 全部变更都位于 `automation.allowedPaths` 内，且未命中禁止路径；
- 变更只是新增或修改，不包含删除或重命名；
- 最新的必需检查全部通过。

排查方式：打开 `Auto merge trusted contributions` 工作流的运行日志，日志会写明具体是哪一条不满足。

如果日志提示无法把检查结果唯一绑定到目标 PR，说明该 PR 来自 fork，GitHub 未在事件中提供可唯一验证的关联信息，脚本会安全跳过并交由人工处理。

## 合并成功但 Pages 没有更新

- GITHUB_TOKEN 产生的推送不会触发新的工作流。自动合并脚本会在合并成功后显式触发发布；若触发失败，请到 Actions 手动运行 `Deploy Wiki`。
- 确认 `Settings → Pages → Build and deployment → Source` 已选择 `GitHub Actions`。
- 构建失败不会执行部署步骤，上一次成功发布的站点会保留。可先在本地运行 `npm run check` 复现。

## 站点打开是 404 或资源路径不对

- 项目站点的地址为 `https://<用户>.github.io/<仓库>/`，发布时会自动写入 `base`。
- 检查 `content/.vitepress/config.mjs` 中的 `base` 是否被部署流程覆盖；本地预览时 `WIKI_BASE` 默认为根路径。

## 搜索没有结果

- 检索索引是构建期产物。站点里没有 `content/public/search/light.json`，说明索引没生成：运行 `npm run search:build` 重新生成；`npm run dev`、`npm run build`、`npm run check` 会自动生成。
- 搜到的是旧内容：内容改过但没有重新构建时，索引仍是旧的，重新构建即可。
- 某个词搜不到：该词必须真的出现在页面正文里。导航标题、页脚署名、分类页这些壳层文字不在索引范围内。
- 搜索框不出现：搜索界面由 `content/.vitepress/theme/components/SearchBox.vue` 渲染；确认 `content/.vitepress/theme/index.js` 仍挂载了它。
- 某个分类的正文加载失败：结果区会给出提示，已加载的部分照常可用；重新构建可排除临时故障。

## 发出去的包装不上，或用户建不起站

发布的是 npm 包，用户拿到的是包里的文件，不是仓库工作副本。仓库里的测试全绿，也验不到 npm 包的文件白名单。

- **发版前跑一次分发链路自检**：

  ```bash
  npm run verify:pack
  ```

  它会打包、用包里的 `bin/wikiloom.mjs` 生成一个临时站点、装依赖、跑构建，并校验产物里的关键文件（首页、快速上手页、分类索引页、检索索引）。任何一步失败都以非零退出——**别发这个包**。

- **npm 包漏发文件**：包内容由 `package.json` 的 `files` 白名单决定。0.1.6 漏发了 `content/.vitepress/marks.mjs`，而主题代码 import 它，结果用户 `npx wikiloom` 出来的站点构建报 `Cannot find module '../marks.mjs'`。`tests/package-files.test.mjs` 会用 `npm pack --dry-run` 的**实际清单**核对：包内被 import 的每个相对模块都必须在包里。新增主题模块后，记得同步 `files` 白名单。

- **改了 `files` 白名单要复核**：`npm pack --dry-run` 会打出真实清单；`npm view <包名> versions` 与 `npm view <包名>@<版本> dist.tarball` 可以对照线上已发布的包。

## 外部链接告警

外部链接只在不可访问时给出警告，不阻止构建。站点上线后若链接确实失效，应在内容中改为有效地址。
