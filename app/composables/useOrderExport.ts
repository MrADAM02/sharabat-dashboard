// Orders export: CSV (UTF-8 BOM so Excel shows Arabic) or XLSX (write-excel-file, loaded on demand).
// Uses /api/orders/export, so it gets exactly the current filters and sort, redacted by the server.
import type { OrderListItemDto } from '#shared/types/dto/orders'
import type { FilterSpec } from '#shared/types/filter-spec'
import { RIYADH_OFFSET_MS } from '#shared/utils/riyadh-time'
import { ordersApi } from '~/services/api/orders'

type Cell = string | number | Date | null

interface ExportColumn {
  header: string
  value: (o: OrderListItemDto) => Cell
  width: number
}

/** Riyadh wall-clock time as a Date whose UTC fields are the local time (spreadsheets have no time zones). */
function riyadhWallClock(iso: string): Date {
  return new Date(Date.parse(iso) + RIYADH_OFFSET_MS)
}

/** Neutralises spreadsheet formulas in user-entered text (CSV injection). */
function safeText(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

function csvField(value: Cell): string {
  if (value === null) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 16).replace('T', ' ')
  if (typeof value === 'number') return String(value)
  const text = safeText(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function useOrderExport() {
  const { t, locale } = useI18n()
  const { label } = useLookups()
  const busy = ref<false | 'csv' | 'xlsx'>(false)

  function columns(rows: OrderListItemDto[]): ExportColumn[] {
    const cols: ExportColumn[] = [
      { header: t('orders.columns.number'), value: o => o.number, width: 12 },
      { header: t('orders.columns.createdAt'), value: o => riyadhWallClock(o.createdAt), width: 18 },
      { header: t('orders.columns.status'), value: o => label('statuses', o.status), width: 14 },
      { header: t('orders.columns.channel'), value: o => label('channels', o.channel), width: 18 },
      { header: t('orders.columns.payment'), value: o => label('paymentMethods', o.paymentMethod), width: 18 },
      { header: t('orders.columns.customer'), value: o => safeText(o.customerName), width: 24 },
      { header: t('orders.columns.city'), value: o => label('cities', o.city), width: 16 },
      { header: t('orders.columns.items'), value: o => o.itemCount, width: 8 },
      { header: t('orders.columns.coupon'), value: o => o.couponCode ?? null, width: 14 },
      { header: t('orders.columns.subtotal'), value: o => o.subtotal, width: 12 },
      { header: t('orders.columns.discount'), value: o => o.discount, width: 12 },
      { header: t('orders.columns.shipping'), value: o => o.shipping, width: 10 },
      { header: t('orders.columns.vat'), value: o => o.vat, width: 10 },
      { header: t('orders.columns.total'), value: o => o.total, width: 12 },
    ]
    // Finance columns only when the server sent them (it strips them without finance.view).
    if (rows.some(o => o.grossProfit !== undefined)) {
      cols.push(
        { header: t('orders.columns.cost'), value: o => o.costTotal ?? null, width: 12 },
        { header: t('orders.columns.grossProfit'), value: o => o.grossProfit ?? null, width: 12 },
      )
    }
    return cols
  }

  async function run(format: 'csv' | 'xlsx', spec: FilterSpec) {
    busy.value = format
    try {
      const rows = await ordersApi.export(spec)
      const cols = columns(rows)
      const fileName = `${t('orders.exportFileName')}-${spec.from}_${spec.to}.${format}`
      if (format === 'csv') {
        const lines = [cols.map(c => csvField(c.header)).join(','), ...rows.map(o => cols.map(c => csvField(c.value(o))).join(','))]
        download(new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }), fileName)
      }
      else {
        const { default: writeExcelFile } = await import('write-excel-file/browser')
        const money = '#,##0.00'
        const moneyFrom = cols.findIndex(c => c.header === t('orders.columns.subtotal'))
        const data = [
          cols.map(c => ({ value: c.header, fontWeight: 'bold' as const })),
          ...rows.map(o => cols.map((c, i) => {
            const value = c.value(o)
            return i >= moneyFrom && typeof value === 'number' ? { value, format: money } : value
          })),
        ]
        const blob = await writeExcelFile(data, {
          sheet: t('orders.exportSheet'),
          columns: cols.map(c => ({ width: c.width })),
          dateFormat: 'yyyy-mm-dd hh:mm',
          stickyRowsCount: 1,
          rightToLeft: locale.value === 'ar',
        }).toBlob()
        download(blob, fileName)
      }
      return rows.length
    }
    finally {
      busy.value = false
    }
  }

  return { busy, run }
}
