// 发版前的分发链路自检。
//
// 目的：确认「这个包发出去，用户 npx wikiloom 之后到底能不能把站建起来」。
// 仓库里的测试跑得再绿，也验不到 npm 包的白名单——0.1.6 就漏发了主题依赖
// content/.vitepress/marks.mjs，用户拿到的站点构建必失败。
//
// 流程：npm pack → 解包 → 用包里的 bin/wikiloom.mjs 生成站点 → npm install
//       → npm run check（构建）→ 校验产物里的关键文件。
//
// 不并进 npm test：它要装依赖并构建，耗时以分钟计；由发布前显式调用。
// 全程只用临时目录，不碰工作区，也不触发任何真实发布。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '..')
const STEP_TIMEOUT = 10 * 60 * 1000

function run(command, args, cwd, label) {
  const started = Date.now()
  process.stdout.write('  · ' + label + ' … ')
  try {
    execFileSync(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: STEP_TIMEOUT })
    console.log('通过（' + ((Date.now() - started) / 1000).toFixed(1) + 's）')
    return true
  } catch (error) {
    console.log('失败（' + ((Date.now() - started) / 1000).toFixed(1) + 's）')
    const output = String(error.stdout || '') + String(error.stderr || '')
    console.log(output.split('\n').filter(Boolean).slice(-15).join('\n'))
    return false
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wikiloom-verify-pack-'))
const siteDir = path.join(tmp, 'site')
let failed = false

try {
  console.log('分发链路自检（包 → 站点 → 构建）')
  console.log('  临时目录: ' + tmp)

  if (!run('npm', ['pack', '--pack-destination', tmp], root, '打包')) failed = true
  const tarball = fs.readdirSync(tmp).find((name) => name.endsWith('.tgz'))
  if (!tarball) {
    console.log('  ✗ 没有生成 tarball')
    failed = true
  }
  if (!failed) {
    if (!run('tar', ['xzf', path.join(tmp, tarball), '-C', tmp], tmp, '解包')) failed = true
  }
  if (!failed) {
    if (!run('node', [path.join(tmp, 'package', 'bin', 'wikiloom.mjs'), 'verify-site', siteDir], tmp, '用包生成站点')) failed = true
  }
  if (!failed) {
    if (!run('npm', ['install', '--no-audit', '--no-fund'], siteDir, '安装依赖')) failed = true
  }
  if (!failed) {
    if (!run('npm', ['run', 'check'], siteDir, '内容检查与构建')) failed = true
  }
  if (!failed) {
    const dist = path.join(siteDir, 'content', '.vitepress', 'dist')
    const required = [
      ['index.html', '首页产物'],
      ['guide/quick-start.html', '快速上手页'],
      ['category/index.html', '分类索引页'],
      ['search/light.json', '检索轻量索引'],
    ]
    const missing = required.filter(([file]) => !fs.existsSync(path.join(dist, file)))
    if (missing.length) {
      console.log('  ✗ 产物缺少: ' + missing.map(([file, label]) => label + '(' + file + ')').join('、'))
      failed = true
    } else {
      console.log('  · 产物校验 … 通过（' + required.length + ' 项关键文件齐全）')
    }
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}

if (failed) {
  console.log('分发链路自检未通过：发版前不要发这个包。')
  process.exitCode = 1
} else {
  console.log('分发链路自检通过：包可以发。')
}
