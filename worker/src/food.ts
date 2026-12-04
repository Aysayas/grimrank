export interface FoodEnv { USDA_API_KEY?: string }

export async function handleFood(_request: Request, _env: FoodEnv): Promise<Response> {
  throw new Error('not implemented')
}
