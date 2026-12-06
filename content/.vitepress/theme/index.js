import DefaultTheme from 'vitepress/theme'
import {h} from 'vue'
import {accentColor, credit, copyright} from '../site.mjs'
import './style.css'

// 站点标识：内联 SVG，不引入图片文件与外链资源。
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M3 3h13l5 5v13H3z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>
  <path d="M16 3v5h5" stroke="currentColor" stroke-width="1.7" stroke-linejoin="miter"/>
  <path d="M6.5 9.5h11M6.5 13h11M6.5 16.5h11" stroke="currentColor" stroke-width="1.1" opacity=".45"/>
  <path d="M10 7v12" stroke="currentColor" stroke-width="1.1" opacity=".45"/>
  <rect x="8.2" y="11.2" width="3.6" height="3.6" fill="currentColor"/>
</svg>`

function logo() {
  return h('span', {class: 'site-logo', 'aria-hidden': 'true', innerHTML: LOGO_SVG})
}

export default {
  ...DefaultTheme,
  // 页脚：左侧站点自己的版权信息，右侧一行小字的 powered-by 署名
  // （与 MediaWiki 页脚「Powered by MediaWiki」同一形态）。
  Layout: () => h(DefaultTheme.Layout, null, {
    'nav-bar-content-before': () => h('span', {class: 'site-mark'}, [logo(), '织识 Wikiloom']),
    'layout-bottom': () => h('footer', {class: 'wiki-credit'}, [
      copyright ? h('div', {class: 'wiki-credit-info'}, [
        h('p', {class: 'wiki-credit-copyright'}, copyright),
      ]) : null,
      credit ? h('p', {class: 'wiki-credit-powered'}, [
        logo(),
        h('span', null, [
          '本站内容由 ',
          h('a', {class: 'wiki-credit-link', href: 'https://github.com/ganmayou2333/wikiloom'}, '织识 Wikiloom'),
          ' 驱动',
        ]),
      ]) : null,
    ]),
  }),
  enhanceApp() { if (typeof document !== 'undefined') document.documentElement.style.setProperty('--wiki-accent', accentColor) }
}
