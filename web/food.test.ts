import { expect, test } from 'vitest'
import { MEALS, dayTotals, entryNutrition, type FoodEntry } from './src/food.ts'
import { PH_FOODS } from './src/ph-foods.ts'

const entry = (meal: FoodEntry['meal'], grams: number, kcal_100g: number, protein_100g: number): FoodEntry => ({ meal, grams, kcal_100g, protein_100g })

test('food totals add up by meal and day and the filipino list traces every row to usda', () => {
  expect(MEALS).toEqual([
    { key: 'breakfast', label: 'Breakfast' },
    { key: 'lunch', label: 'Lunch' },
    { key: 'dinner', label: 'Dinner' },
    { key: 'snack', label: 'Snacks' },
  ])

  expect(entryNutrition(entry('lunch', 50, 400, 80))).toEqual({ kcal: 200, protein: 40 })
  const oddGrams = entryNutrition(entry('breakfast', 30, 539, 6.3))
  expect(oddGrams.kcal).toBeCloseTo(161.7, 6)
  expect(oddGrams.protein).toBeCloseTo(1.89, 6)

  const entries = [
    entry('breakfast', 30, 539, 6.3), // 161.7 kcal, 1.89 g
    entry('breakfast', 100, 130, 2.69), // 130 kcal, 2.69 g
    entry('lunch', 50, 400, 80), // 200 kcal, 40 g
    entry('dinner', 200, 130, 2.69), // 260 kcal, 5.38 g
  ]
  expect(dayTotals(entries)).toEqual({
    kcal: 752,
    protein: 50,
    byMeal: {
      breakfast: { kcal: 292, protein: 4.6 },
      lunch: { kcal: 200, protein: 40 },
      dinner: { kcal: 260, protein: 5.4 },
      snack: { kcal: 0, protein: 0 },
    },
  })
  const zero = { kcal: 0, protein: 0 }
  expect(dayTotals([])).toEqual({ ...zero, byMeal: { breakfast: zero, lunch: zero, dinner: zero, snack: zero } })

  expect(PH_FOODS.length).toBeGreaterThanOrEqual(10)
  expect(PH_FOODS.length).toBeLessThanOrEqual(15)
  expect(new Set(PH_FOODS.map((f) => f.name)).size, 'unique names').toBe(PH_FOODS.length)
  for (const f of PH_FOODS) {
    expect(Number.isInteger(f.usda.fdcId) && f.usda.fdcId > 0, `${f.name} fdcId`).toBe(true)
    expect(f.usda.description.trim(), `${f.name} USDA description`).not.toBe('')
    expect(f.kcal_100g, `${f.name} kcal`).toBeGreaterThanOrEqual(0)
    expect(f.kcal_100g, `${f.name} kcal`).toBeLessThanOrEqual(900)
    expect(f.protein_100g, `${f.name} protein`).toBeGreaterThanOrEqual(0)
    expect(f.protein_100g, `${f.name} protein`).toBeLessThanOrEqual(100)
  }
})
