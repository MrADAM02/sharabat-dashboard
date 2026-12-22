import type { Permission } from '#shared/types/dto/access'

declare module '#app' {
  interface PageMeta {
    /** Permission needed to open the page (checked by middleware/auth.global.ts). */
    permission?: Permission
    /** false: the page has no global filters (useFilterSync neither adds nor captures them). */
    globalFilters?: boolean
  }
}

export {}
