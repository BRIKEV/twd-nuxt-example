// server/api/todos/[id].patch.ts
// PATCH /api/todos/:id — update a todo from a { title, done, assignee } body.
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid id' })
  }

  const body = await readBody<{ title?: unknown; done?: unknown; assignee?: unknown }>(event)
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  if (!title) {
    throw createError({ statusCode: 400, statusMessage: 'Title is required' })
  }
  if (typeof body.done !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Done must be true or false' })
  }
  const { assignee } = body
  if (assignee !== null && (typeof assignee !== 'string' || !TEAM.includes(assignee))) {
    throw createError({ statusCode: 400, statusMessage: 'Unknown assignee' })
  }

  const todo = updateTodo(id, { title, done: body.done, assignee })
  if (!todo) {
    throw createError({ statusCode: 404, statusMessage: 'Todo not found' })
  }
  return todo
})
