import { expect, test } from 'vitest'
import { foodSourceLabel } from './src/food.ts'

test('food source label is Dish for a custom food with a recipe and Custom otherwise', () => {
  const dishIds = new Set(['dish-1', 'dish-2'])
  expect(foodSourceLabel('custom', 'dish-1', dishIds)).toBe('Dish')
  expect(foodSourceLabel('custom', 'dish-2', dishIds)).toBe('Dish')
  expect(foodSourceLabel('custom', 'plain-1', dishIds)).toBe('Custom')
  expect(foodSourceLabel('custom', null, dishIds)).toBe('Custom')
  expect(foodSourceLabel('custom', 'dish-1', new Set())).toBe('Custom')
  for (const ref of ['dish-1', 'x', null]) {
    expect(foodSourceLabel('off', ref, dishIds)).toBe('Open Food Facts')
    expect(foodSourceLabel('usda', ref, dishIds)).toBe('USDA')
    expect(foodSourceLabel('ph', ref, dishIds)).toBe('Filipino list (USDA)')
  }
})
