<!-- app/components/TodoDetails.vue -->
<!-- Side panel with the form to edit one todo. The page does the request, so a rejected `save` means that it failed. -->
<script setup lang="ts">
interface Changes {
  title: string
  done: boolean
  assignee: string | null
}

const props = defineProps<{
  todo: Changes & { id: number; createdAt: string }
  save: (id: number, changes: Changes) => Promise<void>
}>()
const emit = defineEmits<{ close: [] }>()

const form = reactive({
  title: props.todo.title,
  done: props.todo.done,
  assignee: props.todo.assignee,
})
const state = ref<'idle' | 'saving' | 'saved'>('idle')
const titleError = ref('')
const error = ref('')

const heading = useTemplateRef('heading')
const titleInput = useTemplateRef('titleInput')
onMounted(() => heading.value?.focus())

// "Saved" is about the last save, so it goes away with the next change.
watch(form, () => {
  state.value = 'idle'
  if (form.title.trim()) titleError.value = ''
})

async function submit() {
  error.value = ''
  const title = form.title.trim()
  if (!title) {
    titleError.value = 'Enter a title.'
    titleInput.value?.focus()
    return
  }
  state.value = 'saving'
  try {
    await props.save(props.todo.id, { title, done: form.done, assignee: form.assignee })
    state.value = 'saved'
  } catch (e: any) {
    state.value = 'idle'
    error.value = `Could not save the changes. ${e?.data?.message ?? 'Try again.'}`
  }
}
</script>

<template>
  <aside
    aria-labelledby="details-heading"
    class="rounded-lg border border-line bg-panel p-5"
    @keydown.esc="emit('close')"
  >
    <div class="flex items-start justify-between gap-4">
      <div>
        <h2 id="details-heading" ref="heading" tabindex="-1" class="text-lg font-bold text-white outline-none">Details</h2>
        <p class="text-sm text-slate-400">Created {{ todo.createdAt.slice(0, 10) }}</p>
      </div>
      <button class="cursor-pointer rounded px-2 py-1 text-sm text-slate-400 hover:text-white" @click="emit('close')">Close</button>
    </div>

    <form class="mt-5 space-y-5" novalidate @submit.prevent="submit">
      <div>
        <label for="details-title" class="text-sm font-medium text-slate-200">Title</label>
        <input
          id="details-title"
          ref="titleInput"
          v-model="form.title"
          class="field mt-1.5"
          :class="{ 'border-red-400': titleError }"
          :aria-invalid="Boolean(titleError)"
          :aria-describedby="titleError ? 'details-title-error' : undefined"
        >
        <p v-if="titleError" id="details-title-error" class="mt-1.5 text-sm text-red-300">{{ titleError }}</p>
      </div>

      <fieldset>
        <legend class="text-sm font-medium text-slate-200">Status</legend>
        <div class="mt-1.5 grid grid-cols-2 gap-1 rounded-md border border-slate-600 p-1">
          <label
            v-for="option in [{ label: 'Active', done: false }, { label: 'Done', done: true }]"
            :key="option.label"
            class="cursor-pointer rounded py-1.5 text-center text-sm font-semibold text-slate-300 transition-colors has-checked:bg-brand has-checked:text-night has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
          >
            <input v-model="form.done" type="radio" name="done" :value="option.done" class="sr-only">
            {{ option.label }}
          </label>
        </div>
      </fieldset>

      <div>
        <label for="details-assignee" class="text-sm font-medium text-slate-200">Assignee</label>
        <select id="details-assignee" v-model="form.assignee" class="field mt-1.5">
          <option :value="null">Unassigned</option>
          <option v-for="name in TEAM" :key="name" :value="name">{{ name }}</option>
        </select>
      </div>

      <p v-if="error" role="alert" class="alert">{{ error }}</p>

      <div class="flex items-center gap-3">
        <button type="submit" class="btn btn-primary" :disabled="state === 'saving'">
          {{ state === 'saving' ? 'Saving…' : 'Save changes' }}
        </button>
        <p role="status" class="text-sm font-medium text-brand">{{ state === 'saved' ? 'Saved' : '' }}</p>
      </div>
    </form>
  </aside>
</template>
