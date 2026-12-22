<script setup lang="ts">
// Live / paused switch for realtime updates (the choice is kept across reloads).
const { t } = useI18n()
const { isLive, toggle } = useRealtime()
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button
        variant="ghost"
        size="sm"
        :aria-pressed="isLive"
        :class="isLive ? 'text-foreground' : 'text-muted-foreground'"
        data-testid="live-toggle"
        @click="toggle"
      >
        <span class="relative flex size-2" aria-hidden="true">
          <span v-if="isLive" class="absolute inline-flex size-full rounded-full bg-success opacity-75 motion-safe:animate-ping" />
          <span class="relative inline-flex size-2 rounded-full" :class="isLive ? 'bg-success' : 'bg-muted-foreground/50'" />
        </span>
        <span class="hidden sm:inline">{{ isLive ? t('topbar.live') : t('topbar.paused') }}</span>
        <span class="sr-only sm:hidden">{{ t('topbar.liveUpdates') }}</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ isLive ? t('topbar.pauseLive') : t('topbar.resumeLive') }}</TooltipContent>
  </Tooltip>
</template>
