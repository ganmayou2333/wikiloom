import DefaultTheme from 'vitepress/theme'
import {h} from 'vue'
import {useData} from 'vitepress'
import {accentColor, badges, credit, copyright, poweredByUrl, siteTitle} from '../site.mjs'
import {MARKS} from '../marks.mjs'
import {buildPageTools} from '../../../scripts/page-tools.mjs'
import SearchBox from './components/SearchBox.vue'
import './style.css'

// 站点标识：内联 SVG，不引入图片文件与外链资源。
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M3 3h13l5 5v13H3z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>
  <path d="M16 3v5h5" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>
  <path d="M6.5 9.5h11M6.5 13h11M6.5 16.5h11" stroke="currentColor" stroke-width="1.1" opacity=".45"/>
  <path d="M10 7v12" stroke="currentColor" stroke-width="1.1" opacity=".45"/>
  <rect x="8.2" y="11.2" width="3.6" height="3.6" fill="currentColor"/>
</svg>`

function logo() {
  return h('span', {class: 'site-logo', 'aria-hidden': 'true', innerHTML: LOGO_SVG})
}

// 页脚徽章：每项可独立配置形态与文案。
//   hosted  —— 站点标识 + 「由 X 承载」式说明
//   license —— 许可徽章（名称 + 链接）
//   mark    —— 纯图形徽章
function badge(item) {
  const mark = item.mark && MARKS[item.mark] ? MARKS[item.mark] : MARKS.loom
  const inner = [
    h('span', {class: 'wiki-badge-mark', 'aria-hidden': 'true', innerHTML: mark}),
    h('span', {class: 'wiki-badge-text'}, [
      item.label ? h('span', {class: 'wiki-badge-label'}, item.label) : null,
      item.name ? h('span', {class: 'wiki-badge-name'}, item.name) : null,
    ]),
  ]
  return item.href
    ? h('a', {class: 'wiki-badge', href: item.href}, inner)
    : h('span', {class: 'wiki-badge'}, inner)
}

// 页面工具入口：查看该页的提交历史、按目录新建同类页面。
// 没有仓库信息（本地开发、未配 GITHUB_REPOSITORY）时整个区块不渲染，不留空壳。
// 图标用内联 SVG，不引外部资源、不用 emoji。
const HISTORY_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M3.5 9a8.5 8.5 0 1 0 2.6-6.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>
  <path d="M3.5 4.5V9H8" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>
  <path d="M12 7.5V12l3 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>
</svg>`

const CREATE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M4 5h16v14H4z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>
  <path d="M12 9v6M9 12h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/>
</svg>`

function pageTool(href, icon, text) {
  return h('a', {class: 'wiki-page-tool', href, target: '_blank', rel: 'noopener'}, [
    h('span', {class: 'wiki-page-tool-icon', 'aria-hidden': 'true', innerHTML: icon}),
    h('span', null, text),
  ])
}

const PageTools = () => {
  const {theme, page} = useData()
  const config = theme.value.pageTools
  const tools = config ? buildPageTools({repo: config.repo, branch: config.branch, relativePath: page.value.relativePath}) : null
  if (!tools) return null
  return h('nav', {class: 'wiki-page-tools', 'aria-label': '页面工具'}, [
    pageTool(tools.history, HISTORY_ICON, '查看此页历史'),
    pageTool(tools.create, CREATE_ICON, '新建同类页面'),
  ])
}

export default {
  ...DefaultTheme,
  // 页脚：左侧站点自己的版权信息，右侧一行小字的 powered-by 署名
  // （与 MediaWiki 页脚「Powered by MediaWiki」同一形态）。
  Layout: () => h(DefaultTheme.Layout, null, {
    'nav-bar-content-before': () => siteTitle ? h('span', {class: 'site-mark'}, [logo(), siteTitle]) : null,
    // 自建搜索：VitePress 内置的本地搜索对中文分词失效，改为自建的两级索引检索
    'nav-bar-content-after': () => h(SearchBox),
    // 页面工具：查看历史与新建同类页面，与「编辑此页」同一带
    'doc-footer-before': () => h(PageTools),
    'layout-bottom': () => h('footer', {class: 'wiki-credit'}, [
      badges.length
        ? h('div', {class: 'wiki-badges'}, badges.map((b) => badge(b)))
        : null,
      copyright ? h('div', {class: 'wiki-credit-info'}, [
        h('p', {class: 'wiki-credit-copyright'}, copyright),
      ]) : null,
      credit ? h('p', {class: 'wiki-credit-powered'}, [
        logo(),
        poweredByUrl
          ? h('a', {class: 'wiki-credit-link', href: poweredByUrl}, credit)
          : h('span', null, credit),
      ]) : null,
    ]),
  }),
  enhanceApp() { if (typeof document !== 'undefined') document.documentElement.style.setProperty('--wiki-accent', accentColor) }
}
