<script setup lang="ts">
const { t } = useI18n()
</script>

<template>
  <SidebarProvider>
    <a
      href="#main"
      class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:shadow"
    >
      {{ t('app.skipToContent') }}
    </a>
    <AppSidebar />
    <RealtimeNotifier />
    <SidebarInset class="min-w-0">
      <AppTopbar />
      <main id="main" class="flex-1 px-4 py-6 md:px-6">
        <slot />
      </main>
    </SidebarInset>
  </SidebarProvider>
</template>
