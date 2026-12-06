import { defineConfig } from 'vitepress'
import fs from 'node:fs'
import path from 'node:path'
import settings from '../../wiki.config.json' with { type: 'json' }
import { siteHead } from './site.mjs'
import { applyMarkdownPlugins } from './markdown.mjs'
import { firstHeading } from '../../scripts/markdown-utils.mjs'
import { CATEGORY_INDEX_HREF } from '../../scripts/categories.mjs'

const root = path.resolve('content')
// 动态路由目录（内含 *.paths.mjs）不进侧边栏：里面的页面由构建期生成
function isRouteDir(dir) { return fs.readdirSync(dir, {withFileTypes:true}).some(e => e.isFile() && /\.paths\.(mjs|js|ts|mts)$/.test(e.name)) }
function title(file) { return firstHeading(fs.readFileSync(file, 'utf8'), path.basename(file, '.md')) }
function items(dir, rel = '') {
  return fs.readdirSync(dir, {withFileTypes:true})
    .filter(e => !e.name.startsWith('.') && !(rel === '' && e.name === 'public'))
    .filter(e => !e.name.startsWith('['))
    .filter(e => !(e.isDirectory() && isRouteDir(path.join(dir, e.name))))
    .filter(e => e.isDirectory() || e.name.endsWith('.md'))
    .map(e => {
      const key = path.posix.join(rel, e.name.replace(/\.md$/, ''))
      const config = settings.navigation[key] || {}
      if (e.isDirectory()) return {text: config.title || e.name, collapsed: false, items: items(path.join(dir,e.name),key), order: config.order ?? 1000}
      const text = config.title || title(path.join(dir,e.name))
      return {text, link: '/' + key.replace(/(^|\/)index$/, '$1'), order: config.order ?? 1000}
    }).sort((a,b) => a.order - b.order || a.text.localeCompare(b.text, 'zh-CN'))
}
const repo = process.env.GITHUB_REPOSITORY || ''
const base = process.env.WIKI_BASE || '/'
export default defineConfig({
  title: settings.title, description: settings.description, lang: settings.lang || 'zh-CN', base, ignoreDeadLinks: false,
  head: siteHead,
  markdown: { config: applyMarkdownPlugins },
  themeConfig: {
    logo: settings.logo || undefined,
    nav: settings.nav,
    sidebar: [{text:'分类', link:CATEGORY_INDEX_HREF}, ...items(root)], outline: {level:[2,3], label:'本页目录'},
    search: {provider:'local', options:{locales:{root:{translations:{button:{buttonText:'搜索知识库',buttonAriaLabel:'搜索'},modal:{noResultsText:'没有找到相关内容',resetButtonTitle:'清除',footer:{selectText:'选择',navigateText:'切换',closeText:'关闭'}}}}}}},
    editLink: repo ? {pattern:`https://github.com/${repo}/edit/${process.env.WIKI_BRANCH || 'main'}/content/:path`,text:'在 GitHub 上编辑此页'} : undefined,
    lastUpdated: {text:'最近更新'},
    docFooter:{prev:'上一篇',next:'下一篇'}, returnToTopLabel:'返回顶部', sidebarMenuLabel:'目录', darkModeSwitchLabel:'深色模式'
  }
})
