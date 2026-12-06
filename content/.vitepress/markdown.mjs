// Markdown 插件配置的唯一入口：站点构建与单元测试共用，避免测试与实际渲染脱节。
// VitePress 1.6.4 默认不启用任务列表插件，不接上时 `- [x]` 会原样输出为文本。
// 分类声明也在这里接入：内联标记 `[[分类:名称]]` 与 frontmatter 的 categories
// 共用 scripts/categories.mjs 的解析，页面与分类页看到的分类始终是同一份。
import taskLists from 'markdown-it-task-lists'
import {CATEGORY_MARKER_AT_START, categoryHref, frontmatterCategories} from '../../scripts/categories.mjs'

export function applyMarkdownPlugins(md) {
  md.use(taskLists, { enabled: true, label: true, labelAfter: true })

  // 内联分类标记：[[分类:名称]] 与 [[Category:名称|显示名]]
  md.inline.ruler.before('link', 'wiki_category', (state, silent) => {
    const match = CATEGORY_MARKER_AT_START.exec(state.src.slice(state.pos))
    if (!match) return false
    if (!silent) {
      const name = match[1].trim()
      const label = match[2] ? match[2].trim() : name
      const open = state.push('link_open', 'a', 1)
      open.attrSet('href', categoryHref(name))
      open.attrSet('class', 'wiki-category')
      const text = state.push('text', '', 0)
      text.content = label
      state.push('link_close', 'a', -1)
    }
    state.pos += match[0].length
    return true
  })

  // frontmatter 里声明的分类在页面底部列出，与 MediaWiki 的分类栏同形
  md.core.ruler.push('wiki_category_footer', (state) => {
    const items = frontmatterCategories(state.env && state.env.frontmatter)
    if (!items.length) return
    const children = []
    const title = new state.Token('text', '', 0)
    title.content = '分类：'
    children.push(title)
    for (const item of items) {
      const open = new state.Token('link_open', 'a', 1)
      open.attrSet('href', categoryHref(item.name))
      open.attrSet('class', 'wiki-category')
      const text = new state.Token('text', '', 0)
      text.content = item.label
      children.push(open, text, new state.Token('link_close', 'a', -1))
    }
    const paragraphOpen = new state.Token('paragraph_open', 'p', 1)
    paragraphOpen.attrSet('class', 'wiki-category-footer')
    const inline = new state.Token('inline', '', 0)
    inline.content = '分类：' + items.map((item) => item.label).join(' ')
    inline.children = children
    const paragraphClose = new state.Token('paragraph_close', 'p', -1)
    state.tokens.push(paragraphOpen, inline, paragraphClose)
  })
}
