# 织识 · Wikiloom

npm 包：<https://www.npmjs.com/package/wikiloom> · GitHub Packages：<https://github.com/ganmayou2333/wikiloom/packages> · 演示站：<https://ganmayou2333.github.io/wikiloom/> · 许可：Apache-2.0（见 [LICENSE](LICENSE)）

基于 GitHub 仓库、Pull Request、Actions 和 Pages 的开源 Wiki 系统。贡献者使用 Markdown 投稿；提交经检查并合并后发布。

本项目以 npm 包 **`wikiloom`** 分发，一条命令生成一个新站点骨架：

```sh
npx wikiloom my-wiki
cd my-wiki && npm install && npm run dev
```

当前版本：**V0.2.0**，更新记录见 [CHANGELOG.md](CHANGELOG.md)。

源码仓库：<https://github.com/ganmayou2333/wikiloom>

## 快速开始

1. 使用本仓库的 **Use this template** 创建自己的 GitHub 仓库，修改 `wiki.config.json` 和 `content/` 中的示例内容。首页的 hero 文案单独在 `content/index.md` 中修改。
2. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 提交到默认分支。在 **Actions → Deploy Wiki** 查看构建与发布状态；完成后在 Pages 设置中查看网址。仓库路径和自定义域名由部署配置决定。
4. 在仓库规则中要求 `Validate and build` 检查、要求分支为最新，并限制对默认分支的直接推送。测试一个 PR，确认检查、审核和发布符合预期。

发布失败时，先在 Actions 中查看失败步骤；构建失败不会运行部署步骤。修复后重新提交或手动运行 Deploy Wiki。自定义域名请在 Pages 设置完成域名配置和 DNS 验证。

## 站点配置

`wiki.config.json` 控制名称、描述、Logo、主题颜色、页脚、导航、附件和审核策略。`accentColor` 同时决定品牌色的三档明暗和浏览器标签页主题色，改一处即可。顶部链接在 `nav` 中配置；如果删除投稿指南或示例页面，也要更新首页和其他引用。`lang` 设置 HTML 语言。`navigation` 的键是相对于 `content/`、不带 `.md` 后缀的路径；未指定页面自动加入导航。Logo 使用 `content/public/` 下的站点绝对路径，例如 `/logo.svg`（子路径部署请测试）。首页 hero 内容在 `content/index.md` 中。

页面放在 `content/` 下，以 `# 标题` 开始。页面可以用 `[[分类:名称]]` 内联标记或 frontmatter 的 `categories` 声明所属分类，构建期会为每个分类生成分类页，并生成「全部分类」索引页（`/category/index`）。图片和附件放在 `content/public/`（建议使用 `content/public/assets/`），从 Markdown 使用 `/assets/文件名` 引用。附件类型和大小由 `attachments` 设置；`content/public/` 及其任意子目录都可以放附件，内容检查与自动合并策略使用同一套路径约定。不要把敏感信息放入公开仓库。

## 站内搜索

站点自带全文检索：点顶栏的「搜索」按钮，或按 `Ctrl/Cmd+K` 唤起。

检索走的是自建的两级索引，不是框架内置的那一套：

- **轻量索引**：每个页面的标题、摘要与所属分类，打开搜索即可即时过滤，不用等网络。
- **全文分片**：正文按类目切分，命中不足时按片加载，每到一片就重算一次，结果区实时显示「已检索 N / M 类目」。

中文按二元组切分，候选结果再按整串包含判断，因此写在正文中间的词（例如「第一篇」「启用」）也能搜到。命中结果给出「页面 + 小节」和命中位置周围的正文片段，回车直接跳到那一小节。

检索索引由构建期生成（`scripts/build-search-index.mjs`），产物在 `content/public/search/` 下，不进版本库；`npm run dev`、`npm run build`、`npm run check` 都会先生成。体积有硬预算：轻量索引 ≤ 2.5MB、单片 ≤ 1MB、总量 ≤ 40MB，超出即构建失败。

检索参数在 `wiki.config.json` 的 `search` 段：

```json
"search": {
  "buttonText": "搜索",
  "placeholder": "搜索知识库",
  "maxResults": 20
}
```

## 审核模式

默认 `automation.mode` 为 `manual`，即通过检查后由有权限的维护者合并。请配置默认分支保护，要求 `Validate and build` 通过并且分支为最新，限制直接推送，并依团队需要要求审核。自动合并必须启用这些保护，且不能允许 GitHub Actions 绕过保护。

如需自动合并，修改 `wiki.config.json`：

```json
"automation": {
  "mode": "auto",
  "trustedAuthors": ["your-github-login"],
  "allowedPaths": ["content/"],
  "deniedPaths": []
}
```

`allowedPaths` 与 `deniedPaths` 中以 `/` 结尾的条目表示目录，否则表示精确的文件路径；`allowedPaths` 为空时不会自动合并。

自动合并使用仓库自带的 `GITHUB_TOKEN`，需要仓库允许 Actions 具有工作流请求的写权限。合并成功后，工作流显式触发 Deploy Wiki；如合并成功但触发失败，请在 Actions 中手动运行 Deploy Wiki。自动合并只处理可信作者、允许路径下的新增或修改；配置、工作流、构建文件、CODEOWNERS、删除和重命名始终需要人工处理。仓库规则要求人工审批时，自动合并也不会绕过它。

自动合并任务仅在 PR 检查成功后运行；若 GitHub 未在工作流事件中提供可唯一验证的 PR 关联（某些 fork PR 可能如此），则安全跳过并需人工处理。检查先完成而其他必需条件稍后满足时，请重新运行检查或手动合并。任务使用默认分支中的策略重新判断，并尝试仅合并检查过的提交。如果检查失败、Actions 权限不足、分支保护未满足、存在冲突或提交已变化，PR 保持开放，查看 Actions 中 `Auto merge trusted contributions` 的日志。此实现使用带提交 SHA 条件的直接合并，而不预先开启原生 auto-merge，以避免后续变更绕过策略复核。

> 自动合并和 Pages 部署需要在真实 GitHub 仓库验证，包括 fork 投稿、权限和分支规则。不要把本地测试视为该验证的替代。

## Cloudflare 备用源

GitHub Pages 是默认发布源。若要同步部署到 Cloudflare Workers Static Assets，请在仓库 Actions secrets 中添加 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`。令牌只需要目标 Worker 的部署权限；不要把令牌写进仓库文件。

先在 Cloudflare 创建一个 Workers 项目，并把项目名写入 `wrangler.jsonc` 的 `name`。在仓库 Actions variables 中将 `WIKI_CLOUDFLARE_ENABLED` 设置为 `true`，然后运行一次 `Mirror Wiki to Cloudflare`；之后默认分支的每次合并都会构建并同步 Cloudflare。镜像与正式站点一样跟随仓库默认分支，不固定分支名。Cloudflare 的访问地址和自定义域名在 Cloudflare 控制台配置。GitHub Pages 与 Cloudflare 是两个独立入口，Cloudflare 不会自动接管 GitHub Pages 的域名流量。

如果 Cloudflare 构建失败，GitHub Pages 发布仍按自己的工作流运行；在 Cloudflare 修复后可以从 Actions 手动重试镜像部署。

## 本地开发

需要 Node.js 24（`package.json` 已用 `engines` 声明）。当前 VitePress 版本声明依赖 Vite 5，本模板为降低已知开发服务器风险，通过 npm overrides 使用 Vite 7；已验证本项目构建，但该组合超出 VitePress 声明的依赖范围，升级时须重新测试。npm overrides 同时把 KaTeX 固定在已修复原型污染漏洞的 0.19.x，以消除 markdownlint 传递依赖带来的审计告警。运行 `npm ci`，然后使用 `npm run dev`；`npm run check` 执行内容检查、Markdown 检查和构建，`npm test` 运行策略与验收判定测试，`npm run verify:e2e` 在真实仓库上执行端到端验收。

## 相关文档

- [CHANGELOG.md](CHANGELOG.md)：版本更新记录。
- [docs/故障排查](docs/troubleshooting.md)：检查失败、自动合并未生效、Pages 未更新等常见问题。
- [docs/验收清单](docs/acceptance.md)：在真实仓库上走通人工审核与自动合并两条路径的步骤与记录方式。

## 升级与授权

框架更新需要手动同步；建议先比较构建脚本、工作流、主题与配置变更，再在测试仓库验证。

框架代码、构建文件和工作流按 [Apache License 2.0](LICENSE) 提供；模板中的 `content/` Markdown 示例及本 README、投稿说明按 [CC BY 4.0](LICENSE-CONTENT) 提供。保留或改编模板内容时请遵守其署名等条件；您有权授权的新内容可以采用其他许可证，并应明确声明范围。第三方依赖的许可见其各自声明。
