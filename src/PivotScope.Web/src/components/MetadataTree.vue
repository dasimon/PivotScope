<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CubeMeta } from '../types'

const props = defineProps<{ meta: CubeMeta | null; busy: boolean }>()
defineEmits<{ load: [] }>()

const { t } = useI18n()
const filter = ref('')

const matches = (text: string) =>
  text.toLowerCase().includes(filter.value.trim().toLowerCase())

const dimensions = computed(() =>
  (props.meta?.dimensions ?? [])
    .map(d => ({
      ...d,
      hierarchies: d.hierarchies.filter(
        h => !filter.value || matches(h.name) || matches(d.name),
      ),
    }))
    .filter(d => d.hierarchies.length > 0),
)

const folders = computed(() =>
  (props.meta?.measureFolders ?? [])
    .map(f => ({
      ...f,
      measures: f.measures.filter(m => !filter.value || matches(m.name)),
    }))
    .filter(f => f.measures.length > 0),
)
</script>

<template>
  <div class="stack">
    <p v-if="!meta" class="notice">
      {{ t('metadata.notLoaded') }}
      <br><button class="secondary" :disabled="busy" @click="$emit('load')">
        {{ busy ? t('common.loading') : t('common.load') }}
      </button>
    </p>

    <template v-else>
      <div class="row">
        <input v-model="filter" :placeholder="t('metadata.filter')" :aria-label="t('metadata.filter')" />
        <button class="ghost" :disabled="busy" @click="$emit('load')">
          {{ busy ? t('common.loading') : t('common.reload') }}
        </button>
      </div>

      <details open>
        <summary>{{ t('metadata.measures', { count: folders.length }) }}</summary>
        <ul class="tree">
          <li v-for="f in folders" :key="f.folder">
            <details>
              <summary>
                {{ f.folder || t('metadata.root') }} <span class="leaf">{{ f.measures.length }}</span>
              </summary>
              <ul class="tree">
                <li v-for="m in f.measures" :key="m.uniqueName">
                  {{ m.name }}
                  <div class="leaf">{{ m.uniqueName }}</div>
                </li>
              </ul>
            </details>
          </li>
        </ul>
      </details>

      <details open>
        <summary>{{ t('metadata.dimensions', { count: dimensions.length }) }}</summary>
        <ul class="tree">
          <li v-for="d in dimensions" :key="d.uniqueName">
            <details>
              <summary>{{ d.name }}</summary>
              <ul class="tree">
                <li v-for="h in d.hierarchies" :key="h.uniqueName">
                  <details>
                    <summary>{{ h.name }}</summary>
                    <ul class="tree">
                      <li v-for="l in h.levels" :key="l.uniqueName">
                        {{ l.name }}
                        <div class="leaf">{{ l.uniqueName }}</div>
                      </li>
                    </ul>
                  </details>
                </li>
              </ul>
            </details>
          </li>
        </ul>
      </details>
    </template>
  </div>
</template>
