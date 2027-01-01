<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import MdxEditor from './MdxEditor.vue'
import DependencyTree from './DependencyTree.vue'
import { describeDiagnostic } from '../diagnostic'
import type { CellProvenance, PivotContext } from '../types'

defineProps<{
  context: PivotContext | null
  provenance: CellProvenance | null
  busy: boolean
}>()

const { t } = useI18n()

defineEmits<{
  describe: []
  explain: [expression: string]
}>()
</script>

<template>
  <p v-if="!context?.isOlap" class="notice">
    {{ describeDiagnostic(context, t) }}
  </p>

  <section v-else class="section">
    <div class="section-head">
      <h2>{{ t('provenance.title') }}</h2>
      <!-- The tab follows the cursor by itself: this only asks again. -->
      <button :class="{ secondary: provenance }" :disabled="busy" @click="$emit('describe')">
        {{ busy ? t('common.reading') : t('provenance.analyse') }}
      </button>
    </div>

    <p v-if="!provenance" class="notice">{{ t('provenance.intro') }}</p>

    <!-- Read from top to bottom: the figure, where it sits, what computes it,
         and what that is made of in turn. -->
    <template v-else>
      <div class="figure">
        <p v-if="provenance.measure" class="measure mono">{{ provenance.measure }}</p>
        <ul v-if="provenance.coordinates.length" class="coordinates" :aria-label="t('provenance.context')">
          <li v-for="c in provenance.coordinates" :key="c" class="leaf">{{ c }}</li>
        </ul>
        <!-- The same facts as one MDX tuple, to paste elsewhere. -->
        <details :open="!provenance.measure">
          <summary class="field-label">{{ t('provenance.coordinates') }}</summary>
          <pre>{{ provenance.tuple }}</pre>
        </details>
      </div>

      <!-- A physical measure or an unreadable script are not errors:
           grey, not red. -->
      <p v-if="provenance.note" class="notice">{{ provenance.note }}</p>

      <div v-if="provenance.expression" class="field">
        <div class="section-head">
          <span class="field-label" style="flex: 1">
            {{ provenance.startLine
              ? t('provenance.expressionAtLine', { line: provenance.startLine })
              : t('provenance.expression') }}
          </span>
          <button class="secondary" @click="$emit('explain', provenance.expression)">
            {{ t('provenance.explainWithAi') }}
          </button>
        </div>
        <MdxEditor
          :model-value="provenance.expression"
          readonly
          height="150px"
          @update:model-value="() => {}"
        />
      </div>

      <template v-if="provenance.dependencies">
        <div class="field">
          <span class="field-label">{{ t('provenance.uses') }}</span>
          <ul class="chain">
            <DependencyTree :node="provenance.dependencies.root" />
          </ul>
        </div>

        <div v-if="provenance.dependencies.usedBy.length" class="field">
          <span class="field-label">
            {{ t('provenance.usedBy', { count: provenance.dependencies.usedBy.length }) }}
          </span>
          <div class="chips">
            <span v-for="u in provenance.dependencies.usedBy" :key="u" class="chip">{{ u }}</span>
          </div>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
.figure {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* The subject of the whole tab: the one line set larger than the rest. */
.measure {
  font-size: 16px;
  font-weight: 560;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.coordinates,
.chain {
  list-style: none;
  margin: 0;
  padding: 0;
}
.figure pre {
  margin-top: 4px;
}
</style>
