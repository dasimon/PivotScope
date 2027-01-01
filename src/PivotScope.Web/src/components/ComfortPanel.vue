<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FieldVisibility, LevelVisibility } from '../types'

const props = defineProps<{
  fields: FieldVisibility[]
  levels: LevelVisibility[]
  levelField: string
  autoRefresh: boolean
  busy: boolean
}>()

const emit = defineEmits<{
  load: []
  toggleField: [payload: { cubeField: string; visible: boolean }]
  showAll: []
  setAutoRefresh: [enabled: boolean]
  refreshNow: []
  pickLevelField: [cubeField: string]
  setLevels: [payload: { cubeField: string; levels: string[] }]
}>()

const { t } = useI18n()

/** Only hierarchies laid out on the table have displayable levels. */
const laidOutFields = computed(() =>
  props.fields.filter(f => f.area === 'row' || f.area === 'column'),
)

/**
 * Pending selection. We do NOT apply on every checkbox: each application
 * rebuilds the table, and that is what made the feature tedious. Like
 * the dialog box of the original add-in, you tick freely and then
 * apply once.
 */
const draft = ref<Set<string>>(new Set())

watch(
  () => props.levels,
  levels => { draft.value = new Set(levels.filter(l => l.shown).map(l => l.name)) },
  { immediate: true, deep: true },
)

function toggleLevel(name: string, shown: boolean) {
  const next = new Set(draft.value)
  if (shown) next.add(name)
  else next.delete(name)
  draft.value = next
}

const dirty = computed(() => {
  const applied = new Set(props.levels.filter(l => l.shown).map(l => l.name))
  if (applied.size !== draft.value.size) return true
  for (const name of draft.value) if (!applied.has(name)) return true
  return false
})

function applyLevels() {
  emit('setLevels', { cubeField: props.levelField, levels: [...draft.value] })
}

const filter = ref('')

const shown = computed(() => {
  const needle = filter.value.trim().toLowerCase()
  return props.fields.filter(f => !needle || f.caption.toLowerCase().includes(needle))
})

const hiddenCount = computed(() => props.fields.filter(f => !f.shownInFieldList).length)

/**
 * For a checkbox that mirrors Excel's real state: the click is sent as a
 * request, and the box goes back to the known state until the answer comes.
 * Left as clicked, a failed request would leave it showing a state that is
 * not Excel's — Vue does not re-render a property whose value did not change.
 */
function request(event: Event, known: boolean): boolean {
  const box = event.target as HTMLInputElement
  const wanted = box.checked
  box.checked = known
  return wanted
}

/** Laid out and visible. Laid out but hidden stays clickable: showing it again is allowed. */
const locked = (f: FieldVisibility) => !!f.area && f.shownInFieldList

function areaLabel(area: string | null): string {
  return area === 'row' || area === 'column' || area === 'filter' || area === 'data'
    ? t(`areas.${area}`)
    : area ?? ''
}
</script>

<template>
  <section class="section">
    <h2>{{ t('comfort.title') }}</h2>

    <label class="check">
      <input
        type="checkbox"
        :checked="!autoRefresh"
        :disabled="busy"
        @change="$emit('setAutoRefresh', !request($event, !autoRefresh))"
      />
      {{ t('comfort.defer') }}
    </label>
    <p class="muted">{{ t('comfort.deferHint') }}</p>

    <!-- Green only while changes are held back: that is when it is the next step. -->
    <div class="row">
      <button :class="{ secondary: autoRefresh }" :disabled="busy" @click="emit('refreshNow')">
        {{ busy ? t('comfort.refreshing') : t('comfort.refreshNow') }}
      </button>
    </div>
  </section>

  <section class="section">
    <h2>{{ t('comfort.levels') }}</h2>
    <p class="muted">{{ t('comfort.levelsHint') }}</p>

    <p v-if="!laidOutFields.length" class="notice">{{ t('comfort.noHierarchy') }}</p>

    <label v-else>
      {{ t('comfort.hierarchy') }}
      <select
        :value="levelField"
        :disabled="busy"
        @change="emit('pickLevelField', ($event.target as HTMLSelectElement).value)"
      >
        <option value="">{{ t('common.choose') }}</option>
        <option v-for="f in laidOutFields" :key="f.name" :value="f.name">
          {{ f.caption }} ({{ areaLabel(f.area) }})
        </option>
      </select>
    </label>

    <template v-if="laidOutFields.length && levels.length">
      <ul class="checks">
        <li v-for="l in levels" :key="l.name">
          <label class="check">
            <input
              type="checkbox"
              :checked="draft.has(l.name)"
              :disabled="busy"
              @change="toggleLevel(l.name, ($event.target as HTMLInputElement).checked)"
            />
            {{ l.caption }}
          </label>
        </li>
      </ul>

      <div class="row wrap">
        <button :disabled="busy || !dirty || draft.size === 0" @click="applyLevels">
          {{ busy ? t('common.applying') : t('comfort.applyLevels') }}
        </button>
        <span v-if="draft.size === 0" class="muted">{{ t('comfort.keepOneLevel') }}</span>
        <span v-else-if="dirty" class="muted">{{ t('comfort.pendingChanges') }}</span>
      </div>
    </template>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>{{ t('comfort.fieldList') }}</h2>
      <button class="ghost" :disabled="busy" @click="$emit('load')">
        {{ busy ? t('common.loading') : fields.length ? t('common.reload') : t('common.load') }}
      </button>
    </div>

    <p v-if="!fields.length" class="notice">{{ t('comfort.fieldListEmpty') }}</p>

    <template v-else>
      <input v-model="filter" :placeholder="t('comfort.filterFields')" :aria-label="t('comfort.filterFields')" />

      <div class="row">
        <span class="muted" style="flex: 1">
          {{ t('comfort.hiddenCount', { hidden: hiddenCount, total: fields.length }) }}
        </span>
        <button v-if="hiddenCount > 0" class="ghost" :disabled="busy" @click="$emit('showAll')">
          {{ t('comfort.showAll') }}
        </button>
      </div>

      <!-- A field laid out on the table cannot leave the list (the host refuses):
           its box is locked rather than answering with an error. -->
      <ul class="checks">
        <li v-for="f in shown" :key="f.name">
          <label class="check" :title="locked(f) ? t('comfort.laidOutHint') : undefined">
            <input
              type="checkbox"
              :checked="f.shownInFieldList"
              :disabled="busy || locked(f)"
              @change="$emit('toggleField', {
                cubeField: f.name,
                visible: request($event, f.shownInFieldList),
              })"
            />
            <span class="wrap-text">{{ f.caption }} <span v-if="f.area" class="leaf">{{ areaLabel(f.area) }}</span></span>
          </label>
        </li>
      </ul>

      <p class="muted">{{ t('comfort.laidOutHint') }}</p>
    </template>
  </section>
</template>
