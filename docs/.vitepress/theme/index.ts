import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import './custom.css'
import AdSenseUnit from './components/AdSenseUnit.vue'
import DocAsideannouncement from './components/DocAsideannouncement.vue'

export default {
    ...DefaultTheme,
    Layout() {
        return h(DefaultTheme.Layout, null, {
            'doc-top': () => h(AdSenseUnit),
            'aside-top': () => h(AdSenseUnit),
            'aside-ads-before': () => h(DocAsideannouncement)
        })
    }
}
