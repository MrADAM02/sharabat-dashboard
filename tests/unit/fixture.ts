// A pinned dataset shared by the unit tests: generated in-process, never read from server/data/.
import { generate } from '../../scripts/seed/generate'
import type { EncodedDataset } from '../../server/data/format'
import { type Db, hydrate } from '../../server/utils/hydrate'

export const ANCHOR = '2026-12-20'

let cached: { data: EncodedDataset, db: Db } | undefined

export function fixture() {
  if (!cached) {
    const data = generate({ anchorDate: ANCHOR })
    cached = { data, db: hydrate(data) }
  }
  return cached
}
