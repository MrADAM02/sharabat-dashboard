// One sentence per realtime event, shared by the activity feed and the live toasts.
import type { RealtimeEvent } from '#shared/types/realtime'

export function useActivityText() {
  const { t } = useI18n()
  const { data: lookups, label, text } = useLookups()
  const { money, number } = useFormat()

  const warehouse = (id: string) => {
    const w = lookups.value?.warehouses.find(x => x.id === id)
    return w ? text(w.name) : id
  }

  return function message(e: RealtimeEvent): string {
    switch (e.type) {
      case 'order.created':
        return t('activity.orderCreated', { number: e.data.number, city: label('cities', e.data.city), total: money(e.data.total) })
      case 'order.shipped':
        return t('activity.orderShipped', { number: e.data.number, city: label('cities', e.data.city), carrier: e.data.carrier })
      case 'stock.low':
        return t(e.data.status === 'out' ? 'activity.stockOut' : 'activity.stockLow', {
          product: text(e.data.productName),
          variant: `${label('sizes', e.data.size)} · ${label('packTypes', e.data.packType)}`,
          warehouse: warehouse(e.data.warehouseId),
          count: number(Math.max(0, e.data.available)),
        })
    }
  }
}
