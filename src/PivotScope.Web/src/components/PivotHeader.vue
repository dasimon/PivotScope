<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AboutPanel from './AboutPanel.vue'
import ScopeMark from './ScopeMark.vue'
import { currentLocale, setLocale, type Locale } from '../i18n'
import { describeDiagnostic } from '../diagnostic'
import { update } from '../update'
import type { PivotContext } from '../types'

const props = defineProps<{ context: PivotContext | null; busy: boolean }>()
defineEmits<{ refresh: [] }>()

const { t } = useI18n()

/** Folded by default: it matters when you look for it, not while you work. */
const showAbout = ref(false)

/** A cube in reach: an OLAP PivotTable whose connection could be read. */
const connected = computed(
  () => !!props.context && props.context.hasPivot && props.context.isOlap && !props.context.diagnosticCode,
)

function onLocaleChange(event: Event) {
  setLocale((event.target as HTMLSelectElement).value as Locale)
}
</script>

<template>
  <!-- Permanent header: visible from every tab, so you always know
       what you are acting on. -->
  <header class="pivot-header">
    <div class="bar" :class="{ 'has-update': update.status?.available }">
      <span class="wordmark"><ScopeMark :state="connected ? 'cube' : 'off'" /><b>PivotScope</b></span>
      <span style="flex: 1" />

      <!-- A newer release: opens About, where it is downloaded and verified. -->
      <button
        v-if="update.status?.available"
        class="update-pill"
        :title="t('update.pillTitle')"
        @click="showAbout = true"
      >
        {{ update.status.available.version }}
      </button>

      <select
        class="locale"
        :value="currentLocale()"
        :title="t('app.language')"
        @change="onLocaleChange"
      >
        <option value="fr">FR</option>
        <option value="en">EN</option>
      </select>

      <!-- An icon: the pane follows the PivotTable by itself, this is the spare wheel,
           and its label pushed "About" out of a 300 px pane. -->
      <button
        class="ghost icon"
        :disabled="busy"
        :title="t('common.refresh')"
        :aria-label="t('common.refresh')"
        @click="$emit('refresh')"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M13 8a5 5 0 1 1-1.5-3.6M13 2v3h-3" />
        </svg>
      </button>

      <button
        class="ghost icon"
        :title="t('about.title')"
        :aria-label="t('about.title')"
        :aria-expanded="showAbout"
        @click="showAbout = !showAbout"
      >
        ?
      </button>
    </div>

    <AboutPanel v-if="showAbout" />

    <p v-if="!context" class="muted">{{ t('header.readingContext') }}</p>

    <!-- Short here: the tab below says what to do about it. -->
    <p v-else-if="!context.hasPivot || !context.isOlap" class="muted">
      {{ t('header.noTarget') }}
    </p>

    <!-- OLAP table whose connection could not be read: say it, rather than
         show dashes that look like an empty but valid state. -->
    <p v-else-if="context.diagnosticCode" class="notice warn">
      {{ describeDiagnostic(context, t) }}
    </p>

    <!-- The target, one line like CubeScope's capsule: server › catalog › cube. -->
    <div v-else class="target" :title="t('header.title')">
      <span class="mono">{{ context.server ?? '—' }}</span>
      <span class="target-sep">›</span>
      <span>{{ context.catalog ?? '—' }}</span>
      <span class="target-sep">›</span>
      <b>{{ context.cube ?? '—' }}</b>
      <span class="target-meta">{{ t('header.fieldsCount', { n: context.fields.length }) }}</span>
    </div>
  </header>
</template>

<style scoped>
.pivot-header {
  padding: 8px 12px 10px;
  border-bottom: 1px solid var(--scope-line);
  background: var(--scope-bg-1);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bar {
  display: flex;
  align-items: center;
  gap: 6px;
}
.icon {
  width: 28px;
  padding: 0;
}
.icon svg {
  display: block;
  margin: auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* Excel already titles the pane: the name gives way to the update on a narrow one. */
@media (max-width: 340px) {
  .has-update .wordmark b {
    display: none;
  }
}
.wordmark {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14.5px;
  letter-spacing: -0.01em;
  font-variation-settings:
    'CASL' 0.35,
    'wght' 560;
}
.wordmark b {
  font-weight: inherit;
}
.locale {
  width: auto;
  min-height: 26px;
  padding: 2px 4px;
  font-size: 12px;
}
.update-pill {
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--scope-face-right);
  border-radius: 11px;
  background: var(--scope-face-glow);
  color: var(--scope-face-top);
  font-size: 11.5px;
  font-weight: 600;
  font-variation-settings: 'MONO' 1;
}
.update-pill:hover {
  background: rgba(52, 211, 153, 0.24);
}
.target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 6px;
  min-height: 28px;
  padding: 3px 10px;
  border: 1px solid var(--scope-line-2);
  border-radius: 6px;
  background: var(--scope-bg);
  font-size: 12.5px;
  overflow-wrap: anywhere;
}
.target-sep {
  color: var(--scope-text-3);
}
.target b {
  font-weight: 560;
}
.target-meta {
  margin-left: auto;
  color: var(--scope-text-2);
  font-size: 11.5px;
}
</style>
