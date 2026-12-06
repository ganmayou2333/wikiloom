// 站内检索的纯逻辑：归一化、中文分词、匹配打分与索引结构。
// 构建期生成索引与浏览器端检索共用这一份实现，避免两边标准不一致。
//
// 为什么不用 VitePress 内置的本地搜索：它的分词按标点切分，
// 一整段中文只变成一个长词条，而检索只做前缀匹配，
// 于是「第一篇」「启用」这类出现在正文中间的词一个都搜不到。
// 这里的做法是按二元组切中文，并在候选集上做整串包含判断。

// 归一化：全角转半角、大小写归一、空白折叠。
// 检索的双方都过这一道，否则「Wiki」与「wiki」、「ＰＲ」与「PR」会被当成两个词。
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

// CJK 连续段（含假名）。中文没有词边界，
// 二元组能在不引入词典的前提下把「投稿指南」切成 投稿 / 稿指 / 指南。
const CJK_RUN = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+/g
// 拉丁词与数字：整体保留，检索时按词匹配
const WORD = /[a-z0-9]+(?:[-_'\u2019][a-z0-9]+)*/g

// 分词：中文按二元组、拉丁按整词
export function tokenize(text) {
  const source = normalize(text)
  const terms = []
  for (const match of source.matchAll(WORD)) terms.push(match[0])
  for (const match of source.matchAll(CJK_RUN)) {
    const run = match[0]
    if (run.length === 1) {
      terms.push(run)
      continue
    }
    for (let i = 0; i + 1 < run.length; i++) terms.push(run.slice(i, i + 2))
  }
  return terms
}

// 去重后的词条集合
export function termSet(text) {
  return new Set(tokenize(text))
}

// 轻量索引的匹配打分：只有标题与摘要可用。
// 标题命中权重最高，摘要次之；词条命中作为补充。
export function scoreLight(query, page) {
  const q = normalize(query)
  if (!q) return 0
  const title = normalize(page.title)
  const summary = normalize(page.summary)
  let score = 0
  if (title === q) score += 200
  else if (title.includes(q)) score += 120
  if (summary.includes(q)) score += 40
  const titleTerms = termSet(title)
  const summaryTerms = termSet(summary)
  for (const term of new Set(tokenize(q))) {
    if (titleTerms.has(term)) score += 8
    else if (summaryTerms.has(term)) score += 3
  }
  return score
}

// 轻量索引检索：标题与摘要的即时反馈，不等网络
export function searchLight(pages, query, limit = 20) {
  const q = normalize(query)
  if (!q) return []
  const hits = []
  for (const page of pages) {
    const score = scoreLight(q, page)
    if (score > 0) hits.push({ page, score })
  }
  hits.sort((a, b) => b.score - a.score || String(a.page.title).localeCompare(String(b.page.title), 'zh-CN'))
  return hits.slice(0, limit)
}

// 全文语料：条目列表 + 倒排表。
// 倒排表在分片加载后于浏览器内现搭，产物里只存正文，体积可控。
export function buildCorpus(entries) {
  const postings = new Map()
  const list = (entries || []).map((entry, index) => {
    // 产物用短键（t/u/h/x）压体积，这里还原成内部字段名
    const item = {
      title: entry.title ?? entry.t ?? '',
      url: entry.url ?? entry.u ?? '',
      heading: entry.heading ?? entry.h ?? '',
      text: entry.text ?? entry.x ?? '',
      index,
    }
    // 标题与小节标题一并入索引：按小节名搜到的页面也要能命中
    const haystack = [item.title, item.heading, item.text].filter(Boolean).join(' ')
    for (const term of termSet(haystack)) {
      let docs = postings.get(term)
      if (!docs) {
        docs = []
        postings.set(term, docs)
      }
      docs.push(index)
    }
    return item
  })
  return { entries: list, postings }
}

// 全文检索：倒排表先圈出候选，再对候选做整串包含判断，最后按相关度排序。
export function searchCorpus(corpus, query, limit = 20) {
  const q = normalize(query)
  if (!q || !corpus || !corpus.entries.length) return []
  const terms = [...new Set(tokenize(q))]
  const hits = new Map()
  for (const term of terms) {
    const docs = corpus.postings.get(term)
    if (!docs) continue
    for (const index of docs) hits.set(index, (hits.get(index) || 0) + 1)
  }
  const results = []
  for (const [index, count] of hits) {
    const entry = corpus.entries[index]
    const title = normalize(entry.title)
    const heading = normalize(entry.heading)
    const text = normalize(entry.text)
    let score = count * 2
    if (title === q) score += 200
    else if (title.includes(q)) score += 120
    if (heading.includes(q)) score += 80
    if (text.includes(q)) score += 30
    results.push({ entry, score })
  }
  results.sort((a, b) => b.score - a.score || String(a.entry.title).localeCompare(String(b.entry.title), 'zh-CN'))
  return results.slice(0, limit)
}

// 展示用归一化：只做大小写与空白折叠，不做 NFKC。
// NFKC 会把中文全角标点换成半角（「，」变「,」），正文片段用它是会改掉原文标点的。
export function displayText(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}


// 标题锚点：与 VitePress 生成标题 id 的规则保持一致，
// 检索结果才能直接跳到命中的那一小节。
const SPECIAL = /[\s~`!@#$%^&*()\-_+=[\]{}|\;:"'“”‘’<>,.?/]+/g
const COMBINING = /[\u0300-\u036f]/g
export function headingAnchor(heading) {
  return String(heading || '')
    .normalize('NFKD')
    .replace(COMBINING, '')
    .replace(SPECIAL, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase()
}

// 摘要片段：围绕首个命中位置截取，正文里出现过查询词时才给上下文
export function excerpt(text, query, radius = 28) {
  const source = displayText(text)
  const q = displayText(query)
  if (!source) return ''
  let at = q ? source.indexOf(q) : -1
  if (at === -1) {
    for (const term of new Set(tokenize(query))) {
      const found = source.indexOf(term)
      if (found !== -1) {
        at = found
        break
      }
    }
  }
  if (at === -1) return source.slice(0, radius * 2)
  const start = Math.max(0, at - radius)
  const end = Math.min(source.length, at + Math.max(q.length, 1) + radius)
  return (start > 0 ? '…' : '') + source.slice(start, end) + (end < source.length ? '…' : '')
}
