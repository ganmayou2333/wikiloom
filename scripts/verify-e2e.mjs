#!/usr/bin/env node
// 端到端验收：在真实 GitHub 仓库上走通「人工审核」与「可信贡献者自动合并」两条路径。
//
// 用法：
//   node scripts/verify-e2e.mjs --repo owner/name --mode manual
//   node scripts/verify-e2e.mjs --repo owner/name --mode auto
//   node scripts/verify-e2e.mjs --repo owner/name --mode auto --dry-run
//
// 前置条件：目标仓库由本模板创建，已启用 GitHub Actions 与 Pages；
// auto 模式下仓库的 wiki.config.json 需将 automation.mode 设为 auto，
// 并把执行验收的账号写入 automation.trustedAuthors。
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import fs from 'node:fs'
import path from 'node:path'
import {policyEligibility, expectedMerge, judge, overallConclusion, describePages} from './e2e-decision.mjs'

const exec = promisify(execFile)
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (!token.startsWith('--')) continue
    const key = token.slice(2)
    const next = argv[i + 1]
    if (!next || next.startsWith('--')) { out[key] = true; continue }
    out[key] = next
    i += 1
  }
  return out
}

async function gh(args) {
  const {stdout, stderr} = await exec("gh", args, {maxBuffer: 64 * 1024 * 1024})
  return {stdout, stderr}
}

async function ghJson(args) {
  const {stdout} = await gh(args)
  return JSON.parse(stdout)
}

// gh 的 --jq 输出是裸文本，不做 JSON.parse。
async function ghScalar(args) {
  const {stdout} = await gh(args)
  return stdout.trim()
}

async function ghJsonSafe(args) {
  try {
    return await ghJson(args)
  } catch {
    return null
  }
}

function log(message) {
  process.stdout.write(`[${new Date().toISOString()}] ${message}\n`)
}


async function waitForChecks(repo, prNumber, deadline) {
  for (;;) {
    const view = await ghJson(['pr', 'view', String(prNumber), '--repo', repo, '--json', 'statusCheckRollup'])
    const checks = (view.statusCheckRollup || []).map(c => ({name: c.name, status: c.status, conclusion: c.conclusion}))
    const conclusion = overallConclusion(checks)
    if (conclusion === 'success' || conclusion === 'failure') return {checks, conclusion}
    if (Date.now() > deadline) return {checks, conclusion: 'timeout'}
    log(`等待检查完成：${checks.map(c => `${c.name}=${c.status}/${c.conclusion}`).join(', ') || '尚无检查'}`)
    await sleep(15000)
  }
}

async function waitForMergeState(repo, prNumber, deadline, wantMerged) {
  for (;;) {
    const pr = await ghJson(['pr', 'view', String(prNumber), '--repo', repo, '--json', 'state,mergedAt'])
    const merged = Boolean(pr.mergedAt)
    if (merged === wantMerged) return {merged, pr}
    if (Date.now() > deadline) return {merged, pr}
    await sleep(10000)
  }
}

async function fetchRemoteConfig(repo, base, configPath) {
  const res = await ghJsonSafe(["api", `repos/${repo}/contents/${configPath}?ref=${base}`])
  if (!res || !res.content) return null
  return JSON.parse(Buffer.from(res.content, 'base64').toString('utf8'))
}

async function verifyPages(repo, pagePath, marker) {
  const pages = await ghJsonSafe(["api", `repos/${repo}/pages`])
  if (!pages || !pages.html_url) return {checked: false, reason: '仓库未启用 GitHub Pages'}
  const siteBase = pages.html_url.replace(/\/$/, '')
  // 只有落在站点内容目录里的文件才会在 Pages 上出现，其他位置只确认发布动作已发生。
  const isSiteContent = pagePath.startsWith('content/') || pagePath.startsWith('wiki/')
  const deployments = await ghJsonSafe(["api", `repos/${repo}/deployments?environment=github-pages&per_page=5`])
  const latest = Array.isArray(deployments) && deployments.length ? deployments[0] : null
  const result = {
    checked: true,
    site: siteBase,
    mode: isSiteContent ? 'site-content' : 'deployment-only',
    latestDeployment: latest ? {id: latest.id, ref: latest.ref, created_at: latest.created_at} : null
  }
  if (!isSiteContent) return result
  const slug = pagePath.replace(/^content\//, '').replace(/\.md$/, '')
  const url = `${siteBase}/${slug}`
  try {
    const response = await fetch(url, {signal: AbortSignal.timeout(20000)})
    const html = await response.text()
    result.url = url
    result.status = response.status
    result.containsMarker = html.includes(marker)
  } catch (error) {
    result.url = url
    result.reason = error.message
  }
  return result
}
async function main() {
  const args = parseArgs(process.argv.slice(2))
  const repo = args.repo
  const mode = args.mode || 'manual'
  if (!repo) {
    console.error('缺少 --repo owner/name')
    process.exit(2)
  }
  if (!['manual', 'auto'].includes(mode)) {
    console.error('--mode 只能是 manual 或 auto')
    process.exit(2)
  }
  const marker = `e2e-${mode}-${Date.now()}`
  const pagePath = args.page || 'content/guide/e2e-check.md'
  const branch = `e2e/${mode}-${Date.now()}`
  const timeoutMinutes = Number(args.timeout || 20)
  const deadline = Date.now() + timeoutMinutes * 60000

  const plan = {
    repo, mode, branch, pagePath, marker,
    steps: [
      '读取仓库默认分支与 wiki.config.json',
      `新建分支 ${branch} 并提交验收页面`,
      '打开 PR 并等待 Wiki checks 结论',
      mode === 'auto' ? '等待自动合并工作流合并 PR' : '在观察窗口内确认 PR 未被自动合并',
      '确认 Pages 已发布并包含验收页面',
      '清理 PR 与分支'
    ]
  }
  if (args['dry-run']) {
    console.log(JSON.stringify(plan, null, 2))
    return null
  }

  const report = {plan, steps: [], verdict: null}
  const record = (name, detail) => {
    report.steps.push({name, detail})
    log(`${name}：${detail}`)
  }

  const repoInfo = await ghJson(['repo', 'view', repo, '--json', 'nameWithOwner,defaultBranchRef,isPrivate,url'])
  const base = repoInfo.defaultBranchRef.name
  record('读取仓库', `默认分支 ${base}，可见性 ${repoInfo.isPrivate ? '私有' : '公共'}`)
  if (repoInfo.isPrivate) record('提示', '私有仓库无法完整验证 Pages 与 fork 投稿')

  const configPath = args.config || 'wiki.config.json'
  const remoteConfig = await fetchRemoteConfig(repo, base, configPath)
  const config = remoteConfig || {automation: {mode: 'manual', trustedAuthors: [], allowedPaths: [], deniedPaths: []}}
  const remoteMode = (config.automation || {}).mode
  if (remoteConfig && remoteMode !== mode) {
    record('终止', `仓库当前审核模式为 ${remoteMode}，与请求的 ${mode} 不一致。请先修改 wiki.config.json 并合并后再验收。`)
    report.verdict = 'inconclusive'
    return report
  }
  record('读取配置', remoteConfig ? `配置 ${configPath}，审核模式 ${remoteMode}，可信名单 ${JSON.stringify((config.automation || {}).trustedAuthors || [])}` : `未找到 ${configPath}，按人工审核模式校验发布链路`)

  const login = await ghScalar(['api', 'user', '--jq', '.login'])
  const author = args.author || login
  record('执行身份', `以 ${author} 提交验收 PR`)

  const baseSha = await ghScalar(['api', `repos/${repo}/git/ref/heads/${base}`, '--jq', '.object.sha'])
  await gh(['api', `repos/${repo}/git/refs`, '-X', 'POST', '-f', `ref=refs/heads/${branch}`, '-f', `sha=${baseSha}`])
  const body = `# 端到端验收 ${marker}\n\n本页由 scripts/verify-e2e.mjs 自动创建，用于验证检查、审核与发布链路。\n`
  await gh(['api', `repos/${repo}/contents/${pagePath}`, '-X', 'PUT',
    '-f', `message=chore: 端到端验收页面 ${marker}`,
    '-f', `content=${Buffer.from(body).toString('base64')}`,
    '-f', `branch=${branch}`])
  record('提交验收页面', `${pagePath}（${marker}）`)

  const pr = await ghJson(['api', `repos/${repo}/pulls`, '-X', 'POST',
    '-f', `title=chore: 端到端验收 ${marker}`,
    '-f', `head=${branch}`,
    '-f', `base=${base}`,
    '-f', 'body=由 scripts/verify-e2e.mjs 创建，用于验证审核与发布链路。'])
  record('打开 PR', `#${pr.number}`)

  const {checks, conclusion} = await waitForChecks(repo, pr.number, deadline)
  record('检查结论', `${conclusion}（${checks.map(c => c.name).join(', ')}）`)

  const files = (await ghJson(['api', '--paginate', `repos/${repo}/pulls/${pr.number}/files?per_page=100`, '--slurp'])).flat()
  const {eligible, reason} = policyEligibility(config, {author}, files)
  record('策略判定', eligible ? `具备自动合并资格：${files.map(f => f.filename).join(', ')}` : `不具备资格：${reason}`)

  const expected = expectedMerge({mode, eligible, checkConclusion: conclusion})
  record('验收期望', expected.reason)

  if (args.merge && !expected.merged) {
    const result = await ghJsonSafe(['api', `repos/${repo}/pulls/${pr.number}/merge`, '-X', 'PUT', '-f', 'merge_method=squash'])
    record('人工合并', result && result.merged ? '已按要求由维护者合并' : '合并未成功（可能有冲突或必需检查未满足）')
  }
  const settleMs = expected.merged ? 0 : 90000
  const {merged} = await waitForMergeState(repo, pr.number, Date.now() + settleMs + 120000, expected.merged)
  const verdict = judge({expected, actualMerged: merged})
  record('实际合并行为', merged ? 'PR 已被合并' : 'PR 保持开放')

  let pages = {checked: false, reason: '尚未合并，跳过发布验证'}
  if (merged) pages = await verifyPages(repo, pagePath, marker)
  if (pages.checked) record('发布验证', describePages(pages))

  if (!args.keep) {
    await ghJsonSafe(['api', `repos/${repo}/pulls/${pr.number}`, '-X', 'PATCH', '-f', 'state=closed'])
    await ghJsonSafe(['api', `repos/${repo}/git/refs/heads/${branch}`, '-X', 'DELETE'])
    record('清理', '已关闭 PR 并删除分支')
  }

  report.pages = pages
  report.verdict = verdict.pass ? 'pass' : 'fail'
  report.detail = verdict.detail
  return report
}

const report = await main()
if (!report) {
  console.log('dry-run 完成，未对任何远程仓库做出改动。')
} else {
  const reportDir = path.resolve('.e2e')
  fs.mkdirSync(reportDir, {recursive: true})
  const reportFile = path.join(reportDir, `report-${Date.now()}.json`)
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), 'utf8')
  console.log(`\n验收结论：${report.verdict}${report.detail ? ` —— ${report.detail}` : ''}`)
  console.log(`报告已写入：${reportFile}`)
  if (report.verdict !== 'pass') process.exitCode = 1
}