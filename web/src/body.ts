export type MeasurementKey = 'waist_cm' | 'chest_cm' | 'hips_cm' | 'arm_cm' | 'thigh_cm'
export type BodyEntry = { day: string; weight_kg: number | null; note: string | null } & Record<MeasurementKey, number | null>

export const MEASUREMENTS: readonly { key: MeasurementKey; label: string }[] = []

export function bodySeries(_entries: readonly BodyEntry[], _key: MeasurementKey | 'weight_kg'): { day: string; value: number }[] {
  throw new Error('not implemented')
}
