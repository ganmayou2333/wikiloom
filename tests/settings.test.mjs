import test from 'node:test'
import assert from 'node:assert/strict'
import {accentColor, siteHead, resolveCredit} from '../content/.vitepress/site.mjs'
import settings from '../wiki.config.json' with {type:'json'}

test('theme-color 元标签跟随 accentColor 配置，而不是写死的颜色',()=>{
  assert.match(accentColor,/^#[0-9a-f]{6}$/i)
  assert.equal(accentColor,settings.accentColor)
  assert.deepEqual(siteHead,[['meta',{name:'theme-color',content:accentColor}]])
})

test('署名页脚只在开启且有内容时出现',()=>{
  assert.equal(resolveCredit({showCredit:true,footer:'署名'}),'署名')
  assert.equal(resolveCredit({showCredit:false,footer:'署名'}),null)
  assert.equal(resolveCredit({showCredit:true,footer:''}),null)
  assert.equal(resolveCredit(null),null)
})
