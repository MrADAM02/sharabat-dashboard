// Amounts are integers in halalas (1 SAR = 100 halalas) inside the mock data and server, and SAR
// numbers with 2 dp on the wire (Money). Prices are VAT-inclusive; KSA VAT is 15%.
export const VAT_RATE = 0.15

export function halalasToSar(halalas: number): number {
  return Math.round(halalas) / 100
}

export function sarToHalalas(sar: number): number {
  return Math.round(sar * 100)
}

/** VAT contained in a VAT-inclusive amount (halalas). */
export function vatIncluded(totalHalalas: number): number {
  return Math.round((totalHalalas * VAT_RATE) / (1 + VAT_RATE))
}
