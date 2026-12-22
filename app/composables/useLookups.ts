// Reference data (GET /api/lookups), loaded once per session and shared by every page.
import type { LocalizedText } from '#shared/types/common'
import type { LookupItem, LookupsDto } from '#shared/types/dto/lookups'
import { type ApiError, toApiError } from '~/services/api/client'
import { lookupsApi } from '~/services/api/lookups'

type LookupList = { [K in keyof LookupsDto]: LookupsDto[K] extends LookupItem[] ? K : never }[keyof LookupsDto]

let inflight: Promise<LookupsDto> | null = null

export function useLookups() {
  const data = useState<LookupsDto | null>('lookups', () => null)
  const error = useState<ApiError | null>('lookups-error', () => null)
  const { locale } = useI18n()

  function load(): Promise<LookupsDto> {
    if (data.value) return Promise.resolve(data.value)
    error.value = null
    inflight ??= lookupsApi.get()
      .then(result => (data.value = result))
      .catch((e) => {
        error.value = toApiError(e)
        throw error.value
      })
      .finally(() => (inflight = null))
    return inflight
  }

  /** Reference text in the current language. */
  const text = (value: LocalizedText) => (locale.value === 'en' ? value.en : value.ar)

  /** Display name of a code from a lookup list; falls back to the code itself. */
  function label(list: LookupList, code: string): string {
    const item = (data.value?.[list] as LookupItem[] | undefined)?.find(i => i.code === code)
    return item ? text(item.name) : code
  }

  return { data, error, load, text, label }
}
