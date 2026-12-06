import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const dir = path.join(root,'.github','workflows')
const files = fs.readdirSync(dir).filter(f => f.endsWith('.yml')).sort()

test('存在全部预期的工作流',()=>{
  assert.deepEqual(files,['auto-merge.yml','check.yml','deploy-cloudflare.yml','deploy.yml','publish-github-packages.yml','publish-npm.yml'])
})

for (const file of files) {
  const text = fs.readFileSync(path.join(dir,file),'utf8')

  test(`${file} 的 Action 全部固定到完整 commit SHA`,()=>{
    const uses = [...text.matchAll(/uses:\s*([^\s#]+)/g)].map(m => m[1])
    assert.ok(uses.length > 0, '未找到 uses 声明')
    for (const u of uses) assert.match(u,/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/,`${file} 未固定 SHA：${u}`)
  })

  test(`${file} 不硬编码分支名，正式站点跟随仓库默认分支`,()=>{
    for (const m of text.matchAll(/branches:\s*\[(.*?)\]/g)) {
      assert.ok(!/\b(main|master)\b/.test(m[1]),`${file} 硬编码了分支名：${m[0]}`)
    }
  })

  test(`${file} 显式声明权限`,()=>{
    assert.match(text,/^permissions:/m)
  })
}
