import test from 'node:test'
import assert from 'node:assert/strict'
import {canAutoMerge} from '../scripts/policy.mjs'
const conf={automation:{mode:'auto',trustedAuthors:['alice'],allowedPaths:['content/'],deniedPaths:[]}}
const pr={author:'alice'}
const doc={filename:'content/guide/start.md',status:'modified'}
test('可信贡献者可以修改允许范围的文档',()=>assert.equal(canAutoMerge(conf,pr,[doc]),null))
test('默认人工、空白名单、不可信作者均不会自动合并',()=>{
 assert.ok(canAutoMerge({automation:{...conf.automation,mode:'manual'}},pr,[doc]))
 assert.ok(canAutoMerge({automation:{...conf.automation,trustedAuthors:[]}},pr,[doc]))
 assert.ok(canAutoMerge(conf,{author:'mallory'},[doc]))
})
test('禁止自动修改内部构建、配置和工作流，即使允许路径过宽',()=>{
 for(const filename of ['.github/workflows/check.yml','content/.vitepress/config.mjs','wiki.config.json','content/CODEOWNERS','scripts/policy.mjs']) assert.ok(canAutoMerge({...conf,automation:{...conf.automation,allowedPaths:['content/','.github/','scripts/','wiki.config.json']}},pr,[{filename,status:'modified'}]))
})
test('删除、重命名、路径外和混合变更均须人工处理',()=>{
 for(const file of [{...doc,status:'removed'},{...doc,status:'renamed'},{filename:'README.md',status:'modified'}]) assert.ok(canAutoMerge(conf,pr,[doc,file]))
})
test('自定义禁止路径和非 Markdown 文档不允许',()=>{
 assert.ok(canAutoMerge({...conf,automation:{...conf.automation,deniedPaths:['content/guide/']}},pr,[doc]))
 assert.ok(canAutoMerge(conf,pr,[{filename:'content/evil.js',status:'added'}]))
})
test('content/public 下的附件与文档一样可以自动合并',()=>{
 assert.equal(canAutoMerge(conf,pr,[{filename:'content/public/assets/a.png',status:'added'}]),null)
 assert.equal(canAutoMerge(conf,pr,[{filename:'content/public/a.pdf',status:'added'}]),null)
})
