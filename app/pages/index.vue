<!-- app/pages/index.vue -->
<!-- This is the home route ("/"). Created automatically by file-based routing. -->
<template>
  <main class="mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center">
    <h1 class="text-4xl font-bold tracking-tight text-balance text-white sm:text-6xl">
      Test your Nuxt app <span class="text-brand">while you build it</span>
    </h1>
    <p class="mt-6 max-w-xl text-lg text-pretty text-slate-400">
      A small todo app with server routes and SQLite, and tests that run in the browser next to it.
    </p>
    <div class="mt-10 flex flex-wrap justify-center gap-3">
      <NuxtLink to="/todos" class="btn btn-primary">Open the todo list</NuxtLink>
      <a href="https://twd.dev/" class="btn btn-ghost">Read the TWD docs</a>
    </div>
  </main>
</template>
