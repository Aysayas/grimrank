import { expect, test } from 'vitest'
import { dishPer100g, type DishIngredient } from './src/food.ts'

const ing = (grams: number, kcal_100g: number, protein_100g: number): DishIngredient => ({ name: 'x', source: 'ph', ref: null, grams, kcal_100g, protein_100g })

test('dish per 100 g is the gram-weighted average of its ingredients', () => {
  expect(dishPer100g([ing(200, 130, 2.7), ing(100, 155, 12.6)])).toEqual({ kcal: 138.3, protein: 6 })
  expect(dishPer100g([ing(37, 539, 6.3)])).toEqual({ kcal: 539, protein: 6.3 })
  expect(dishPer100g([ing(1000, 539, 6.3)])).toEqual({ kcal: 539, protein: 6.3 })
  expect(dishPer100g([])).toBeNull()
})
