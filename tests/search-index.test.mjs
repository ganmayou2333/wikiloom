import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  buildCorpus,
  excerpt,
  headingAnchor,
  normalize,
  searchCorpus,
  searchLight,
  termSet,
  tokenize,
} from '../scripts/search-index.mjs'
import { BUDGETS, checkBudgets, collectSearchData, extractSections, writeSearchIndex } from '../scripts/build-search-index.mjs'

test('中文按二元组切分，单字中文单独成词', () => {
  assert.deepEqual(tokenize('投稿指南'), ['投稿', '稿指', '指南'])
  assert.deepEqual(tokenize('图'), ['图'])
})

test('拉丁词整体保留，大小写与全角归一', () => {
  assert.deepEqual(tokenize('Pull Request 流程'), ['pull', 'request', '流程'])
  assert.deepEqual(tokenize('ＰＲ'), ['pr'])
  assert.equal(normalize('  Ａ  B  '), 'a b')
})

test('中文词条集合去重', () => {
  // 「分类分类」切成 分类 / 类分 / 分类，去重后两个词条
  const terms = termSet('分类分类')
  assert.deepEqual([...terms], ['分类', '类分'])
})

test('标题命中的分数高于摘要命中', () => {
  const inTitle = { title: '写作建议', summary: '无关内容' }
  const inSummary = { title: '别的页面', summary: '这里提到写作建议' }
  assert.ok(searchLight([inTitle], '写作建议').length === 1)
  const a = searchLight([inTitle], '写作建议')[0].score
  const b = searchLight([inSummary], '写作建议')[0].score
  assert.ok(a > b, '标题命中应高于摘要命中：' + a + ' vs ' + b)
})

test('正文中间出现的词也要能搜到', () => {
  // 这是旧方案失效的典型场景：词不在段落开头，也不在标题里
  const pages = [{ title: '创建第一篇页面', summary: '欢迎使用这个 Wiki 模板' }]
  assert.equal(searchLight(pages, '第一篇').length, 1)
})

test('查不到的词不返回结果', () => {
  assert.equal(searchLight([{ title: '示例', summary: '文本' }], '白名单').length, 0)
  assert.equal(searchLight([{ title: '示例', summary: '文本' }], '').length, 0)
})

test('轻量索引结果按相关度排序并受 limit 限制', () => {
  const pages = [
    { title: '白名单配置', summary: 'x' },
    { title: '其他', summary: '白名单在这里' },
  ]
  const hits = searchLight(pages, '白名单', 1)
  assert.equal(hits.length, 1)
  assert.equal(hits[0].page.title, '白名单配置')
})

test('全文语料把产物的短键还原成内部字段名', () => {
  const corpus = buildCorpus([{ t: '页面', u: '/p', h: '小节', x: '正文内容' }])
  assert.equal(corpus.entries[0].title, '页面')
  assert.equal(corpus.entries[0].url, '/p')
  assert.equal(corpus.entries[0].heading, '小节')
  assert.equal(corpus.entries[0].text, '正文内容')
})

test('标题、小节标题都进倒排表', () => {
  const corpus = buildCorpus([{ t: '页面', u: '/p', h: '分类', x: '与标题无关的正文' }])
  assert.ok(corpus.postings.has('分类'))
  assert.ok(corpus.postings.has('页面'))
})

test('全文检索命中正文中间的词', () => {
  const corpus = buildCorpus([{ t: '创建第一篇页面', u: '/p', h: '添加内容', x: '在这里写下内容，以一个一级标题开始' }])
  const hits = searchCorpus(corpus, '第一篇')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].entry.url, '/p')
})

test('标题命中的排序在正文命中之前', () => {
  const corpus = buildCorpus([
    { t: '别的页面', u: '/a', h: '小节', x: '这里出现自动合并几个字' },
    { t: '自动合并', u: '/b', h: '小节', x: '无关正文' },
  ])
  const hits = searchCorpus(corpus, '自动合并')
  assert.equal(hits[0].entry.url, '/b')
})

test('摘要片段保留中文标点并围绕命中位置截取', () => {
  const text = '这是一段关于创建第一篇页面的说明文字，用来验证片段截取是否保留标点，后面还有一段与命中无关的内容继续写长一点。'
  const snippet = excerpt(text, '第一篇')
  assert.ok(snippet.includes('第一篇'))
  assert.ok(snippet.includes('，'), '中文标点应保留')
  assert.ok(snippet.length < text.length, '片段应短于原文')
  assert.ok(snippet.startsWith('…') || snippet.startsWith('这'))
})

test('标题锚点与 VitePress 的生成规则一致', () => {
  assert.equal(headingAnchor('提交步骤'), '提交步骤')
  assert.equal(headingAnchor('Supports 中文 & English'), 'supports-中文-english')
  assert.equal(headingAnchor('3 个要点'), '_3-个要点')
})

test('页面正文按二三级标题切段，一级标题只作页面标题', () => {
  const sections = extractSections('# 页面标题\n\n开头段落\n\n## 小节一\n\n小节一的正文\n\n### 小节二\n\n小节二的正文\n')
  assert.equal(sections.length, 3)
  assert.equal(sections[0].heading, '')
  assert.ok(sections[0].text.includes('开头段落'))
  assert.equal(sections[1].heading, '小节一')
  assert.equal(sections[2].heading, '小节二')
  assert.ok(!sections.some((s) => s.heading === '页面标题'))
})

test('生成的索引包含轻量索引、分片与体积报告', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wikiloom-search-'))
  const contentDir = path.join(dir, 'content')
  fs.mkdirSync(path.join(contentDir, 'guide'), { recursive: true })
  fs.writeFileSync(path.join(contentDir, 'index.md'), '# 首页\n\n欢迎来到知识空间。\n')
  fs.writeFileSync(path.join(contentDir, 'guide', 'a.md'), '# 页面 A\n\n[[分类:入门指南]]\n\n## 小节\n\n正文里有第一篇页面这句话。\n')
  const data = collectSearchData(contentDir)
  assert.equal(data.pages.length, 2)
  assert.equal(data.shards.length, 2)
  const outputDir = path.join(dir, 'out')
  const report = writeSearchIndex(data, outputDir)
  assert.equal(report.pages, 2)
  assert.ok(fs.existsSync(path.join(outputDir, 'light.json')))
  assert.ok(fs.existsSync(path.join(outputDir, 'report.json')))
  const light = JSON.parse(fs.readFileSync(path.join(outputDir, 'light.json'), 'utf8'))
  assert.equal(light.pages.length, 2)
  assert.equal(light.shards.length, 2)
  // 上一轮的旧分片必须被清掉，避免分类改名后留下没人引用的文件
  fs.writeFileSync(path.join(outputDir, '旧分类.json'), '[]')
  writeSearchIndex(data, outputDir)
  assert.ok(!fs.existsSync(path.join(outputDir, '旧分类.json')))
  fs.rmSync(dir, { recursive: true, force: true })
})

test('索引体积超预算即报错', () => {
  const errors = checkBudgets({ lightBytes: BUDGETS.light + 1, totalBytes: 0, shards: [] })
  assert.equal(errors.length, 1)
  assert.ok(errors[0].includes('轻量索引'))
  const shardErrors = checkBudgets({ lightBytes: 0, totalBytes: 0, shards: [{ file: 'x.json', bytes: BUDGETS.shard + 1 }] })
  assert.equal(shardErrors.length, 1)
  assert.ok(shardErrors[0].includes('x.json'))
  const totalErrors = checkBudgets({ lightBytes: 0, totalBytes: BUDGETS.total + 1, shards: [] })
  assert.equal(totalErrors.length, 1)
  assert.equal(checkBudgets({ lightBytes: 10, totalBytes: 10, shards: [] }).length, 0)
})
