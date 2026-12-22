import { describe, expect, it } from 'vitest'
import { matchPreset, presetRange } from '#shared/utils/date-presets'

const window = { today: '2026-11-20', firstDate: '2025-05-21' }

describe('date presets', () => {
  it('computes ranges ending today', () => {
    expect(presetRange('today', window)).toEqual({ from: '2026-11-20', to: '2026-11-20' })
    expect(presetRange('last7', window)).toEqual({ from: '2026-11-14', to: '2026-11-20' })
    expect(presetRange('last30', window).from).toBe('2026-10-22')
    expect(presetRange('mtd', window).from).toBe('2026-11-01')
    expect(presetRange('qtd', window).from).toBe('2026-10-01')
    expect(presetRange('ytd', window).from).toBe('2026-01-01')
    expect(presetRange('last12m', window).from).toBe('2025-11-21')
    expect(presetRange('all', window).from).toBe('2025-05-21')
  })

  it('clamps to the start of the data', () => {
    expect(presetRange('ytd', { today: '2025-06-10', firstDate: '2025-05-21' }).from).toBe('2025-05-21')
  })

  it('recognises presets and custom ranges', () => {
    expect(matchPreset({ from: '2026-10-22', to: '2026-11-20' }, window)).toBe('last30')
    expect(matchPreset({ from: '2026-10-23', to: '2026-11-20' }, window)).toBe('custom')
    expect(matchPreset({ from: '2026-11-01', to: '2026-11-01' }, { today: '2026-11-01', firstDate: '2025-05-01' })).toBe('today')
  })
})
