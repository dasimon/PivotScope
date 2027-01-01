<script setup lang="ts">
// Recursive component: a dependency node and its children.
// CubeScope already cuts cycles at depth 8 on the server side, so we do not
// guard again here — but we show the kind of each node, which tells right
// away whether the trail goes on (calculated member) or stops (physical measure).
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DependencyNode } from '../types'

const props = defineProps<{ node: DependencyNode }>()

const { t } = useI18n()

const kindKeys: Record<string, string> = {
  CalculatedMember: 'provenance.kindCalculatedMember',
  NamedSet: 'provenance.kindNamedSet',
  Measure: 'provenance.kindMeasure',
  Hierarchy: 'provenance.kindHierarchy',
}

const kindLabel = (kind: string) => (kindKeys[kind] ? t(kindKeys[kind]) : kind)

/** Written in the cube's script: it has an expression of its own to follow. */
const calculated = computed(() => props.node.kind === 'CalculatedMember' || props.node.kind === 'NamedSet')
</script>

<template>
  <li class="dep">
    <details v-if="node.dependencies.length" :open="node.dependencies.length <= 6">
      <summary class="dep-line dep-toggle">
        <span class="dep-mark" :class="{ calculated }" />
        <span class="dep-name"><span class="mono">{{ node.name }}</span> <span class="kind">{{ kindLabel(node.kind) }}</span></span>
      </summary>
      <ul class="dep-children">
        <DependencyTree v-for="d in node.dependencies" :key="d.name" :node="d" />
      </ul>
    </details>

    <!-- No <details> around a leaf: without a summary the browser writes its
         own ("Details") and hides the name. -->
    <div v-else class="dep-line">
      <span class="dep-mark" :class="{ calculated }" />
      <span class="dep-name"><span class="mono">{{ node.name }}</span> <span class="kind">{{ kindLabel(node.kind) }}</span></span>
    </div>
  </li>
</template>

<style scoped>
.dep {
  list-style: none;
}
.dep-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 24px;
  list-style: none;
}
.dep-name {
  min-width: 0;
  overflow-wrap: anywhere;
}
.kind {
  color: var(--scope-text-2);
  font-size: 11.5px;
}
/* The cube's top face seen flat. Full: calculated, the trail goes on. Outlined: read
   from the cube as is, the trail ends here. */
.dep-mark {
  flex: none;
  width: 8px;
  height: 8px;
  margin: 0 2px;
  transform: rotate(45deg);
  border: 1.5px solid var(--scope-text-2);
}
.dep-mark.calculated {
  border-color: var(--scope-face-top);
  background: var(--scope-face-top);
}
/* The rail starts under the parent's mark and links it to what it is made of. */
.dep-children {
  margin: 0 0 0 5px;
  padding: 0 0 0 13px;
  border-left: 1px solid var(--scope-line-2);
}
</style>
