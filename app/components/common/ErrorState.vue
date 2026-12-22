<script setup lang="ts">
import { CircleAlert, RotateCw } from '@lucide/vue'
import type { ApiError } from '~/services/api/client'

defineProps<{ error: ApiError | null, compact?: boolean }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div role="alert" class="flex flex-col items-center justify-center gap-3 text-center" :class="compact ? 'py-6' : 'py-14'">
    <CircleAlert class="size-8 text-destructive" aria-hidden="true" />
    <div class="space-y-1">
      <p class="font-medium">
        {{ error?.status === 403 ? $t('state.forbiddenTitle') : $t('state.errorTitle') }}
      </p>
      <p class="text-sm text-muted-foreground max-w-md">
        {{ error?.status === 403 ? $t('state.forbiddenBody') : $t('state.errorBody') }}
      </p>
    </div>
    <Button v-if="error?.status !== 403" variant="outline" size="sm" @click="$emit('retry')">
      <RotateCw data-icon="inline-start" />
      {{ $t('state.retry') }}
    </Button>
  </div>
</template>
