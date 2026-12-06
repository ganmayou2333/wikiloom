import fs from 'node:fs'
import path from 'node:path'
import MiniSearch from 'minisearch'
import { buildCorpus, searchCorpus } from './scripts/search-index.mjs'

const dir = 'content/public/search'
const entries = []
const seen = new Set()
for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.json') && n !== 'light.json' && n !== 'report.json')) {
  for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) {
    const key = e.u + '#' + e.h
    if (seen.has(key)) continue
    seen.add(key)
    entries.push(e)
  }
}
// 旧方案：minisearch 默认分词 + VitePress 的检索参数（fuzzy 0.2 / prefix / boost）
const legacy = new MiniSearch({ fields: ['title', 'titles', 'text'], storeFields: ['title', 'titles'] })
entries.forEach((e, i) => legacy.add({ id: i, title: e.t, titles: e.h ? [e.h] : [], text: e.x }))
const legacySearch = q => legacy.search(q, { fuzzy: 0.2, prefix: true, boost: { title: 4, text: 2, titles: 1 } })
const corpus = buildCorpus(entries)

const queries = ['第一篇','启用','投稿指南','分类','任务列表','自动合并','图片与附件','写作建议','示例页面','目录','链接','表格','代码','附件','检查','合并','页面','内容','标记','首页']
let oldTotal = 0, newTotal = 0, zeroOld = 0, zeroNew = 0, recovered = []
const rows = []
for (const q of queries) {
  const a = legacySearch(q)
  const b = searchCorpus(corpus, q, 20)
  oldTotal += a.length; newTotal += b.length
  if (!a.length) zeroOld++
  if (!b.length) zeroNew++
  if (!a.length && b.length) recovered.push(q)
  rows.push('| ' + q + ' | ' + a.length + ' | ' + b.length + ' |')
}
console.log('=== 同内容同查询的新旧对比 ===')
console.log('| 查询 | 旧（内置本地搜索） | 新（自建两级索引） |')
console.log('| --- | --- | --- |')
console.log(rows.join('\n'))
console.log('')
console.log('命中总数：旧 ' + oldTotal + ' 条 → 新 ' + newTotal + ' 条')
console.log('返回 0 条的查询：旧 ' + zeroOld + ' 个 → 新 ' + zeroNew + ' 个')
console.log('旧搜不到、新搜得到的查询（' + recovered.length + '）：' + recovered.join('、'))
console.log('分节条目数：' + entries.length)