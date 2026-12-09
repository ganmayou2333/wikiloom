// npm 包内容白名单的回归测试。
//
// 用 npm pack --dry-run 的**实际清单**校验：包内被 import 的每个相对模块都必须在包里。
// 手写清单兜不住这类漏发——0.1.6 就漏了 content/.vitepress/marks.mjs，
// 而包内 theme/index.js 正 import 它，结果 npx wikiloom 生成的站点构建必失败
// （Cannot find module '../marks.mjs'）。这条测试就是为了让它不再复发。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

// 实际打包一次，取真实清单（整份文件只打一次）
function packFiles() {
  const out = execFileSync('npm', ['pack', '--dry-run', '--json'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  return JSON.parse(out)[0].files.map((f) => f.path)
}

const shipped = new Set(packFiles())

// 取一个模块的相对 import，并解析成包内路径
function relativeImports(modulePath) {
  const source = fs.readFileSync(path.join(root, modulePath), 'utf8')
  const dir = path.posix.dirname(modulePath)
  const out = []
  // 只认语句位置的 import/export；断言字符串里的 from '…' 不算
  for (const match of source.matchAll(/^\s*(?:import|export)[^\n]*?from\s+['"](\.[^'"]+)['"]/gm)) {
    out.push(path.posix.normalize(path.posix.join(dir, match[1])))
  }
  return out
}

test('包内被 import 的每个相对模块都打进了包', () => {
  const modules = [...shipped].filter((f) => f.endsWith('.mjs') || f.endsWith('.js'))
  assert.ok(modules.length > 10, '包里应有多个脚本与模块，实际 ' + modules.length)
  const missing = []
  for (const modulePath of modules) {
    const local = path.join(root, modulePath)
    if (!fs.existsSync(local)) continue
    for (const target of relativeImports(modulePath)) {
      if (!shipped.has(target)) missing.push(modulePath + ' → ' + target)
    }
  }
  assert.deepEqual(missing, [], '以下被 import 的模块没有打进包：\n' + missing.join('\n'))
})

test('主题依赖 marks.mjs 必须在包里（0.1.6 漏发的那个文件）', () => {
  assert.ok(shipped.has('content/.vitepress/marks.mjs'), 'content/.vitepress/marks.mjs 没有打进包')
})

test('主题的搜索组件与样式也在包里', () => {
  assert.ok(shipped.has('content/.vitepress/theme/components/SearchBox.vue'))
  assert.ok(shipped.has('content/.vitepress/theme/index.js'))
  assert.ok(shipped.has('content/.vitepress/theme/style.css'))
})

test('页面工具脚本与分类脚本都在包里', () => {
  assert.ok(shipped.has('scripts/page-tools.mjs'))
  assert.ok(shipped.has('scripts/search-index.mjs'))
  assert.ok(shipped.has('scripts/build-search-index.mjs'))
  assert.ok(shipped.has('scripts/categories.mjs'))
})
