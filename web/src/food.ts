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

// Gram-weighted average of the ingredients' per-100 g values (raw weights, no cooked-yield adjustment).
export function dishPer100g(ingredients: readonly DishIngredient[]): Nutrition | null {
  const grams = ingredients.reduce((s, i) => s + i.grams, 0)
  if (!grams) return null
  const avg = (key: 'kcal_100g' | 'protein_100g') => Math.round((ingredients.reduce((s, i) => s + i[key] * i.grams, 0) / grams) * 10) / 10
  return { kcal: avg('kcal_100g'), protein: avg('protein_100g') }
}

// The Food screen's source label; a custom food whose id is in dishIds (it has a recipe) is a Dish.
const SOURCE_LABEL: Record<string, string> = { off: 'Open Food Facts', usda: 'USDA', ph: 'Filipino list (USDA)', custom: 'Custom' }

export function foodSourceLabel(source: string, ref: string | null, dishIds: ReadonlySet<string>): string {
  return source === 'custom' && ref !== null && dishIds.has(ref) ? 'Dish' : SOURCE_LABEL[source]
}
