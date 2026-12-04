export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type FoodEntry = { meal: MealKey; grams: number; kcal_100g: number; protein_100g: number }
export type Nutrition = { kcal: number; protein: number }

export const MEALS: readonly { key: MealKey; label: string }[] = []

export function entryNutrition(_entry: FoodEntry): Nutrition {
  throw new Error('not implemented')
}

export function dayTotals(_entries: readonly FoodEntry[]): Nutrition & { byMeal: Record<MealKey, Nutrition> } {
  throw new Error('not implemented')
}
