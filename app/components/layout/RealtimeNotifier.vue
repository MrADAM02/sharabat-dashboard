<script setup lang="ts">
// Toasts for live events, on every page: large orders and stock alerts. Events held back while the
// tab was hidden arrive batched and don't toast. stock.low never reaches users without
// inventory.read (the realtime store drops it), but the check here keeps the rule visible.
import { notify } from '~/lib/notify'

const LARGE_ORDER_SAR = 300

const { t } = useI18n()
const { can } = useCan()
const { on } = useRealtime()
const message = useActivityText()

on('order.created', (e, { batched }) => {
  if (!batched && e.data.total >= LARGE_ORDER_SAR) notify.message(t('realtime.largeOrder'), { description: message(e) })
})
on('stock.low', (e, { batched }) => {
  if (batched || !can('inventory.read')) return
  if (e.data.status === 'out') notify.error(t('realtime.stockAlert'), { description: message(e) })
  else notify.warning(t('realtime.stockAlert'), { description: message(e) })
})
</script>

<template>
  <span hidden />
</template>
