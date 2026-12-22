<script setup lang="ts">
import type { TopProductDto } from '#shared/types/dto/analytics'

defineProps<{ items: TopProductDto[], showChange: boolean }>()
const { t } = useI18n()
const { label, text } = useLookups()
const { money, number } = useFormat()
</script>

<template>
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead class="w-8 text-center">#</TableHead>
        <TableHead>{{ t('overview.topProducts.product') }}</TableHead>
        <TableHead class="text-end">{{ t('overview.topProducts.units') }}</TableHead>
        <TableHead class="text-end">{{ t('overview.topProducts.revenue') }}</TableHead>
        <TableHead v-if="showChange" class="text-end">{{ t('overview.topProducts.change') }}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="(p, i) in items" :key="p.productId">
        <TableCell class="text-center text-muted-foreground tabular-nums">{{ number(i + 1) }}</TableCell>
        <TableCell>
          <div class="flex items-center gap-2.5">
            <span class="size-4 shrink-0 rounded-full ring-1 ring-foreground/15" :style="{ backgroundColor: p.colorHex }" aria-hidden="true" />
            <div class="min-w-0">
              <p class="truncate font-medium">{{ text(p.name) }} · {{ text(p.colorway) }}</p>
              <p class="text-xs text-muted-foreground">{{ label('collections', p.collection) }}</p>
            </div>
          </div>
        </TableCell>
        <TableCell class="text-end tabular-nums">{{ number(p.units) }}</TableCell>
        <TableCell class="text-end tabular-nums">{{ money(p.revenue, { decimals: 0 }) }}</TableCell>
        <TableCell v-if="showChange" class="text-end">
          <TrendBadge :change-pct="p.changePct" />
          <span v-if="p.changePct === null" class="text-muted-foreground">—</span>
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
