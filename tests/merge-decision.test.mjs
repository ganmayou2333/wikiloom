import test from 'node:test'
import assert from 'node:assert/strict'
import {decideAutoMerge, policyEligibility, MERGE, SKIP} from '../scripts/merge-decision.mjs'

const config = {automation: {mode: 'auto', trustedAuthors: ['alice'], allowedPaths: ['content/'], deniedPaths: []}}
const doc = {filename: 'content/guide/start.md', status: 'modified'}

test('可信贡献者在允许路径下、检查通过时执行合并', () => {
  const decision = decideAutoMerge({config, checksConclusion: 'success', eventType: 'pull_request', author: 'alice', files: [doc]})
  assert.equal(decision.action, MERGE)
})

test('审核模式为人工时不合并', () => {
  const decision = decideAutoMerge({config: {...config, automation: {...config.automation, mode: 'manual'}}, checksConclusion: 'success', eventType: 'pull_request', author: 'alice', files: [doc]})
  assert.equal(decision.action, SKIP)
  assert.match(decision.reason, /未开启自动合并/)
})

test('检查未通过、事件类型不对、名单为空均不合并', () => {
  assert.equal(decideAutoMerge({config, checksConclusion: 'failure', eventType: 'pull_request', author: 'alice', files: [doc]}).action, SKIP)
  assert.equal(decideAutoMerge({config, checksConclusion: 'success', eventType: 'push', author: 'alice', files: [doc]}).action, SKIP)
  const empty = {...config, automation: {...config.automation, trustedAuthors: []}}
  assert.equal(decideAutoMerge({config: empty, checksConclusion: 'success', eventType: 'pull_request', author: 'alice', files: [doc]}).action, SKIP)
})

test('不可信作者、删除与重命名、路径外变更均不合并', () => {
  assert.equal(decideAutoMerge({config, checksConclusion: 'success', eventType: 'pull_request', author: 'mallory', files: [doc]}).action, SKIP)
  assert.equal(decideAutoMerge({config, checksConclusion: 'success', eventType: 'pull_request', author: 'alice', files: [{...doc, status: 'removed'}]}).action, SKIP)
  assert.equal(decideAutoMerge({config, checksConclusion: 'success', eventType: 'pull_request', author: 'alice', files: [{...doc, status: 'renamed'}]}).action, SKIP)
  assert.equal(decideAutoMerge({config, checksConclusion: 'success', eventType: 'pull_request', author: 'alice', files: [{filename: 'README.md', status: 'modified'}]}).action, SKIP)
})

test('资格判定给出可读原因', () => {
  const eligible = policyEligibility(config, {author: 'alice'}, [doc])
  assert.equal(eligible.eligible, true)
  const refused = policyEligibility(config, {author: 'mallory'}, [doc])
  assert.equal(refused.eligible, false)
  assert.match(refused.reason, /可信名单/)
})
