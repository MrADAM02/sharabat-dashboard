<script setup lang="ts">
// Placeholder until M6 (simulated real-time). Shown in its paused state.
const { t } = useI18n()
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button variant="ghost" size="sm" aria-disabled="true" class="cursor-default text-muted-foreground">
        <span class="size-2 rounded-full bg-muted-foreground/50" aria-hidden="true" />
        <span class="hidden sm:inline">{{ t('topbar.paused') }}</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ t('topbar.liveSoon') }}</TooltipContent>
  </Tooltip>
</template>
