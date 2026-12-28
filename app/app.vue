<!-- app/app.vue -->
<script setup lang="ts">
if (import.meta.dev) {
  useHead({
    script: [
      { src: '/_nuxt/@id/virtual:twd/init', type: 'module' },
    ],
  })
}
</script>

<template>
  <div>
    <NuxtRouteAnnouncer />
    <NuxtPage />
  </div>
</template>
