# 更新日志

本项目采用语义化版本。`0.1.x` 是首个可运行版本系列：内容投稿、检查、审核合并与 Pages 发布链路已可端到端运行。`0.2.x` 起加入中文全文检索、打印版式、分类矩阵与页面工具，并把分发链路纳入发版前自检；同一系列内的修订以 `x` 位递增。

## V0.2.0 - 2026-12-11

把站内搜索换成自建的两级索引，中文正文终于搜得到了。

### 修复

- VitePress 内置的本地搜索按标点切词，一整段中文只落成一个长词条，检索又只做前缀匹配。于是「第一篇」「启用」「目录」「链接」「合并」这类写在正文中间的词一个都搜不到：实测 20 个查询里有 10 个返回 0 条。首页把「全文搜索」当作卖点，这条路走不通。现改为自建索引与检索（`scripts/search-index.mjs`）：中文按二元组切分，候选集再按整串包含判断。
- 内置搜索的结果只给出段落标题，看不出命中在哪一段。新方案返回「页面 + 小节」，并给出命中位置周围的正文片段。
- 检索索引改由构建期生成（`scripts/build-search-index.mjs`）：轻量索引（标题、摘要与所属分类，首屏即时反馈）与按类目切分的全文分片（命中不足时按片懒加载）。体积超预算即构建失败，与六禁同等级。
- **npm 包漏发主题依赖，用户的站点建不起来**：`package.json` 的 `files` 白名单里没有 `content/.vitepress/marks.mjs`，而包内的 `theme/index.js` 正 import 它。已发布的 0.1.6 就带着这个问题（58 个文件的包里缺这一个），`npx wikiloom` 生成的站点构建必失败（`Cannot find module '../marks.mjs'`）。现补齐白名单，并新增 `tests/package-files.test.mjs`：用 `npm pack --dry-run` 的**实际清单**核对，包内被 import 的每个相对模块都必须在包里——这类漏发只有这样才兜得住。

### 新增

- 检索界面 `content/.vitepress/theme/components/SearchBox.vue`：combobox 契约（`role=combobox`、`aria-controls`、结果计数 `aria-live=polite`）、`↑/↓` 选择、`Enter` 打开、`Esc` 关闭、`Ctrl/Cmd+K` 唤起；移动端输入框高度 44px，焦点环 2px 实线，图标用内联 SVG。
- 检索参数集中在 `wiki.config.json` 的 `search` 段：`buttonText`、`placeholder`、`maxResults`。
- 分片清单与体积写入 `content/public/search/report.json`，数字全部实测，不手写。
- 快速上手指南 `content/guide/quick-start.md`：从 `npx wikiloom` 生成站点骨架、本地预览、发布到 GitHub Pages 三步走，并列出生成物各目录的作用与上线前的检查命令。已登记到顶部导航与侧边栏「开始探索」首位。
- 新增回归测试 `tests/quick-start.test.mjs`：断言指南提到的 npm 命令在 `package.json` 里真实存在、Node 版本要求与 `engines` 一致、站内链接指向存在的页面，以及侧边栏同级条目不共用排序值。
- 打印版式：补上设计基线 §8 一直缺的一块。VitePress 1.6.4 的默认主题没有任何 `@media print` 规则，直接打印会把顶栏、侧边栏与搜索框一起印出来。现按基线补齐：隐藏壳层交互，页内目录展开为页首的静态列表，表格去掉粘性表头并保留实线边框，深色底块改浅底加细边框，页脚署名保留。
- 新增回归测试 `tests/print.test.mjs`：断言打印规则存在、壳层交互被隐藏而署名保留、目录脱离浮动定位、表头不吸顶、深色底块转浅底，且打印规则不引用外部资源。
- 分类矩阵 bento 视图：补上设计基线 §4.4 一直缺的一块。「全部分类」索引页此前还是平铺列表，现改为 bento 式栅格——主类（条目最多的分类，并列按 slug 序）占大格、其余均分，每格显示类名与条目数，悬停描边转高光色并仅用 `transform` 上移 2px；条目数用等宽数字，窄屏降级为单列。新增 `tests/category-matrix.test.mjs` 锁住主格判定规则、类名转义、矩阵形状与六禁。
- 首页图标合规：设计基线 §9.2 要求「无 emoji 当图标」，而首页三个 feature 此前用的是 📖 ✍️ 🌱。现改为图标目录（`content/public/assets/`）里的三个纯线条 SVG，描边用中性墨色 `#3A4453`，不写死品牌色，换 `accentColor` 后仍然搭。新增 `tests/home-icons.test.mjs`：断言内容目录里不再有 emoji 字符、首页三个 feature 都用对象形式的 icon、这些 SVG 不含 `<text>` 也不引外部资源。
- 页面工具入口：每个文档页底部新增「查看此页历史」与「新建同类页面」两个入口。地址拼接放在纯函数 `scripts/page-tools.mjs` 里单测，组件只负责渲染；没有仓库信息时整个区块不渲染。图标用内联 SVG。**不做内容预填**——GitHub 新建文件页的 `?value=` 参数没法在构建环境实测，不依赖未验证的参数。新增 `tests/page-tools.test.mjs`。

### 验收

- 实测对比：同一组 20 个查询，旧方案（VitePress 内置本地搜索）共命中 23 条、其中 10 个查询返回 0 条；新方案共命中 135 条、0 个查询返回 0 条。两次测量的内容不同——旧的一次在接管旧流水线之前（4 个页面），新的一次在接管之后（5 个页面），新方案的数据是在更多内容上取得的。
- 浏览器实测（Chromium，1280 与 390 两个宽度）：搜索按钮、弹层、键盘选择与跳转、`Esc` 关闭、44px 移动端输入框均正常，无控制台错误；截图见 `docs/screenshots/search-desktop.png` 与 `search-mobile.png`。
- 打印版式实测（Chromium `emulateMedia({ media: 'print' })`）：顶栏、侧边栏、搜索区与主题切换隐藏，目录展开为页首静态列表（10 条），表格去粘性表头并保留实线边框，代码块与提示块改浅底加细边框，页脚署名保留；截图见 `docs/screenshots/print-doc.png`。
- 分类矩阵实测（Chromium，1280 与 390 两个宽度）：主格 `grid-column: span 2`、`grid-row: span 2`，格子切角描边，条目数为等宽数字，悬停描边由 `rgb(226,226,227)` 转品牌色 `rgb(35,107,97)` 且仅上移 2px，窄屏降为单列；截图见 `docs/screenshots/category-matrix.png`。
- 首页图标与页面工具实测（Chromium）：三个 feature 图标均为 24×24 的 `<img>`（`alt=""`），页面文本里不含任何 emoji；文档页底部两个入口的地址分别为该页的提交历史地址与新建文件地址，未配 `GITHUB_REPOSITORY` 的本地构建下不渲染；截图见 `docs/screenshots/home-icons.png` 与 `page-tools.png`。
- `npm run check` 通过：内容检查、检索索引生成、markdownlint（0 issues）与站点构建全部通过，构建期站内死链为 0。
- `npm test` 通过：160 项测试，其中新增 28 项检索相关测试、8 项快速上手指南测试、6 项打印版式测试、8 项分类矩阵测试、3 项首页图标测试、8 项页面工具测试与 4 项包内容校验测试。

### 说明

- 检索索引是构建期产物，不进版本库；`npm run dev`、`npm run build`、`npm run check` 都会先生成。
- 检索实现与 VitePress 内置搜索解耦：换用别的检索方案只需改 `content/.vitepress/theme/components/SearchBox.vue`。
- 验收记录：`docs/验收记录.md` 增补 V0.1.7 段落，记录检索改造与打印版式的实测数据、截图引用与尚未验证的部分。

## V0.1.6 - 2026-12-06

修掉 npm 包页上的版本号漂移。

### 修复

- README 的「当前版本」此前手写，改 `package.json` 的版本号时容易漏改：0.1.5 的包页显示的仍是 V0.1.4。现由 `scripts/sync-version.mjs` 一并改写，并加回归测试断言 README 与 `package.json` 一致。

## V0.1.5 - 2026-12-06

把包同时发布到 npmjs 与 GitHub Packages，并让 GitHub 仓库首页一眼能看到 npm 链接。

### 新增

- 新增 `.github/workflows/publish-github-packages.yml`：走 GitHub Packages 的 npm registry（`npm.pkg.github.com`），包名带 scope（`@ganmayou2333/wikiloom`），发布后挂在仓库的 Packages 面板下。CI 工作副本里改写包名与 `repository`，仓库里的 `package.json` 不变。
- README 顶部的 npm / 许可 / 演示站徽章改为纯文本链接：徽章图片依赖第三方图床，在部分网络下加载不出来，链接文本不会失效。

### 修复

- `publish-npm.yml` 此前在重跑或补打标签时会以「cannot publish over the previously published version」失败：同一版本号在 npm 上只允许发布一次。现在先查版本是否已存在，已存在则跳过并打印说明。

## V0.1.4 - 2026-12-06

补上 MediaWiki 式的分类页：页面声明分类后，构建期自动生成分类页与「全部分类」索引页，条目与计数全部实测得出。

### 新增

- 分类声明有两种写法，由 `scripts/categories.mjs` 统一解析：正文内联标记 `[[分类:名称]]` / `[[Category:名称|显示名]]`（可带显示名），或 frontmatter 的 `categories`（字符串或字符串数组）。页面底部会列出所属分类，与 MediaWiki 的分类栏同形。
- 分类页：`content/category/[category].md` 动态路由在构建期扫描 `content/`，为每个分类生成一个页面，列出该分类下的条目与摘要；另生成「全部分类」索引页，列出全部分类与各自的条目数。条目、条目数与分类数都在构建期实测产出，不手写。
- 分类入口：顶部导航与侧边栏首项都加入「分类」，指向索引页。
- 分类标签样式：直角 + 1px 描边的小标签，悬停描边转高光色（200ms 过渡），焦点态可见；纯 CSS 实现，不引外链资源。

### 修复

- 分类扫描此前会先创建 VitePress 的共享 Markdown 实例且不带站点配置，导致站点自身的 Markdown 插件被顶掉：任务列表不再渲染成复选框，分类标记原样输出为文本。现改为扫描器用 `js-yaml` 单独解析 frontmatter，不再触碰共享实例。
- 动态路由模板与 `*.paths.mjs` 此前会被内容检查当成「附件请放入 content/public/」与「缺少一级标题」而阻止构建；内容检查现在识别这两种构建期文件。

### 依赖

- 新增构建期依赖 `js-yaml`：分类扫描解析 frontmatter 用。

### 验收

- `npm run check` 通过：内容检查、markdownlint（0 issues）与站点构建全部通过，构建期站内死链为 0。
- `npm test` 通过：91 项测试，其中新增 21 项分类相关测试与 3 项内容检查回归测试。
- 产物实测：生成 `category/index.html`、`category/入门指南.html`、`category/写作规范.html`；「入门指南」分类页列出 2 个条目，索引页列出 2 个分类，条目数与内容实测一致。
- 浏览器实测（Edge，1280 与 390 两个宽度）：分类标签、分类页与索引页渲染正常；真实点击分类标签落到分类页、点击「返回全部分类」与侧边栏「分类」落到索引页。

## V0.1.3 - 2026-12-06

补齐 0.1.2 之后的站点改进，并让 npm 包在 GitHub 仓库首页直接可见。

### 新增

- README 顶部加 npm 版本、许可与演示站徽章；仓库加 topics 与 homepage 指向演示站。npm 包与源码仓库从此在 GitHub 首页互相可见。
- 页脚徽章：`wiki.config.json` 的 `badges` 数组可配置多样式徽章（hosted / license / mark），图形全部内联 SVG 现场绘制，不引外部图片与 CDN 资源。

### 修复

- 页脚 powered-by 署名与导航标识此前绕过 `wiki.config.json` 直接硬编码框架名，改动 `footer` 不生效、版本号丢失；改为读配置，版本号随包同步。
- 主题样式此前 `@import` 外链 Google Fonts，违反本仓库自身基线（MASTER.md §3.2 禁止外链字体）；改用系统字体栈，实测产物中 `fonts.googleapis` / `fonts.gstatic` 出现次数为 0。
- 主题自有样式违反自身六禁基线：`.VPFeature` 等元素带圆角、阴影与 `backdrop-filter`；圆角归零、阴影置空，层级改用 clip-path 切角与 1px 描边表达，并新增防回归测试。

### 发布

- 走 npm 受信任发布（Trusted Publishing / OIDC）：仓库不保存长期 npm token，CI 用 OIDC 身份换取短期发布凭证，发布带 `--provenance`。工作流 `.github/workflows/publish-npm.yml`，打 GitHub Release 或手动 `workflow_dispatch` 均可触发。

## V0.1.2 - 2026-12-05

补齐包元数据，把源码公开到 GitHub，并改用受信任发布（OIDC）出包。

### 新增

- `package.json` 补 `repository` / `homepage` / `bugs`：此前缺失，npm 包页面没有源码链接，用户无法从包页找到仓库。
- 源码公开仓库：[ganmayou2333/wikiloom](https://github.com/ganmayou2333/wikiloom)（此前只有本地仓库与 npm 包，源码无公开出处）。
- README 标注当前版本与源码仓库地址。
- 新增 `.github/workflows/publish-npm.yml`：走 npm **受信任发布（Trusted Publishing / OIDC）**。仓库不再需要保存长期 npm token，CI 用 OIDC 身份换取短期发布凭证，发布时带 `--provenance` 可验证来源。触发方式：打 GitHub Release，或手动 `workflow_dispatch`（`dry-run` 输入只校验打包不发布）。

### 变更

- README 当前版本号从 V0.1.1 更正为 V0.1.2。

## V0.1.1 - 2026-12-05


修复 0.1.0 的分发缺陷：npm 包与 `npx wikiloom` 生成的站点此前会带上**只属于模板仓库自身**的《V0.1.0 验收记录》与 `docs/screenshots/` 示例截图。验收记录逐条写的是模板仓库在 `ganmayou2333/hsr-knowledge-base` 上的实跑过程（PR #70/#68/#72 等），截图是模板示例站点的外观——对每个新站点都不成立，且会误导使用者以为自己的站也有这份记录。

### 修复

- `docs/` 改为**白名单分发**：只有 `acceptance.md` 与 `troubleshooting.md`（对任何站点都成立的写作说明与排障文档）随站点分发；`验收记录.md` 与 `screenshots/` 留在模板仓库自身，不再进 npm 包、也不再进新站点。
- `package.json` 的 `files` 相应收窄为 `docs/acceptance.md` 与 `docs/troubleshooting.md`，npm 包体积随之下降。
- 新增回归测试：断言生成的站点带上述两份文档、且 `docs/` 下不含验收记录与截图、也不含指向别的仓库的叙述。

## V0.1.0 - 2026-12-05


项目定名 **织识（Wikiloom）**，并以 npm 包 `wikiloom` 分发：`npx wikiloom <站点名>` 可直接生成一个新站点骨架（内容、脚本、工作流、文档与配置齐备）。

首个可运行版本。

### 新增

- 基于 VitePress 的内置主题，提供侧边栏、页内目录、全文搜索、移动端适配与深浅色切换。
- 站点配置集中在 `wiki.config.json`：名称、简介、Logo、主题颜色、页脚、导航、附件限制与审核策略。
- 内容检查：每个页面须有且仅有一个一级标题；附件按扩展名与大小校验；图片引用必须存在；站内链接由构建期校验，失效即阻止合并。
- 自动合并：仅对可信贡献者、允许路径下的新增或修改生效，且必须通过全部必需检查。删除、重命名，以及配置、工作流、构建文件的改动始终需要人工审核。
- 发布链路：合并到默认分支后构建并发布到 GitHub Pages；可选用 Workers 静态资源作为备用源。
- 端到端验收脚本 `scripts/verify-e2e.mjs`：在真实仓库上判定「人工审核」与「可信贡献者自动合并」两条路径的实际行为是否与策略一致。
- 版本号对外可见：页脚署名附带版本号，页面 `generator` 元标签声明框架与版本。
- 中文使用文档：故障排查与验收清单见 `docs/`。
- 示例页面 `content/guide/demo.md`：逐项演示标题层级、列表、任务列表、表格、代码块、图片与附件、提示块等写法，并说明站点自带机制与写作约定；配套 6 项回归测试。

### 修复

- Cloudflare 镜像工作流此前硬编码 `main` 分支，默认分支改名后会静默停更；现改为跟随仓库默认分支。
- Cloudflare 镜像工作流的 `cloudflare/wrangler-action` 此前未固定版本，现固定到完整 commit SHA；其余工作流同样全部固定。
- 浏览器标签页主题色此前写死为默认色，未读取 `accentColor`；现由配置统一驱动，品牌色三档也随之推导。
- 附件路径规则此前在内容检查与自动合并策略之间不一致；现统一为 `content/public/` 及其任意子目录。
- 依赖审计中的 4 条 KaTeX 原型污染告警已通过 `overrides` 消除，审计结果为 0。

### 验收

V0.1.0 在真实公共仓库 `ganmayou2333/hsr-knowledge-base` 上完成了实跑验收：人工审核路径、可信贡献者自动合并路径、检查失败阻断合并、默认分支发布与 Pages 上线四段链路均通过，完整记录见 `docs/验收记录.md`。

自动合并路径通过在该仓库安装本模板的工作流后实测：PR #72 的检查通过后由自动合并工作流完成合并，并触发 Pages 发布。触发器事件中的 `pull_requests` 数组对同仓库 PR 确实有值——这是自动合并能否成立的关键前提，此前一直未能证实。来自 fork 的 PR 按设计不做自动合并，仍待实跑。

验收过程暴露并修复了验收脚本的四个缺陷：`gh --jq` 输出被误当 JSON 解析、工作流 `startup_failure` 未计为失败、GitHub CLI 的大写枚举按小写比较导致检查完成后仍被判定为进行中、验收文件不在站点内容目录时发布校验误报。

验收脚本新增 `--config` 参数，使自动合并配置不在 `wiki.config.json` 时也能定位到远端配置；新增 `--publish-workflow` 参数，合并后逐个核对指定的发布工作流确实在合并之后运行并成功，备用源被静默跳过这类问题不再能蒙混过关。

Markdown 能力补齐：VitePress 1.6.4 未内置任务列表插件，此前 `- [x]` 会原样渲染成文本。新增 `content/.vitepress/markdown.mjs` 作为 Markdown 插件的唯一入口（构建与单元测试共用），接入 `markdown-it-task-lists`，示例页补上表格与任务列表。

验收脚本另修复四处真实调用缺陷：目标文件已存在时创建接口需带 `sha`（原脚本在同一路径上只能跑一次）、GitHub 接口瞬时 TLS 超时不再打断整轮验收、取配置失败时只有 404 才判定为文件不存在、清理分支时 204 空响应不再被硬解 JSON。

### 已知限制

- VitePress 1.6.4 声明依赖 Vite 5，本模板为规避已知开发服务器风险通过 `overrides` 使用 Vite 7。该组合超出声明范围，升级依赖时必须重新构建验证。
- 自动合并采用带提交 SHA 条件的直接合并，而不是预先开启原生 auto-merge，以免后续提交绕过策略复核。
- 外部链接可达性检查只作警告，不阻止构建；只有站内链接失效才阻止合并。
- 第一版不提供独立在线编辑器、评论系统、可视化主题编辑器、多语言切换、文档版本切换与框架自动升级。
