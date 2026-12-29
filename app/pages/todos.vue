<!-- app/pages/todos.vue -->
<!-- Todo list backed by SQLite. Reads with useFetch, mutates with $fetch. -->
<script setup lang="ts">
// useFetch infers Todo[] from the /api/todos route handler — no manual typing.
const { data: todos, error: loadError, refresh, pending } = await useFetch('/api/todos')

const newTitle = ref('')
const saving = ref(false)
const error = ref('')

async function withError(fn: () => Promise<void>) {
  error.value = ''
  try {
    await fn()
  } catch (e: any) {
    error.value = e?.data?.message ?? 'Something went wrong'
  }
}

function addTodo() {
  const title = newTitle.value.trim()
  if (!title) return
  return withError(async () => {
    saving.value = true
    try {
      await $fetch('/api/todos', { method: 'POST', body: { title } })
      newTitle.value = ''
      await refresh()
    } finally {
      saving.value = false
    }
  })
}

function deleteTodo(id: number) {
  return withError(async () => {
    await $fetch(`/api/todos/${id}`, { method: 'DELETE' })
    await refresh()
  })
}
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-12">
    <h1 class="text-3xl font-bold tracking-tight text-white">Todos</h1>
    <p class="mt-2 text-slate-400">Saved in SQLite, so they are still here after a reload.</p>

    <!-- Add form -->
    <form class="mt-8 flex gap-2" @submit.prevent="addTodo">
      <input
        v-model="newTitle"
        aria-label="New todo"
        placeholder="What needs doing?"
        class="field"
      >
      <button type="submit" :disabled="saving" class="btn btn-primary">
        {{ saving ? 'Adding…' : 'Add' }}
      </button>
    </form>

    <p v-if="error" role="alert" class="alert mt-4">{{ error }}</p>

    <div v-if="loadError" role="alert" class="alert mt-6 flex items-center justify-between gap-4">
      Could not load the todos.
      <button class="btn btn-ghost" :disabled="pending" @click="refresh()">Try again</button>
    </div>

    <p v-else-if="todos?.length === 0" class="mt-6 rounded-lg border border-dashed border-slate-700 py-12 text-center text-slate-400">
      Nothing here yet. Add your first todo above.
    </p>

    <!-- List -->
    <ul v-else aria-label="Todos" class="mt-6 divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
      <li v-for="todo in todos" :key="todo.id" class="flex items-center gap-3 px-4 py-3">
        <span class="min-w-0 flex-1 break-words" :class="todo.done ? 'text-slate-400 line-through' : 'text-white'">
          {{ todo.title }}
        </span>
        <span
          class="rounded-full px-2.5 py-0.5 text-xs font-medium"
          :class="todo.done ? 'bg-brand/15 text-brand' : 'bg-slate-700/60 text-slate-200'"
        >
          {{ todo.done ? 'Done' : 'Active' }}
        </span>
        <button :aria-label="`Delete ${todo.title}`" class="cursor-pointer rounded px-2 py-1 text-sm text-slate-400 hover:text-red-300" @click="deleteTodo(todo.id)">
          Delete
        </button>
      </li>
    </ul>
  </main>
</template>
