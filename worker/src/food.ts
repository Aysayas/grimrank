export interface FoodEnv { USDA_API_KEY?: string }

type Food = { source: 'off' | 'usda'; ref: string; name: string; kcal_100g: number; protein_100g: number }

const json = (body: unknown, status = 200) => Response.json(body, { status })
const fail = (status: number, error: string) => json({ error }, status)

async function barcode(code: string): Promise<Response> {
  if (!/^\d{8,14}$/.test(code)) return fail(400, 'bad barcode')
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,nutriments`, {
    headers: { 'User-Agent': 'Grimrank/0.1' },
  })
  if (res.status === 404) return fail(404, 'not found')
  if (!res.ok) return fail(502, 'upstream error')
  const body = await res.json() as { status?: number; product?: { product_name?: string; nutriments?: Record<string, unknown> } }
  const n = body.product?.nutriments ?? {}
  const kcal = n['energy-kcal_100g']
  if (body.status !== 1 || typeof kcal !== 'number') return fail(404, 'not found')
  const protein = n['proteins_100g']
  return json({
    source: 'off', ref: code, name: body.product?.product_name || code,
    kcal_100g: kcal, protein_100g: typeof protein === 'number' ? protein : 0,
  } satisfies Food)
}

async function search(q: string, key: string | undefined): Promise<Response> {
  if (!q) return fail(400, 'empty query')
  if (!key) return fail(503, 'USDA_API_KEY not set')
  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search')
  url.searchParams.set('query', q)
  url.searchParams.set('dataType', 'SR Legacy')
  url.searchParams.set('pageSize', '10')
  // The key goes in a header so it never lands in URL logs.
  const res = await fetch(url, { headers: { 'X-Api-Key': key } })
  if (!res.ok) return fail(502, 'upstream error')
  const body = await res.json() as { foods?: { fdcId: number; description: string; foodNutrients?: { nutrientNumber?: string; value?: number }[] }[] }
  const foods: Food[] = (body.foods ?? []).flatMap((f) => {
    const value = (num: string) => f.foodNutrients?.find((x) => x.nutrientNumber === num)?.value
    const kcal = value('208')
    return typeof kcal === 'number' ? [{ source: 'usda', ref: String(f.fdcId), name: f.description, kcal_100g: kcal, protein_100g: value('203') ?? 0 }] : []
  })
  return json(foods)
}

export async function handleFood(request: Request, env: FoodEnv): Promise<Response> {
  const url = new URL(request.url)
  if (request.method !== 'GET') return fail(405, 'method not allowed')
  const code = url.pathname.match(/^\/api\/food\/barcode\/([^/]+)$/)?.[1]
  try {
    if (code !== undefined) return await barcode(code)
    if (url.pathname === '/api/food/search') return await search((url.searchParams.get('q') ?? '').trim(), env.USDA_API_KEY)
  } catch {
    return fail(502, 'upstream error') // network failure or a non-JSON reply
  }
  return fail(404, 'not found')
}
