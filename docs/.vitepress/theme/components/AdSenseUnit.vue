<template>
  <!-- Keyed by route: see the watch below. -->
  <ins
    :key="route.path"
    class="adsbygoogle"
    style="display:block; margin-bottom: 20px;"
    data-ad-client="ca-pub-3632738952115558"
    data-ad-format="auto"
    data-full-width-responsive="true"
  ></ins>
</template>
<script setup>
import { nextTick, onMounted, watch } from 'vue'
import { useRoute } from 'vitepress'

const route = useRoute()

function requestAd() {
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({})
  } catch (e) {}
}

onMounted(requestAd)
// VitePress keeps the layout slots mounted across in-site navigation, so a
// unit that only pushed on mount requested an ad for the first page a
// visitor opened and never again. The key replaces the <ins> on every route
// change, and each fresh <ins> needs its own push.
watch(() => route.path, () => nextTick(requestAd))
</script>
