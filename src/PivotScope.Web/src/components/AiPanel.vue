<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import MdxEditor from './MdxEditor.vue'
import { call } from '../bridge'
import { codeBlocks, renderMarkdown } from '../markdown'
import type { AiAction, AiStatus, PivotContext } from '../types'

const props = defineProps<{
  context: PivotContext | null
  configured: boolean
  /** Environment variable read for the Anthropic key (a setting; never the key). */
  keyVariable: string
  answer: string | null
  /** The counter makes the same expression sent twice still a new request. */
  seed: { text: string; n: number } | null
  busy: boolean
}>()

const emit = defineEmits<{
  run: [payload: { action: AiAction; mdx: string }]
  cancel: []
  status: [status: AiStatus]
}>()

const { t } = useI18n()

const mdx = ref('')
/** What the editor held before an automatic replacement: nothing typed is lost. */
const previous = ref<string | null>(null)

/** Replaces the editor's text, keeping what it held if it was something else. */
function replaceWith(text: string) {
  const current = mdx.value.trim()
  previous.value = current !== '' && current !== text.trim() ? mdx.value : null
  mdx.value = text
}

// The "Expliquer avec l'IA" button of the "Ce chiffre" tab drops the
// expression to analyse here.
watch(
  () => props.seed,
  value => { if (value) replaceWith(value.text) },
  { immediate: true },
)

function restorePrevious() {
  if (previous.value === null) return
  const text = previous.value
  previous.value = null
  mdx.value = text
}

// Name of the variable read for the Anthropic key: open by itself while no key is found.
const DEFAULT_KEY_VARIABLE = 'ANTHROPIC_API_KEY'
const showKey = ref(false)
const keyName = ref('')
const keyError = ref('')
const keyNote = ref('')
const keySaving = ref(false)
watch(() => props.keyVariable, v => { keyName.value = v }, { immediate: true })
const keyOpen = computed(() => showKey.value || !props.configured)
const keyChanged = computed(() => (keyName.value.trim() || DEFAULT_KEY_VARIABLE) !== props.keyVariable)

function toggleKey() {
  showKey.value = !showKey.value
  keyName.value = props.keyVariable
  keyError.value = ''
  keyNote.value = ''
}

async function saveKey() {
  if (!keyChanged.value || keySaving.value) return
  // Stay open once saved: a key now found would otherwise close the setting before its note shows.
  showKey.value = true
  keySaving.value = true
  keyError.value = ''
  keyNote.value = ''
  try {
    const status = await call<AiStatus>('ai.keyVariable', { name: keyName.value.trim() })
    emit('status', status)
    keyNote.value = t('ai.keySaved', { var: status.keyVariable })
  } catch (e) {
    keyError.value = e instanceof Error ? e.message : String(e)
  } finally {
    keySaving.value = false
  }
}

const actions = computed<{ value: AiAction; label: string; hint: string }[]>(() => [
  { value: 'Expliquer', label: t('ai.explain'), hint: t('ai.explainHint') },
  { value: 'Optimiser', label: t('ai.optimise'), hint: t('ai.optimiseHint') },
  { value: 'AntiPatterns', label: t('ai.antiPatterns'), hint: t('ai.antiPatternsHint') },
  { value: 'Formater', label: t('ai.format'), hint: t('ai.formatHint') },
])

const html = computed(() => (props.answer ? renderMarkdown(props.answer, t('ai.copyCode')) : ''))
const blocks = computed(() => (props.answer ? codeBlocks(props.answer) : []))
const canRun = computed(() => props.configured && !props.busy && mdx.value.trim() !== '')

function useTableQuery() {
  if (props.context?.mdx) replaceWith(props.context.mdx)
}

/**
 * The copy buttons live in the rendered HTML: one delegated listener reads
 * the block index and copies the RAW text of that block, never the escaped HTML.
 */
async function onAnswerClick(event: MouseEvent) {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-code]')
  if (!button) return
  const text = blocks.value[Number(button.dataset.code)]
  if (text === undefined) return
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = t('ai.copied')
    window.setTimeout(() => { button.textContent = t('ai.copyCode') }, 1500)
  } catch {
    // Clipboard refused: the text is still selectable by hand.
  }
}
</script>

<template>
  <section class="section">
    <div class="section-head">
      <h2>{{ t('ai.title') }}</h2>
      <!-- Set once, then left alone: it says which key is read, and opens the setting. -->
      <button
        v-if="configured"
        class="ghost key-toggle"
        :title="`${t('ai.keyReadFrom')} ${keyVariable}`"
        :aria-expanded="keyOpen"
        @click="toggleKey"
      >
        {{ t('ai.keyShort') }} <span class="mono">{{ keyVariable }}</span>
      </button>
    </div>

    <p v-if="!configured" class="notice warn">
      {{ t('ai.notConfigured', { var: keyVariable }) }}
    </p>

    <div v-if="keyOpen" class="stack key">
      <label class="field-label" for="ai-key-variable">{{ t('ai.keyLabel') }}</label>
      <div class="row">
        <input
          id="ai-key-variable"
          v-model="keyName"
          class="mono"
          style="flex: 1; min-width: 0"
          spellcheck="false"
          autocomplete="off"
          :placeholder="DEFAULT_KEY_VARIABLE"
          @keydown.enter="saveKey"
        >
        <button :disabled="!keyChanged || keySaving" @click="saveKey">{{ t('ai.keySave') }}</button>
      </div>
      <small v-if="keyError" class="key-error" role="alert">{{ keyError }}</small>
      <small v-else class="muted">{{ keyNote || t('ai.keyHelp') }}</small>
    </div>

    <template v-if="configured">
      <div class="section-head">
        <span class="field-label" style="flex: 1">{{ t('ai.source') }}</span>
        <button class="secondary" :disabled="!context?.mdx" @click="useTableQuery">
          {{ t('ai.useTableQuery') }}
        </button>
      </div>

      <MdxEditor v-model="mdx" height="200px" />
      <p class="muted">{{ t('ai.contextJoined') }}</p>

      <div v-if="previous !== null" class="row">
        <button class="secondary" @click="restorePrevious">{{ t('ai.restorePrevious') }}</button>
      </div>

      <div class="row wrap">
        <button
          v-for="(a, i) in actions"
          :key="a.value"
          :class="{ secondary: i > 0 }"
          :disabled="!canRun"
          :title="a.hint"
          @click="emit('run', { action: a.value, mdx })"
        >
          {{ a.label }}
        </button>
        <button v-if="busy" class="danger" @click="emit('cancel')">{{ t('common.stop') }}</button>
      </div>

      <p v-if="busy" class="muted" aria-live="polite">{{ t('ai.running') }}</p>

      <!-- eslint-disable-next-line vue/no-v-html -->
      <div v-if="html" class="markdown" aria-live="polite" @click="onAnswerClick" v-html="html" />
    </template>
  </section>
</template>

<style scoped>
.key { gap: 6px; padding: 8px 10px; background: var(--scope-bg-1); border-left: 3px solid var(--scope-line-2); border-radius: 4px; }
.key-toggle { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.key-error { color: var(--scope-danger); }
.markdown { line-height: 1.5; }
.markdown :deep(p),
.markdown :deep(ul),
.markdown :deep(ol),
.markdown :deep(.code),
.markdown :deep(.table) { margin: 0 0 10px; }
.markdown :deep(ul),
.markdown :deep(ol) { padding-left: 18px; }
.markdown :deep(pre) { overflow-x: auto; }
.markdown :deep(code) { font-family: var(--font-mono); }
.markdown :deep(h3),
.markdown :deep(h4) { color: var(--text); font-size: 12.5px; margin: 12px 0 4px; }
.markdown :deep(.code) { position: relative; }
.markdown :deep(.copy) { position: absolute; top: 4px; right: 4px; padding: 1px 8px; }
.markdown :deep(.table) { overflow-x: auto; }
.markdown :deep(table) { border-collapse: collapse; }
.markdown :deep(th),
.markdown :deep(td) { border: 1px solid var(--border); padding: 3px 6px; text-align: left; }
</style>
