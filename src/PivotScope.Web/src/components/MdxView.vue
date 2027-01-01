<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { monaco } from '../monaco-mdx'

const props = defineProps<{ mdx: string | null }>()
const { t } = useI18n()
const copied = ref(false)

async function copy() {
  if (!props.mdx) return
  await navigator.clipboard.writeText(props.mdx)
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
}

/**
 * Coloured by the editor's own grammar; the plain text shows until it is ready.
 * A query filtered on thousands of keys stays plain: one span per key would
 * weigh on the pane for a text nobody reads to the end.
 */
const MAX_COLOURED = 20_000
const html = ref<string | null>(null)

watch(
  () => props.mdx,
  async mdx => {
    html.value = null
    if (mdx && mdx.length <= MAX_COLOURED) {
      // Monaco escapes the text itself: what comes back is only its own spans.
      const coloured = await monaco.editor.colorize(mdx, 'mdx', {})
      // It also makes every space non-breaking: names would be cut anywhere, and
      // text selected by hand would paste as MDX the server rejects.
      if (mdx === props.mdx) html.value = coloured.replace(/&#160;|&nbsp;|\u00a0/g, ' ')
    }
    await nextTick()
    measure()
  },
  { immediate: true },
)

/**
 * Excel writes long queries: a few lines tell which one it is, the rest opens
 * on demand. The button only exists when something is really cut off.
 */
const block = ref<HTMLPreElement | null>(null)
const expanded = ref(false)
const cut = ref(false)

function measure() {
  if (block.value && !expanded.value) cut.value = block.value.scrollHeight > block.value.clientHeight + 1
}

const observer = new ResizeObserver(measure)
watch(block, (next, previous) => {
  if (previous) observer.unobserve(previous)
  if (next) observer.observe(next)
}, { flush: 'post' })
onBeforeUnmount(() => observer.disconnect())
</script>

<template>
  <section class="section">
    <div class="section-head">
      <h2>{{ t('mdx.title') }}</h2>
      <button v-if="mdx && (cut || expanded)" class="ghost" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? t('mdx.less') : t('mdx.more') }}
      </button>
      <button class="secondary" :disabled="!mdx" @click="copy">
        {{ copied ? t('common.copied') : t('common.copy') }}
      </button>
    </div>

    <!-- PivotTable.MDX throws when the PivotTable has no data field:
         the add-in then returns null rather than an error. -->
    <p v-if="!mdx" class="notice">{{ t('mdx.empty') }}</p>

    <!-- eslint-disable-next-line vue/no-v-html -->
    <pre v-else-if="html" ref="block" class="query" :class="{ expanded, cut: cut && !expanded }" v-html="html" />
    <pre v-else ref="block" class="query" :class="{ expanded, cut: cut && !expanded }">{{ mdx }}</pre>
  </section>
</template>

<style scoped>
/* About six lines; fading out says there is more, where a sliced line looks broken. */
.query {
  max-height: 120px;
  overflow: hidden;
  color: var(--scope-text);
}
.query.cut {
  mask-image: linear-gradient(to bottom, #000 calc(100% - 36px), transparent);
}
.query.expanded {
  max-height: 60vh;
  overflow: auto;
}
</style>
