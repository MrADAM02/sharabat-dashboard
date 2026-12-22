// TanStack Table (v9) in server mode: sorting and paging state live in the FilterSpec (and so in the
// URL); the table only renders the page the API returned.
import type { PagedResult } from '#shared/types/common'
import type { FilterSpec, SortSpec } from '#shared/types/filter-spec'
import {
  type ColumnDef, type PaginationState, type RowData, rowPaginationFeature, rowSortingFeature, type SortingState, tableFeatures,
  type Updater, useTable,
} from '@tanstack/vue-table'

export const serverTableFeatures = tableFeatures({ rowSortingFeature, rowPaginationFeature })
export type ServerTableFeatures = typeof serverTableFeatures
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- column value types differ per column
export type ServerColumn<TData extends RowData> = ColumnDef<ServerTableFeatures, TData, any>

export interface ServerTableOptions<TData extends RowData> {
  columns: MaybeRef<ServerColumn<TData>[]>
  result: Ref<PagedResult<TData> | undefined>
  spec: Ref<FilterSpec>
  update: (patch: Partial<FilterSpec>) => unknown
  getRowId: (row: TData) => string
  /** What the API sorts by when `sort` is empty; shown as the active sort. */
  defaultSort: readonly SortSpec[]
}

const resolve = <T>(updater: Updater<T>, current: T): T =>
  typeof updater === 'function' ? (updater as (old: T) => T)(current) : updater

export function useServerTable<TData extends RowData>(options: ServerTableOptions<TData>) {
  const { spec } = options
  const sorting = computed<SortingState>(() =>
    (spec.value.sort.length ? spec.value.sort : options.defaultSort).map(s => ({ id: s.field, desc: s.dir === 'desc' })),
  )
  const pagination = computed<PaginationState>(() => ({ pageIndex: spec.value.page - 1, pageSize: spec.value.pageSize }))

  return useTable({
    features: serverTableFeatures,
    columns: options.columns,
    // toRef(getter): the adapter takes refs, not readonly computeds.
    data: toRef(() => options.result.value?.items ?? []),
    rowCount: toRef(() => options.result.value?.totalCount ?? 0),
    state: toRef(() => ({ sorting: sorting.value, pagination: pagination.value })),
    getRowId: (row: TData) => options.getRowId(row),
    manualSorting: true,
    manualPagination: true,
    enableMultiSort: false,
    enableSortingRemoval: false,
    onSortingChange: (updater) => {
      const next: SortSpec[] = resolve(updater, sorting.value).map(s => ({ field: s.id, dir: s.desc ? 'desc' : 'asc' }))
      const isDefault = JSON.stringify(next) === JSON.stringify(options.defaultSort)
      options.update({ sort: isDefault ? [] : next, page: 1 })
    },
    onPaginationChange: (updater) => {
      const next = resolve(updater, pagination.value)
      const sizeChanged = next.pageSize !== pagination.value.pageSize
      options.update({ page: sizeChanged ? 1 : next.pageIndex + 1, pageSize: next.pageSize })
    },
  })
}
