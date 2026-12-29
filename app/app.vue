<!-- app/app.vue -->
<script setup lang="ts">
useHead({
  title: 'TWD + Nuxt',
  htmlAttrs: { lang: 'en' },
})

if (import.meta.dev) {
  useHead({
    script: [
      { src: '/_nuxt/@id/virtual:twd/init', type: 'module' },
    ],
  })
}
</script>

<template>
  <div class="glow min-h-screen">
    <NuxtRouteAnnouncer />
    <header class="border-b border-line">
      <nav aria-label="Main" class="mx-auto flex max-w-3xl items-center gap-6 px-4 py-4 text-sm font-medium">
        <NuxtLink to="/" class="mr-auto text-base font-bold text-white">
          TWD <span class="text-brand">+</span> Nuxt
        </NuxtLink>
        <NuxtLink to="/" class="hover:text-white" exact-active-class="text-brand">Home</NuxtLink>
        <NuxtLink to="/todos" class="hover:text-white" active-class="text-brand">Todos</NuxtLink>
      </nav>
    </header>
    <NuxtPage />
  </div>
</template>
