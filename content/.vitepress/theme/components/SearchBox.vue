<script setup>
// 站内搜索：自建两级索引 + 中文二元分词。
//
// 为什么不沿用 VitePress 内置的本地搜索：它按标点切词，
// 一整段中文只落成一个长词条，检索又只做前缀匹配，
// 「第一篇」「启用」这类写在正文中间的词一个都搜不到。
// 这里改为轻量索引先给即时反馈，命中不足再按类目懒加载全文分片，
// 加载到哪片就重算到哪片（MASTER.md §7.3）。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter, withBase } from 'vitepress'
import { buildCorpus, excerpt, headingAnchor, searchCorpus, searchLight } from '../../../../scripts/search-index.mjs'
import settings from '../../../../wiki.config.json' with { type: 'json' }

const router = useRouter()
const options = settings.search || {}
const limit = options.maxResults || 20
const buttonText = options.buttonText || '搜索'
const placeholder = options.placeholder || '搜索知识库'
const hint = options.hint || '输入关键词检索全站；↑↓ 选择，Enter 打开，Esc 关闭'

const LIST_ID = 'wiki-search-results'
const STATUS_ID = 'wiki-search-status'

const open = ref(false)
const query = ref('')
const active = ref(0)
const pages = ref([])
const shards = ref([])
const loaded = ref(new Set())
const results = ref([])
const error = ref('')
const inputEl = ref(null)
const buttonEl = ref(null)
const corpora = new Map()
let loadingShards = false

const statusText = computed(() => {
  if (!query.value.trim()) return ''
  return '已检索 ' + loaded.value.size + ' / ' + shards.value.length + ' 类目，共 ' + results.value.length + ' 条结果'
})

// 轻量索引：只含标题与摘要，打开搜索时一次取回
async function loadLightIndex() {
  if (pages.value.length) return
  const response = await fetch(withBase('/search/light.json'))
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const data = await response.json()
  // 产物用短键（t/u/s/c）压体积，这里还原成内部字段名
  pages.value = (data.pages || []).map((page) => ({
    title: page.t ?? '',
    url: page.u ?? '',
    summary: page.s ?? '',
    categories: page.c ?? [],
  }))
  shards.value = data.shards || []
}

// 全文分片：一次取一片，到一片重算一次；结果够了就不再往下取
async function loadShards() {
  if (loadingShards) return
  loadingShards = true
  try {
    for (const shard of shards.value) {
      if (loaded.value.has(shard.slug)) continue
      const response = await fetch(withBase('/search/' + encodeURIComponent(shard.file)))
      if (!response.ok) throw new Error(shard.label)
      corpora.set(shard.slug, buildCorpus(await response.json()))
      loaded.value = new Set([...loaded.value, shard.slug])
      recompute()
      if (results.value.length >= limit) break
    }
  } catch (error) {
    // 降级：保留已加载的结果并说明，不静默
    error.value = '部分分类的正文没有加载成功，结果只覆盖已加载的部分。'
  } finally {
    loadingShards = false
  }
}

// 重算结果：正文命中优先，同一页面只出现一次
function recompute() {
  const q = query.value.trim()
  if (!q) {
    results.value = []
    return
  }
  const deep = []
  for (const corpus of corpora.values()) deep.push(...searchCorpus(corpus, q, limit))
  deep.sort((a, b) => b.score - a.score)
  const seen = new Set()
  const merged = []
  for (const hit of deep) {
    // 同一页的多个小节都算独立结果，键里带上小节标题
    const key = hit.entry.url + '#' + (hit.entry.heading || '')
    if (seen.has(key)) continue
    seen.add(key)
    merged.push({
      title: hit.entry.title,
      url: hit.entry.url,
      heading: hit.entry.heading,
      snippet: excerpt(hit.entry.text, q),
      score: hit.score,
    })
  }
  for (const hit of searchLight(pages.value, q, limit)) {
    // 正文已经命中的页面不再重复出现，只补轻量索引里独有的页面
    if (seen.has(hit.page.url)) continue
    seen.add(hit.page.url)
    merged.push({
      title: hit.page.title,
      url: hit.page.url,
      heading: '',
      snippet: hit.page.summary,
      score: hit.score,
    })
  }
  results.value = merged.slice(0, limit)
  active.value = 0
}

function resultHref(item) {
  const anchor = headingAnchor(item.heading)
  return anchor ? item.url + '#' + anchor : item.url
}

function move(delta) {
  if (!results.value.length) return
  active.value = (active.value + delta + results.value.length) % results.value.length
  const el = document.getElementById('wiki-search-option-' + active.value)
  if (el) el.scrollIntoView({ block: 'nearest' })
}

function openResult(index) {
  const item = results.value[index]
  if (!item) return
  close()
  router.go(resultHref(item))
}

async function show() {
  open.value = true
  query.value = ''
  results.value = []
  error.value = ''
  await nextTick()
  if (inputEl.value) inputEl.value.focus()
  try {
    await loadLightIndex()
    recompute()
  } catch (error) {
    error.value = '检索索引没有加载成功，请稍后重试。'
  }
}

function close() {
  open.value = false
  if (buttonEl.value) buttonEl.value.focus()
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    move(1)
    return
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    move(-1)
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    openResult(active.value)
  }
}

function onGlobalKeydown(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (open.value) close()
    else show()
  }
}

watch(query, () => {
  recompute()
  if (open.value && query.value.trim()) loadShards()
})

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})
</script>

<template>
  <div class="wiki-search">
    <button
      ref="buttonEl"
      class="wiki-search-button"
      type="button"
      aria-label="搜索知识库"
      @click="show"
    >
      <svg class="wiki-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.6" />
        <path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" />
      </svg>
      <span class="wiki-search-button-text">{{ buttonText }}</span>
    </button>

    <div v-if="open" class="wiki-search-modal" role="presentation">
      <div class="wiki-search-backdrop" @click="close"></div>
      <div class="wiki-search-panel">
        <div class="wiki-search-head">
          <label class="wiki-search-label" for="wiki-search-input">{{ buttonText }}</label>
          <p class="wiki-search-hint">{{ hint }}</p>
        </div>
        <input
          id="wiki-search-input"
          ref="inputEl"
          class="wiki-search-input"
          type="search"
          role="combobox"
          autocomplete="off"
          :placeholder="placeholder"
          aria-label="搜索知识库"
          aria-controls="wiki-search-results"
          aria-autocomplete="list"
          :aria-expanded="open"
          :aria-activedescendant="results.length ? 'wiki-search-option-' + active : undefined"
          v-model="query"
          @keydown="onKeydown"
        />
        <p class="wiki-search-status" :id="STATUS_ID" aria-live="polite" role="status">{{ statusText }}</p>
        <p v-if="error" class="wiki-search-error" role="alert">{{ error }}</p>
        <ul class="wiki-search-results" :id="LIST_ID" role="listbox" :aria-label="buttonText">
          <li
            v-for="(item, index) in results"
            :id="'wiki-search-option-' + index"
            :key="item.url + '#' + item.heading"
            class="wiki-search-result"
            role="option"
            :aria-selected="index === active"
            @mouseenter="active = index"
            @click="openResult(index)"
          >
            <span class="wiki-search-result-title">{{ item.title }}</span>
            <span v-if="item.heading" class="wiki-search-result-heading">{{ item.heading }}</span>
            <span v-if="item.snippet" class="wiki-search-result-snippet">{{ item.snippet }}</span>
          </li>
          <li v-if="query.trim() && !results.length" class="wiki-search-empty">没有找到相关内容</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 搜索区：直角 + 1px 描边，无圆角、无阴影、无渐变（MASTER.md 六禁） */
.wiki-search-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--vp-c-divider);
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.wiki-search-button:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.wiki-search-button:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.wiki-search-icon { width: 15px; height: 15px; flex: none; }

.wiki-search-modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 72px 16px 16px;
}
.wiki-search-backdrop { position: absolute; inset: 0; background: rgba(0, 0, 0, 0.45); }
.wiki-search-panel {
  position: relative;
  width: min(640px, 100%);
  max-height: min(70vh, 640px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
}

.wiki-search-head { padding: 14px 16px 0; }
.wiki-search-label { display: block; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--vp-c-text-3); }
.wiki-search-hint { margin: 4px 0 0; font-size: 12px; color: var(--vp-c-text-3); }
.wiki-search-input {
  margin: 12px 16px 0;
  padding: 0 10px;
  height: 40px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 15px;
  font-family: inherit;
}
.wiki-search-input:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: -1px; border-color: var(--vp-c-brand-1); }
.wiki-search-status { margin: 10px 16px 0; font-size: 12px; color: var(--vp-c-text-3); }
.wiki-search-error { margin: 6px 16px 0; font-size: 12px; color: var(--vp-c-danger-1); }
.wiki-search-results { list-style: none; margin: 8px 0 0; padding: 0; overflow-y: auto; border-top: 1px solid var(--vp-c-divider); }
/* 选中态用左侧 2px 描边表达，不用阴影（MASTER.md 六禁第 2 条） */
.wiki-search-result { padding: 10px 16px; border-bottom: 1px solid var(--vp-c-divider); border-left: 2px solid transparent; cursor: pointer; }
.wiki-search-result[aria-selected="true"] { background: var(--vp-c-bg-soft); border-left-color: var(--vp-c-brand-1); }
.wiki-search-result-title { display: block; font-size: 14px; font-weight: 600; color: var(--vp-c-text-1); }
.wiki-search-result-heading { display: block; margin-top: 2px; font-size: 12px; color: var(--vp-c-brand-1); }
.wiki-search-result-snippet { display: block; margin-top: 4px; font-size: 13px; color: var(--vp-c-text-2); }
.wiki-search-empty { padding: 16px; font-size: 13px; color: var(--vp-c-text-3); }

@media (max-width: 767px) {
  .wiki-search-button-text { display: none; }
  .wiki-search-button { padding: 0 8px; }
  .wiki-search-modal { padding: 56px 8px 8px; }
  .wiki-search-input { height: 44px; }
}

/* 动效只在允许时出现，尊重 prefers-reduced-motion（MASTER.md §3.5） */
@media (prefers-reduced-motion: no-preference) {
  .wiki-search-button { transition: border-color 200ms ease, color 200ms ease; }
}
</style>
