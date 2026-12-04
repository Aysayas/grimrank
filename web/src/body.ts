export type MeasurementKey = 'waist_cm' | 'chest_cm' | 'hips_cm' | 'arm_cm' | 'thigh_cm'
export type BodyEntry = { day: string; weight_kg: number | null; note: string | null } & Record<MeasurementKey, number | null>

export const MEASUREMENTS: readonly { key: MeasurementKey; label: string }[] = [
  { key: 'waist_cm', label: 'Waist' },
  { key: 'chest_cm', label: 'Chest' },
  { key: 'hips_cm', label: 'Hips' },
  { key: 'arm_cm', label: 'Arm' },
  { key: 'thigh_cm', label: 'Thigh' },
]

// Points for one field, oldest day first; days without that value are skipped. Days are 'YYYY-MM-DD', so string order is date order.
export function bodySeries(entries: readonly BodyEntry[], key: MeasurementKey | 'weight_kg'): { day: string; value: number }[] {
  return entries
    .filter((e) => e[key] !== null)
    .map((e) => ({ day: e.day, value: e[key] as number }))
    .sort((a, b) => a.day.localeCompare(b.day))
}
