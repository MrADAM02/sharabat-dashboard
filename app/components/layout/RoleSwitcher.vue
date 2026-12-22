<script setup lang="ts">
// Placeholder until M5 (demo login + role switching). Shows the default demo role.
import { UserRoundIcon } from '@lucide/vue'

const { t } = useI18n()
</script>

<template>
  <Tooltip>
    <TooltipTrigger as-child>
      <Button variant="outline" size="sm" aria-disabled="true" class="cursor-default">
        <UserRoundIcon />
        <span class="hidden sm:inline">{{ t('roles.admin') }}</span>
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ t('roles.switchSoon') }}</TooltipContent>
  </Tooltip>
</template>
