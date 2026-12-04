import {execFileSync} from 'node:child_process'
import {decideAutoMerge} from './merge-decision.mjs'
import config from '../wiki.config.json' with {type:'json'}
const gh = (...args) => JSON.parse(execFileSync('gh',args,{encoding:'utf8'}))
const event = JSON.parse(process.env.EVENT_JSON)
const run = event.workflow_run
if (config.automation.mode !== 'auto' || run.conclusion !== 'success' || run.event !== 'pull_request') process.exit(0)
const repo=process.env.GITHUB_REPOSITORY
const pulls=gh('api','--paginate',`repos/${repo}/pulls?state=open&per_page=100`, '--slurp').flat()
const candidates=pulls.filter(p => p.head.sha === run.head_sha && p.base.ref === process.env.DEFAULT_BRANCH)
if (candidates.length !== 1) { console.log('找不到唯一匹配当前提交的开放 PR，跳过。'); process.exit(0) }
const summary=candidates[0]
const linked = run.pull_requests || []
if (linked.length !== 1 || linked[0].number !== summary.number || linked[0].base?.ref !== process.env.DEFAULT_BRANCH) { console.log('无法将检查结果唯一绑定到目标 PR 和默认分支，跳过自动合并。'); process.exit(0) }
const pr=gh('api',`repos/${repo}/pulls/${summary.number}`)
if (pr.state !== 'open' || pr.head.sha !== run.head_sha || pr.base.ref !== process.env.DEFAULT_BRANCH) { console.log('PR 状态已变化，跳过。'); process.exit(0) }
const files=gh('api','--paginate',`repos/${repo}/pulls/${pr.number}/files?per_page=100`,'--slurp').flat()
if (files.length !== pr.changed_files || files.length >= 3000) { console.error('变更文件列表不完整，停止自动合并'); process.exit(1) }
const decision=decideAutoMerge({config,checksConclusion:run.conclusion,eventType:run.event,author:pr.user.login,files})
if (decision.action!=='merge') {console.log(`PR #${pr.number}: ${decision.reason}`); process.exit(0)}
// Direct merge with a compare-and-swap SHA ensures the exact checked commit is merged.
// Branch protection, including required checks and approvals, remains enforced.
let result
try {
  result=gh('api','--method','PUT',`repos/${repo}/pulls/${pr.number}/merge`,'-f',`sha=${run.head_sha}`,'-f','merge_method=squash')
  if (!result.merged) throw new Error('GitHub 未确认合并')
} catch (e) {
  console.error(`PR #${pr.number} 未自动合并：请检查分支保护、权限、冲突和必需检查。`,e.message)
  process.exit(1)
}
console.log(`PR #${pr.number}: ${result.message}`)
// workflow_dispatch is allowed to start a workflow with GITHUB_TOKEN, unlike a push.
try {
  execFileSync('gh',['api','--method','POST',`repos/${repo}/actions/workflows/deploy.yml/dispatches`,'-f',`ref=${process.env.DEFAULT_BRANCH}`],{stdio:'inherit'})
  console.log('已请求发布默认分支。')
} catch (e) {
  console.error('合并已完成，但发布请求失败；请在 Actions 中手动运行 Deploy Wiki。',e.message)
  process.exitCode=1
}

if (process.env.WIKI_CLOUDFLARE_ENABLED === 'true') {
  try {
    execFileSync('gh',['api','--method','POST',`repos/${repo}/actions/workflows/deploy-cloudflare.yml/dispatches`,'-f',`ref=${process.env.DEFAULT_BRANCH}`],{stdio:'inherit'})
    console.log('已请求同步 Cloudflare 备用源。')
  } catch (e) {
    console.error('合并已完成，但 Cloudflare 同步请求失败；请手动运行 Mirror Wiki to Cloudflare。',e.message)
    process.exitCode=1
  }
}
