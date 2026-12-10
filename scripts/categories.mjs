// 分类声明与聚合：分类页生成、内容检查与单元测试共用的唯一解析入口。
//
// 分类有两种声明方式，解析后统一成 {name, label} 结构：
//   1. 正文内联标记：[[分类:名称]] 或 [[Category:名称|显示名]]
//   2. frontmatter 的 categories / category（字符串或字符串数组）
//
// 分类页地址由名称生成 slug：空白与不安全字符折叠成短横线，CJK 原样保留；
// 页面地址形如 /category/<slug>，与构建期生成的动态路由产物一一对应。

// 内联标记：分类名不含 ] 与 |，显示名不含 ]
const MARKER = /\[\[(?:分类|[Cc]ategory):([^\]|]+)(?:\|([^\]]+))?\]\]/g
// 行首版本：markdown-it 内联规则在当前位置匹配时用
export const CATEGORY_MARKER_AT_START = /^\[\[(?:分类|[Cc]ategory):([^\]|]+)(?:\|([^\]]+))?\]\]/

// 「全部分类」索引页固定占用这个 slug，分类恰好同名时另行编号
export const CATEGORY_INDEX_SLUG = 'index'

// 「全部分类」索引页地址
export const CATEGORY_INDEX_HREF = '/category/' + CATEGORY_INDEX_SLUG

// 去掉代码块与行内代码：演示写法的片段不该被算成分类声明
export function stripCode(source) {
  return String(source)
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`[^`\n]*`/g, '')
}

// 解析正文里的内联分类标记，按出现顺序去重（同名只保留第一次）
export function parseCategoryMarkers(source) {
  const found = []
  const seen = new Set()
  const text = stripCode(source)
  MARKER.lastIndex = 0
  let match
  while ((match = MARKER.exec(text)) !== null) {
    const name = match[1].trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    found.push({name, label: match[2] ? match[2].trim() : name})
  }
  return found
}

// 分类名 → slug：保留字母、数字与 CJK，其余折叠成短横线
export function categorySlug(name) {
  return String(name).trim()
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
}

// 分类页地址
export function categoryHref(name) {
  return '/category/' + categorySlug(name)
}

// frontmatter 的分类声明：categories 或 category，字符串或字符串数组
export function frontmatterCategories(frontmatter) {
  if (!frontmatter || typeof frontmatter !== 'object') return []
  const raw = frontmatter.categories !== undefined ? frontmatter.categories : frontmatter.category
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : []
  const out = []
  const seen = new Set()
  for (const item of list) {
    if (typeof item !== 'string') continue
    const name = item.trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    out.push({name, label: name})
  }
  return out
}

// 切出 frontmatter 区块：分隔符规则与 gray-matter 保持一致，
// 快速读取路径与站点渲染时解析到的 YAML 才是同一份数据。
export function splitFrontmatter(source) {
  const text = String(source)
  if (!text.startsWith('---')) return {block: null, body: text}
  if (text.charAt(3) === '-') return {block: null, body: text}
  let rest = text.slice(3)
  const newline = rest.search(/\r?\n/)
  const first = newline === -1 ? rest : rest.slice(0, newline)
  if (first.trim()) rest = rest.slice(first.length)
  const close = rest.indexOf('\n---')
  const block = close === -1 ? rest : rest.slice(0, close)
  let body = close === -1 ? '' : rest.slice(close + 4)
  if (body.charAt(0) === '\r') body = body.slice(1)
  if (body.charAt(0) === '\n') body = body.slice(1)
  return {block, body}
}

// 页面摘要：取标题之后的第一个自然段，去掉行内标记后截断
export function pageSummary(source, limit = 60) {
  const {body} = splitFrontmatter(source)
  let text = ''
  for (const line of body.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) {
      if (text) break
      continue
    }
    if (/^#{1,6}\s/.test(trimmed)) continue
    if (/^([-*+]|\d+\.)\s/.test(trimmed)) continue
    if (/^>/.test(trimmed)) continue
    if (/^(```|~~~)/.test(trimmed)) continue
    if (/^\|/.test(trimmed)) continue
    if (/^!\[/.test(trimmed)) continue
    text = trimmed
    break
  }
  if (!text) return ''
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
  return plain.length > limit ? plain.slice(0, limit - 1) + '…' : plain
}

// 汇总分类：pages 为 [{title, url, summary, categories:[{name,label}]}]
export function collectCategories(pages) {
  const groups = new Map()
  for (const page of pages) {
    for (const item of page.categories || []) {
      let group = groups.get(item.name)
      if (!group) {
        group = {name: item.name, label: item.label, pages: []}
        groups.set(item.name, group)
      } else if (group.label === group.name && item.label && item.label !== item.name) {
        group.label = item.label
      }
      group.pages.push(page)
    }
  }
  const list = [...groups.values()]
  list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  const used = new Set([CATEGORY_INDEX_SLUG])
  const result = []
  for (const group of list) {
    const base = categorySlug(group.name)
    if (!base) continue
    let slug = base
    let n = 2
    while (used.has(slug)) {
      slug = base + '-' + n
      n += 1
    }
    used.add(slug)
    group.slug = slug
    group.href = '/category/' + slug
    group.pages.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))
    result.push(group)
  }
  return result
}

// 分类页正文
export function renderCategoryPage(category) {
  const lines = ['# 分类：' + category.label, '']
  lines.push('共 ' + category.pages.length + ' 个页面收录在此分类下。')
  lines.push('')
  for (const page of category.pages) {
    lines.push('- [' + page.title + '](' + page.url + ')' + (page.summary ? ' —— ' + page.summary : ''))
  }
  lines.push('')
  lines.push('[返回全部分类](' + CATEGORY_INDEX_HREF + ')')
  lines.push('')
  return lines.join('\n')
}

// 全部分类索引页正文：bento 式分类矩阵（MASTER.md §4.4）。
// 主类 = 条目最多的分类，占大格；并列时按 slug 序取第一个。规则固定，数字全部实测。
// 原始 HTML 块内不再解析 Markdown，所以链接要写完整，且块内不能有空行。
export function renderCategoryIndex(categories) {
  const lines = ['# 全部分类', '']
  if (!categories.length) {
    lines.push('还没有任何分类。在页面里写下 `[[分类:名称]]` 就能让页面归入分类。')
    lines.push('')
    return lines.join('\n')
  }
  lines.push('共 ' + categories.length + ' 个分类。')
  lines.push('')
  const ranked = [...categories].sort(
    (a, b) => b.pages.length - a.pages.length || String(a.slug).localeCompare(String(b.slug), 'zh-CN')
  )
  const majorSlug = ranked.length ? ranked[0].slug : ''
  lines.push('<div class="wiki-catmatrix">')
  for (const category of categories) {
    const major = category.slug === majorSlug
    lines.push(
      '<a class="wiki-catmatrix-cell' + (major ? ' is-major' : '') + '" href="' + category.href + '">' +
        '<span class="wiki-catmatrix-name">' + escapeHtml(category.label) + '</span>' +
        '<span class="wiki-catmatrix-count">' + category.pages.length + '</span>' +
        '<span class="wiki-catmatrix-unit">个页面</span>' +
      '</a>'
    )
  }
  lines.push('</div>')
  lines.push('')
  return lines.join('\n')
}

// 分类名来自内容，落到 HTML 前先转义
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
