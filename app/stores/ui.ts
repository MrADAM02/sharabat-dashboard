// UI preferences that are not filters: kept in localStorage, not in the URL.
export const DENSITIES = ['comfortable', 'compact'] as const
export type Density = (typeof DENSITIES)[number]

export const useUiStore = defineStore('ui', () => {
  const density = useLocalStorage<Density>('sharabat-density', 'comfortable')
  return { density }
})
