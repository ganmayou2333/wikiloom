import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { version, versionLabel } from '../content/.vitepress/version.mjs'
import pkg from '../package.json' with { type: 'json' }

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

test('站点版本模块与 package.json 保持一致', () => {
  assert.equal(version, pkg.version)
  assert.equal(versionLabel, `v${pkg.version}`)
})

test('版本模块内容与同步脚本的输出一致', () => {
  const generated = fs.readFileSync(path.join(root, 'content', '.vitepress', 'version.mjs'), 'utf8')
  assert.match(generated, new RegExp(`export const version = '${pkg.version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`))
  assert.match(generated, new RegExp(`export const versionLabel = 'v${pkg.version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`))
})

test('版本号遵循语义化版本格式', () => {
  assert.match(version, /^\d+\.\d+\.\d+$/)
})

test('README 的当前版本标注与 package.json 一致', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8')
  assert.ok(
    readme.includes(`当前版本：**V${pkg.version}**`),
    'README 的当前版本标注与 package.json 不一致'
  )
})
