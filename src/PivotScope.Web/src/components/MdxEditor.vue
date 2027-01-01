<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { monaco } from '../monaco-mdx'
import { registerMdxCompletion } from '../mdx-completion'

const props = withDefaults(
  defineProps<{ modelValue: string; readonly?: boolean; height?: string }>(),
  { readonly: false, height: '220px' },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  run: []
}>()

const host = ref<HTMLDivElement | null>(null)
let editor: monaco.editor.IStandaloneCodeEditor | null = null

onMounted(() => {
  if (!host.value) return
  registerMdxCompletion()

  editor = monaco.editor.create(host.value, {
    value: props.modelValue,
    language: 'mdx',
    // The theme defined with the Monarch grammar: 'vs-dark' left the
    // [identifiers] and the functions uncoloured.
    theme: 'cubescope-dark',
    // The editors are short and their container clips: without this the
    // suggestion list and the hovers are cut off.
    fixedOverflowWidgets: true,
    readOnly: props.readonly,
    automaticLayout: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    fontSize: 12,
    fontFamily: 'Consolas, "Cascadia Mono", monospace',
    lineNumbers: 'on',
    // Three digits are plenty here, and the default gutter eats a narrow pane.
    lineNumbersMinChars: 3,
    lineDecorationsWidth: 6,
    wordWrap: 'on',
    tabSize: 2,
  })

  editor.onDidChangeModelContent(() => {
    const value = editor?.getValue() ?? ''
    if (value !== props.modelValue) emit('update:modelValue', value)
  })

  // F5 and Ctrl+Enter: the two shortcuts an SSAS developer has in muscle
  // memory, one from SSMS, the other from everywhere else.
  // addAction, never addCommand: the latter registers on the ONE keybinding
  // service shared by every editor, without condition. The pane mounts several,
  // the last one won, and F5 in the query editor ran nothing.
  editor.addAction({
    id: 'pivotscope.run',
    label: 'Run',
    keybindings: [monaco.KeyCode.F5, monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
    run: () => emit('run'),
  })
})

watch(
  () => props.modelValue,
  value => {
    if (editor && editor.getValue() !== value) editor.setValue(value)
  },
)

onBeforeUnmount(() => {
  // Without this, every reopening of the pane leaves an editor behind.
  editor?.dispose()
  editor = null
})
</script>

<template>
  <div ref="host" class="mdx-editor" :style="{ height }" />
</template>

<style scoped>
.mdx-editor {
  border: 1px solid var(--border);
  border-radius: 4px;
  overflow: hidden;
}
.mdx-editor:focus-within {
  border-color: var(--scope-face-right);
}
</style>
