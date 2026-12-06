import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import playwright from '/usr/local/lib/node_modules/playwright/index.js'
const { chromium } = playwright
const ROOT = path.resolve('content/.vitepress/dist')
const TYPES = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'}
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0])
  if (p.endsWith('/')) p += 'index.html'
  const file = path.join(ROOT, p)
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('404'); return }
  res.writeHead(200, {'content-type': TYPES[path.extname(file)] || 'application/octet-stream'})
  res.end(fs.readFileSync(file))
})
await new Promise(r => server.listen(4173, r))
const browser = await chromium.launch()
const errors = []
const page = await browser.newPage({viewport: {width: 1280, height: 800}})
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', e => errors.push('pageerror: ' + e.message))
await page.goto('http://localhost:4173/guide/demo.html', {waitUntil: 'networkidle'})

const queries = ['第一篇','启用','投稿指南','分类','任务列表','自动合并','图片与附件','写作建议','示例页面','目录','链接','表格','代码','附件','检查','合并','页面','内容','标记','首页']
await page.locator('.wiki-search-button').click()
const input = page.locator('#wiki-search-input')
let total = 0, zeros = 0
const rows = []
for (const q of queries) {
  await input.fill('')
  await input.type(q, {delay: 8})
  await page.waitForTimeout(750)
  const n = await page.locator('.wiki-search-result').count()
  total += n; if (!n) zeros++
  rows.push('| ' + q + ' | ' + n + ' |')
}
console.log('=== 浏览器真实实测（新方案，当前内容） ===')
console.log(rows.join('\n'))
console.log('命中总数: ' + total + ' 条；返回 0 条的查询: ' + zeros + ' 个')
await input.press('Escape')

console.log('=== 打印媒体取证（emulateMedia print） ===')
await page.emulateMedia({ media: 'print' })
await page.waitForTimeout(300)
const probe = async (sel, props) => {
  const el = await page.locator(sel).first()
  if (!(await el.count())) return sel + ' → (不存在)'
  const v = await el.evaluate((e, ps) => { const s = getComputedStyle(e); const o = {}; for (const p of ps) o[p] = s[p]; return o }, props)
  return sel + ' → ' + JSON.stringify(v)
}
console.log(await probe('.VPNavBar', ['display']))
console.log(await probe('.VPSidebar', ['display']))
console.log(await probe('.VPNavBarSearch', ['display']))
console.log(await probe('.VPNavBarAppearance', ['display']))
console.log(await probe('.VPDocAside', ['display', 'position']))
console.log(await probe('.VPDocAsideOutline .content', ['position', 'maxHeight', 'overflow']))
console.log(await probe('.wiki-credit', ['display']))
console.log(await probe('.vp-doc th', ['position', 'borderTopStyle', 'borderTopColor']))
console.log(await probe('.vp-doc blockquote', ['backgroundColor', 'borderLeftWidth']))
console.log(await probe('div[class*="language-"]', ['backgroundColor', 'borderTopWidth']))
console.log(await probe('.vp-doc', ['maxWidth']))
const outlineLinks = await page.locator('.VPDocAsideOutline li a').count()
console.log('打印时目录条目数: ' + outlineLinks)
const outlineVisible = await page.locator('.VPDocAsideOutline li a').first().isVisible().catch(() => false)
console.log('目录首个条目可见: ' + outlineVisible)
await page.screenshot({ path: 'docs/screenshots/print-doc.png', fullPage: true })
console.log('截图已存 docs/screenshots/print-doc.png')
console.log('控制台错误: ' + (errors.length ? errors.join(' | ') : '无'))
await browser.close()
server.close()