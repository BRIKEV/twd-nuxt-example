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

// The tab lives in the URL, so a filtered list can be shared or reloaded.
const route = useRoute()
const tabs = [
  { status: 'all', label: 'All' },
  { status: 'active', label: 'Active' },
  { status: 'done', label: 'Done' },
] as const
type Status = (typeof tabs)[number]['status']

const status = computed<Status>(() => tabs.find((tab) => tab.status === route.query.status)?.status ?? 'all')
const search = ref('')

// The counts follow the search, so every tab says how many matches it has.
const matches = computed(() => {
  const text = search.value.trim().toLowerCase()
  const found = (todos.value ?? []).filter((todo) => todo.title.toLowerCase().includes(text))
  return {
    all: found,
    active: found.filter((todo) => !todo.done),
    done: found.filter((todo) => todo.done),
  }
})
const visible = computed(() => matches.value[status.value])

function selectTab(next: Status) {
  return navigateTo({ query: { ...route.query, status: next === 'all' ? undefined : next } }, { replace: true })
}

const tabList = useTemplateRef('tabList')
async function moveTab(step: number) {
  const index = tabs.findIndex((tab) => tab.status === status.value)
  await selectTab(tabs[(index + step + tabs.length) % tabs.length]!.status)
  tabList.value?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus()
}

const selectedId = ref<number>()
const selected = computed(() => todos.value?.find((todo) => todo.id === selectedId.value))

async function saveTodo(id: number, changes: { title: string; done: boolean; assignee: string | null }) {
  await $fetch(`/api/todos/${id}`, { method: 'PATCH', body: changes })
  await refresh()
}

function deleteTodo(id: number) {
  return withError(async () => {
    await $fetch(`/api/todos/${id}`, { method: 'DELETE' })
    await refresh()
  })
}
</script>

<template>
  <main class="mx-auto max-w-5xl px-4 py-12">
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

    <div v-else class="mt-8 grid items-start gap-6" :class="{ 'lg:grid-cols-[1fr_22rem]': selected }">
      <section aria-label="Todo list" class="min-w-0">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line">
          <div
            ref="tabList"
            role="tablist"
            aria-label="Status"
            class="flex gap-1"
            @keydown.right.prevent="moveTab(1)"
            @keydown.left.prevent="moveTab(-1)"
          >
            <button
              v-for="tab in tabs"
              :id="`tab-${tab.status}`"
              :key="tab.status"
              role="tab"
              aria-controls="todo-panel"
              :aria-selected="status === tab.status"
              :tabindex="status === tab.status ? 0 : -1"
              class="-mb-px flex cursor-pointer items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold transition-colors"
              :class="status === tab.status ? 'border-brand text-white' : 'border-transparent text-slate-400 hover:text-white'"
              @click="selectTab(tab.status)"
            >
              {{ tab.label }}
              <span
                class="min-w-6 rounded-full px-2 py-0.5 text-center text-xs tabular-nums"
                :class="status === tab.status ? 'bg-brand/15 text-brand' : 'bg-slate-700/60 text-slate-200'"
              >{{ matches[tab.status].length }}</span>
            </button>
          </div>
          <input v-model="search" type="search" aria-label="Search todos" placeholder="Search" class="field mb-2 sm:w-56">
        </div>

        <!-- List -->
        <div id="todo-panel" role="tabpanel" :aria-labelledby="`tab-${status}`" class="mt-4">
          <ul v-if="visible.length" aria-label="Todos" class="divide-y divide-line overflow-hidden rounded-lg border border-line bg-panel">
            <li
              v-for="todo in visible"
              :key="todo.id"
              class="flex items-center gap-3 px-4 py-3"
              :class="{ 'bg-brand/5 shadow-[inset_3px_0_0_var(--color-brand)]': todo.id === selectedId }"
            >
              <button
                class="min-w-0 flex-1 cursor-pointer rounded text-left break-words hover:underline"
                :class="todo.done ? 'text-slate-400 line-through' : 'text-white'"
                :aria-label="`Open ${todo.title}`"
                @click="selectedId = todo.id"
              >
                {{ todo.title }}
              </button>
              <span class="text-sm text-slate-400">{{ todo.assignee ?? 'Unassigned' }}</span>
              <span
                class="w-16 rounded-full px-2.5 py-0.5 text-center text-xs font-medium"
                :class="todo.done ? 'bg-brand/15 text-brand' : 'bg-slate-700/60 text-slate-200'"
              >
                {{ todo.done ? 'Done' : 'Active' }}
              </span>
              <button :aria-label="`Delete ${todo.title}`" class="cursor-pointer rounded px-2 py-1 text-sm text-slate-400 hover:text-red-300" @click="deleteTodo(todo.id)">
                Delete
              </button>
            </li>
          </ul>
          <p v-else class="rounded-lg border border-dashed border-slate-700 py-12 text-center text-slate-400">
            {{ search.trim() ? `No todos match "${search.trim()}" here.` : 'No todos here.' }}
          </p>
        </div>
      </section>

      <TodoDetails
        v-if="selected"
        :key="selected.id"
        :todo="selected"
        :save="saveTodo"
        @close="selectedId = undefined"
      />
    </div>
  </main>
</template>
