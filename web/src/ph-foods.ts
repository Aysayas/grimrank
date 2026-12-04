export type PhFood = { name: string; usda: { fdcId: number; description: string }; kcal_100g: number; protein_100g: number }

// Filipino staples. Every number is copied from the named USDA FoodData Central SR Legacy food
// (nutrient 208 = kcal, 203 = protein, per 100 g). No mixed dishes and no estimates.
export const PH_FOODS: readonly PhFood[] = [
  { name: 'Kanin', usda: { fdcId: 168878, description: 'Rice, white, long-grain, regular, enriched, cooked' }, kcal_100g: 130, protein_100g: 2.69 },
  { name: 'Kamote', usda: { fdcId: 168484, description: 'Sweet potato, cooked, boiled, without skin' }, kcal_100g: 76, protein_100g: 1.37 },
  { name: 'Gabi', usda: { fdcId: 168486, description: 'Taro, cooked, without salt' }, kcal_100g: 142, protein_100g: 0.52 },
  { name: 'Saging', usda: { fdcId: 173944, description: 'Bananas, raw' }, kcal_100g: 89, protein_100g: 1.09 },
  { name: 'Mangga', usda: { fdcId: 169910, description: 'Mangos, raw' }, kcal_100g: 60, protein_100g: 0.82 },
  { name: 'Malunggay', usda: { fdcId: 168416, description: 'Drumstick leaves, raw' }, kcal_100g: 64, protein_100g: 9.4 },
  { name: 'Bangus', usda: { fdcId: 173675, description: 'Fish, milkfish, raw' }, kcal_100g: 148, protein_100g: 20.53 },
  { name: 'Tilapia', usda: { fdcId: 175177, description: 'Fish, tilapia, cooked, dry heat' }, kcal_100g: 128, protein_100g: 26.15 },
  { name: 'Itlog', usda: { fdcId: 173424, description: 'Egg, whole, cooked, hard-boiled' }, kcal_100g: 155, protein_100g: 12.58 },
  { name: 'Kangkong', usda: { fdcId: 169302, description: 'Water convolvulus, cooked, boiled, drained, without salt' }, kcal_100g: 20, protein_100g: 2.08 },
  { name: 'Monggo', usda: { fdcId: 174257, description: 'Mung beans, mature seeds, cooked, boiled, without salt' }, kcal_100g: 105, protein_100g: 7.02 },
  { name: 'Tokwa', usda: { fdcId: 172475, description: 'Tofu, raw, firm, prepared with calcium sulfate' }, kcal_100g: 144, protein_100g: 17.27 },
  { name: 'Ampalaya', usda: { fdcId: 168394, description: 'Balsam-pear (bitter gourd), pods, cooked, boiled, drained, without salt' }, kcal_100g: 19, protein_100g: 0.84 },
]
