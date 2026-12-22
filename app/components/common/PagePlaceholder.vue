<script setup lang="ts">
import { ConstructionIcon } from '@lucide/vue'

defineProps<{ milestone: number }>()
const { t } = useI18n()
</script>

<template>
  <Card>
    <CardContent class="flex items-center gap-4 py-2">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
        <ConstructionIcon class="size-5" aria-hidden="true" />
      </span>
      <div>
        <p class="font-medium">{{ t('placeholder.title') }}</p>
        <p class="text-sm text-muted-foreground">{{ t('placeholder.body', { milestone }) }}</p>
      </div>
    </CardContent>
  </Card>
</template>
