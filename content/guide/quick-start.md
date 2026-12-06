# 快速上手

三步把一个 Markdown 仓库变成带搜索、分类与发布链路的在线 Wiki：从 npm 生成站点骨架，本地预览确认，再推到 GitHub 让 Actions 发布。

## 第一步：生成站点骨架

需要 Node.js 24 或更高版本（站点在 `package.json` 的 `engines` 里声明了这一要求）。

```sh
npx wikiloom my-wiki
cd my-wiki
npm install
```

命令会生成一个名为 `my-wiki` 的目录，里面是一套完整可跑的站点：

| 目录或文件 | 作用 |
| --- | --- |
| `content/` | 站点内容，Markdown 页面与附件 |
| `wiki.config.json` | 站点名称、简介、主题色、导航与审核策略 |
| `scripts/` | 内容检查、版本同步与端到端验收脚本 |
| `tests/` | 策略判定与站点行为的回归测试 |
| `.github/workflows/` | 检查、发布与自动合并工作流 |
| `design-system/` | 设计系统基线（MASTER.md） |

站点名同时用作 npm 包名，要求是小写字母、数字与短横线。想换个目录可以再写一个路径：`npx wikiloom my-wiki ./sites/wiki`。

## 第二步：本地预览

```sh
npm run dev
```

开发服务器默认起在 `localhost:5173`，改动 Markdown 即时更新。

改动提交前，先跑一遍和 CI 完全相同的检查：

```sh
npm run check
npm test
```

`npm run check` 依次做四件事：同步版本号、检查内容标题与附件、检查 Markdown 格式、构建静态产物。站内链接失效会在这里让构建失败——这是上线前最该看的一条。

`npm test` 跑回归测试，覆盖审核策略判定、内容检查规则与站点自身的行为。

想预览构建产物而不是开发服务器，用 `npm run build` 后再 `npm run preview`；产物在 `content/.vitepress/dist/`，是纯静态文件，双击 HTML 也能打开。

## 第三步：发布

1. 在 GitHub 新建一个空仓库（不要勾选自动添加 README）。
2. 把本地内容推上去：

   ```sh
   git init
   git add .
   git commit -m "初始化站点"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```

3. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
4. 打开 **Actions**，看 **Deploy Wiki** 工作流跑完；网址在 Pages 设置页里。

默认分支一有推送，Deploy Wiki 就会重新构建并发布。部署在子路径时（`https://<用户名>.github.io/<仓库名>/`），工作流会自动把站点前缀传给构建，站内链接不用手工改。

想同时发到 Cloudflare Workers 静态资源：仓库 README 里有「Cloudflare 备用源」一节，写清了需要的密钥与开关。

## 接下来

- 改站点名称、主题色、导航与审核策略：读 `wiki.config.json` 里的字段。
- 写第一篇页面：见[创建第一篇页面](./first-page)。
- 了解投稿与审核流程：见[参与贡献](./contributing)。
- 看站点支持的全部排版写法：见[示例页面](./demo)。
- 给页面归类：正文里写分类标记（写法见[示例页面](./demo)的「分类」一节），构建期自动生成分类页，见[全部分类](/category/index)。
