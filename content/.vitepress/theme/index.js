import DefaultTheme from 'vitepress/theme'
import {h} from 'vue'
import {accentColor, credit} from '../site.mjs'
import './style.css'
export default {
  ...DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    'layout-bottom': () => credit ? h('footer', {class:'wiki-credit'}, credit) : null
  }),
  enhanceApp() { if (typeof document !== 'undefined') document.documentElement.style.setProperty('--wiki-accent', accentColor) }
}
