// 首页功能图标的回归测试（MASTER.md §9.2「无 emoji 当图标」）：
//   - 内容目录里不再有 emoji 字符
//   - 首页三个 feature 用对象形式的 icon，指向图标目录里的 SVG
//   - 这些 SVG 是纯图形，不含 <text>，也不引外部资源
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const contentDir = path.join(root, 'content')
const home = fs.readFileSync(path.join(contentDir, 'index.md'), 'utf8')

// 只拦「以 emoji 呈现」的字符：\p{Extended_Pictographic} 覆盖 📖 ✍️ 🌱 ✅ ❌ 等，
// 但不影响 →、✓ 这类排版符号（它们在正文里是正常用法）
const EMOJI = /\p{Extended_Pictographic}/u

function markdownFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) markdownFiles(full, out)
    else if (entry.name.endsWith('.md')) out.push(full)
  }
  return out
}

test('内容目录里不再有 emoji 字符', () => {
  for (const file of markdownFiles(contentDir)) {
    const text = fs.readFileSync(file, 'utf8')
    const hit = EMOJI.exec(text)
    assert.equal(hit, null, path.relative(root, file) + ' 里还有 emoji：' + (hit ? hit[0] : ''))
  }
})

test('首页三个 feature 用对象形式的图标，指向图标目录里的 SVG', () => {
  const icons = [...home.matchAll(/icon:\s*\{([^}]*)\}/g)].map((m) => m[1])
  assert.equal(icons.length, 3, '首页应有三个对象形式的图标')
  for (const raw of icons) {
    assert.match(raw, /src:\s*'\/assets\/[^']+\.svg'/)
    assert.match(raw, /alt:\s*''/)
    const src = raw.match(/src:\s*'([^']+)'/)[1]
    const file = path.join(contentDir, 'public', src.replace(/^\//, ''))
    assert.ok(fs.existsSync(file), '图标文件不存在：' + src)
  }
})

test('功能图标是纯图形 SVG：不含文字、不引外部资源', () => {
  for (const name of ['feature-explore.svg', 'feature-contribute.svg', 'feature-grow.svg']) {
    const file = path.join(contentDir, 'public', 'assets', name)
    const text = fs.readFileSync(file, 'utf8')
    assert.ok(!/<text[\s>]/i.test(text), name + ' 不应包含 <text>')
    // xmlns 是命名空间声明，不是外部资源，检查前先去掉
    const withoutNs = text.replace(/xmlns="[^"]*"/g, '')
    assert.ok(!/https?:\/\//.test(withoutNs), name + ' 不应引用外部资源')
    assert.ok(!/@font-face|<style/i.test(text), name + ' 不应内嵌字体或样式')
    assert.match(text, /viewBox="0 0 24 24"/)
  }
})
