<script setup lang="ts" generic="TData extends RowData">
// Server-driven table: renders the page the API returned, with sortable headers, skeleton rows,
// empty and error states, and pagination. Sorting/paging state lives in the URL (useServerTable).
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon } from '@lucide/vue'
import { FlexRender, type RowData, type VueTable } from '@tanstack/vue-table'
import type { ApiError } from '~/services/api/client'
import type { ServerTableFeatures } from '~/composables/useServerTable'

const props = withDefaults(defineProps<{
  table: VueTable<ServerTableFeatures, TData>
  loading: boolean
  error: ApiError | null
  /** Current page (1-based) and page size, from the FilterSpec. */
  page: number
  pageSize: number
  /** Column ids whose content is numeric: end-aligned, tabular figures. */
  numeric?: string[]
  /** Accessible name of the table. */
  label: string
  /** Rows are clickable (opens a drawer, …). */
  interactive?: boolean
  skeletonRows?: number
  pageSizes?: number[]
}>(), {
  numeric: () => [],
  interactive: false,
  skeletonRows: 10,
  pageSizes: () => [10, 25, 50, 100],
})

const emit = defineEmits<{ retry: [], rowClick: [row: TData] }>()
const { t } = useI18n()
const { number } = useFormat()

const rows = computed(() => props.table.getRowModel().rows)
const columns = computed(() => props.table.getAllLeafColumns())
const hasRows = computed(() => rows.value.length > 0)
const showSkeleton = computed(() => props.loading && !hasRows.value)

const isNumeric = (id: string) => props.numeric.includes(id)

function ariaSort(dir: false | 'asc' | 'desc') {
  return dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined
}

function onRowKey(event: KeyboardEvent, row: TData) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    emit('rowClick', row)
  }
}

const pageIndex = computed(() => props.page - 1)
const rowCount = computed(() => props.table.getRowCount())
const pageCount = computed(() => Math.max(1, props.table.getPageCount()))
const rangeStart = computed(() => (rowCount.value ? pageIndex.value * props.pageSize + 1 : 0))
const rangeEnd = computed(() => Math.min(rowCount.value, (pageIndex.value + 1) * props.pageSize))
</script>

<template>
  <div class="relative">
    <div class="overflow-x-auto" :aria-busy="loading">
      <Table :aria-label="label" class="tabular-nums">
        <TableHeader>
          <TableRow v-for="group in table.getHeaderGroups()" :key="group.id" class="hover:bg-transparent">
            <TableHead
              v-for="header in group.headers"
              :key="header.id"
              :aria-sort="header.column.getCanSort() ? ariaSort(header.column.getIsSorted()) : undefined"
              :class="isNumeric(header.column.id) ? 'text-end' : ''"
            >
              <template v-if="!header.isPlaceholder">
                <button
                  v-if="header.column.getCanSort()"
                  type="button"
                  class="-mx-2 inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                  :class="isNumeric(header.column.id) ? 'flex-row-reverse' : ''"
                  @click="header.column.getToggleSortingHandler()?.($event)"
                >
                  <FlexRender :header="header" />
                  <ArrowUp v-if="header.column.getIsSorted() === 'asc'" class="size-3.5" aria-hidden="true" />
                  <ArrowDown v-else-if="header.column.getIsSorted() === 'desc'" class="size-3.5" aria-hidden="true" />
                  <ArrowUpDown v-else class="size-3.5 opacity-40" aria-hidden="true" />
                </button>
                <FlexRender v-else :header="header" />
              </template>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <template v-if="showSkeleton">
            <TableRow v-for="n in skeletonRows" :key="`sk-${n}`" class="hover:bg-transparent">
              <TableCell v-for="column in columns" :key="column.id">
                <Skeleton class="h-4" :class="isNumeric(column.id) ? 'ms-auto w-14' : 'w-24'" />
              </TableCell>
            </TableRow>
          </template>
          <template v-else-if="hasRows && !error">
            <TableRow
              v-for="row in rows"
              :key="row.id"
              :class="[interactive ? 'cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring' : '', loading ? 'opacity-60' : '']"
              :tabindex="interactive ? 0 : undefined"
              @click="interactive && emit('rowClick', row.original)"
              @keydown="interactive && onRowKey($event, row.original)"
            >
              <TableCell
                v-for="cell in row.getAllCells()"
                :key="cell.id"
                :class="isNumeric(cell.column.id) ? 'text-end' : ''"
              >
                <FlexRender :cell="cell" />
              </TableCell>
            </TableRow>
          </template>
        </TableBody>
      </Table>
      <ErrorState v-if="error" :error="error" @retry="emit('retry')" />
      <slot v-else-if="!loading && !hasRows" name="empty" />
    </div>

    <div v-if="hasRows && !error" class="flex flex-wrap items-center justify-between gap-3 border-t px-2 pt-3 text-sm">
      <p class="text-muted-foreground tabular-nums" aria-live="polite">
        {{ t('table.range', { start: number(rangeStart), end: number(rangeEnd), total: number(rowCount) }) }}
      </p>
      <div class="flex items-center gap-4">
        <label class="flex items-center gap-2 text-muted-foreground">
          <span>{{ t('table.rowsPerPage') }}</span>
          <Select :model-value="String(pageSize)" @update:model-value="v => table.setPageSize(Number(v))">
            <SelectTrigger size="sm" class="w-18">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="size in pageSizes" :key="size" :value="String(size)">
                {{ number(size) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <span class="tabular-nums">{{ t('table.page', { page: number(pageIndex + 1), pages: number(pageCount) }) }}</span>
        <div class="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" :disabled="!table.getCanPreviousPage()" :aria-label="t('table.previous')" @click="table.previousPage()">
            <ChevronLeftIcon class="rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="icon-sm" :disabled="!table.getCanNextPage()" :aria-label="t('table.next')" @click="table.nextPage()">
            <ChevronRightIcon class="rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </div>
  </div>
</template>
