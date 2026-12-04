export type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type FoodEntry = { meal: MealKey; grams: number; kcal_100g: number; protein_100g: number }
export type Nutrition = { kcal: number; protein: number }

export const MEALS: readonly { key: MealKey; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
]

// Unrounded; rounding happens once on the totals so small entries don't drift.
export function entryNutrition(entry: FoodEntry): Nutrition {
  return { kcal: (entry.kcal_100g * entry.grams) / 100, protein: (entry.protein_100g * entry.grams) / 100 }
}

const rounded = (n: Nutrition): Nutrition => ({ kcal: Math.round(n.kcal), protein: Math.round(n.protein * 10) / 10 })

export function dayTotals(entries: readonly FoodEntry[]): Nutrition & { byMeal: Record<MealKey, Nutrition> } {
  const sum = (list: readonly FoodEntry[]) => list.map(entryNutrition).reduce((a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein }), { kcal: 0, protein: 0 })
  const byMeal = Object.fromEntries(MEALS.map((m) => [m.key, rounded(sum(entries.filter((e) => e.meal === m.key)))])) as Record<MealKey, Nutrition>
  return { ...rounded(sum(entries)), byMeal }
}

export type DishIngredient = { name: string; source: string; ref: string | null; grams: number; kcal_100g: number; protein_100g: number }

export function dishPer100g(_ingredients: readonly DishIngredient[]): Nutrition | null {
  throw new Error('not implemented')
}
