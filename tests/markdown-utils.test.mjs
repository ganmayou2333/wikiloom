import test from 'node:test'
import assert from 'node:assert/strict'
import {firstHeading, countH1} from '../scripts/markdown-utils.mjs'

test('一级标题取自真实的标题行，而不是代码块里的井号',()=>{
  const source = ['```md', '# 示例', '```', '', '# 真实标题', '', '正文'].join('\n')
  assert.equal(firstHeading(source,'fallback'),'真实标题')
  assert.equal(countH1(source),1)
})

test('没有一级标题时返回回退值',()=>{
  assert.equal(firstHeading('## 只有二级标题','fallback'),'fallback')
  assert.equal(countH1('## 只有二级标题'),0)
})

test('多个一级标题会被计数，用于阻止提交',()=>{
  assert.equal(countH1('# 一个\n\n内容\n\n# 两个\n'),2)
})
