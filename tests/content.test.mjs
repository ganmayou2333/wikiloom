import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const script=fileURLToPath(new URL('../scripts/check-content.mjs',import.meta.url))
function check(files) {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'wiki-test-'))
 try {
  for(const [name,contents] of Object.entries(files)) { const f=path.join(root,'content',name); fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f,contents) }
  return spawnSync(process.execPath,[script],{cwd:root,encoding:'utf8'})
 } finally {fs.rmSync(root,{recursive:true,force:true})}
}
test('代码块里的标题不能代替页面标题',()=>{
 const result=check({'sample.md':'```md\n# 示例\n```\n'})
 assert.notEqual(result.status,0); assert.match(result.stderr,/一级标题/)
})
test('public 下任何位置均检查附件类型',()=>{
 const result=check({'sample.md':'# 标题\n','public/download.exe':'bad'})
 assert.notEqual(result.status,0); assert.match(result.stderr,/不允许的附件类型/)
})
test('丢失的图片必须阻止构建',()=>{
 const result=check({'sample.md':'# 标题\n![图](/assets/missing.png)\n'})
 assert.notEqual(result.status,0); assert.match(result.stderr,/图片不存在/)
})
test('附件放在 content/public 及其任意子目录都允许',()=>{
 const ok=check({'sample.md':'# 标题\n','public/a.pdf':'%PDF-1.4','public/assets/b.png':'png'})
 assert.equal(ok.status,0,ok.stderr)
})
test('出现两个一级标题时必须阻止构建',()=>{
 const result=check({'sample.md':'# 标题\n\n内容\n\n# 另一个标题\n'})
 assert.notEqual(result.status,0); assert.match(result.stderr,/只能有一个一级标题/)
})
test('附件放在 content/public 之外必须阻止构建',()=>{
 const result=check({'sample.md':'# 标题\n','assets/a.pdf':'%PDF-1.4'})
 assert.notEqual(result.status,0); assert.match(result.stderr,/附件请放入 content\/public\//)
})

test('动态路由模板的正文由构建期注入，模板本身不写一级标题',()=>{
 const ok=check({'category/[category].md':'<!--@content-->\n'})
 assert.equal(ok.status,0,ok.stderr)
})
test('动态路由模板写一级标题时必须阻止构建',()=>{
 const result=check({'category/[category].md':'# 标题\n\n<!--@content-->\n'})
 assert.notEqual(result.status,0); assert.match(result.stderr,/动态路由模板/)
})
test('动态路由模块不是附件，不按附件规则报错',()=>{
 const ok=check({'sample.md':'# 标题\n','category/[category].paths.mjs':'export default {paths: []}\n'})
 assert.equal(ok.status,0,ok.stderr)
})
