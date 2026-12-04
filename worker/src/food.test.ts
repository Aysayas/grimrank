import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import worker from './keep-alive.ts'

const env = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key', USDA_API_KEY: 'test-usda-key' }
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
const reply = (body: string, status = 200) => vi.fn(async () => new Response(body, { status, headers: { 'Content-Type': 'application/json' } }))
const call = (path: string, e: object = env) => worker.fetch(new Request(`https://grimrank.example${path}`), e as typeof env)
const sent = (fetchMock: ReturnType<typeof reply>) => new Request(...(fetchMock.mock.calls[0] as unknown as [RequestInfo, RequestInit?]))

afterEach(() => { vi.unstubAllGlobals() })

test('food routes proxy open food facts and usda with the key in a header and fail cleanly', async () => {
  // Barcode: recorded Open Food Facts product.
  let fetchMock = reply(fixture('off-product.json'))
  vi.stubGlobal('fetch', fetchMock)
  let res = await call('/api/food/barcode/3017620422003')
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ source: 'off', ref: '3017620422003', name: 'Nutella', kcal_100g: 539, protein_100g: 6.3 })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const off = sent(fetchMock)
  expect(off.url).toBe('https://world.openfoodfacts.org/api/v2/product/3017620422003.json?fields=product_name,nutriments')
  expect(off.headers.get('user-agent')).toBe('Grimrank/0.1')

  fetchMock = reply(fixture('off-not-found.json'), 404)
  vi.stubGlobal('fetch', fetchMock)
  expect((await call('/api/food/barcode/4800000000017')).status, 'not-found sample').toBe(404)

  const noKcal = JSON.parse(fixture('off-product.json')) as { product: { nutriments: Record<string, unknown> } }
  delete noKcal.product.nutriments['energy-kcal_100g']
  vi.stubGlobal('fetch', reply(JSON.stringify(noKcal)))
  expect((await call('/api/food/barcode/3017620422003')).status, 'product without energy-kcal_100g').toBe(404)

  fetchMock = reply('{}')
  vi.stubGlobal('fetch', fetchMock)
  expect((await call('/api/food/barcode/abc')).status, 'bad barcode').toBe(400)
  expect(fetchMock).not.toHaveBeenCalled()

  // Search: recorded USDA FoodData Central SR Legacy reply.
  fetchMock = reply(fixture('usda-search.json'))
  vi.stubGlobal('fetch', fetchMock)
  res = await call('/api/food/search?q=rice')
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual([
    { source: 'usda', ref: '173161', name: 'Rice crackers', kcal_100g: 416, protein_100g: 10 },
    { source: 'usda', ref: '167967', name: 'Snacks, rice cakes, brown rice, buckwheat', kcal_100g: 380, protein_100g: 9 },
  ])
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const usda = sent(fetchMock)
  const url = new URL(usda.url)
  expect(`${url.origin}${url.pathname}`).toBe('https://api.nal.usda.gov/fdc/v1/foods/search')
  expect(url.searchParams.get('query')).toBe('rice')
  expect(url.searchParams.get('dataType')).toBe('SR Legacy')
  expect(url.searchParams.get('pageSize')).toBe('10')
  expect(usda.headers.get('x-api-key')).toBe('test-usda-key')
  expect(usda.url, 'key never in the URL').not.toContain('test-usda-key')
  expect(url.searchParams.has('api_key')).toBe(false)

  fetchMock = reply('{}')
  vi.stubGlobal('fetch', fetchMock)
  expect((await call('/api/food/search?q=')).status, 'empty q').toBe(400)
  expect((await call('/api/food/search')).status, 'missing q').toBe(400)
  expect((await call('/api/food/search?q=rice', { ...env, USDA_API_KEY: undefined })).status, 'no USDA_API_KEY').toBe(503)
  expect(fetchMock).not.toHaveBeenCalled()

  vi.stubGlobal('fetch', reply('oops', 500))
  expect((await call('/api/food/search?q=rice')).status, 'upstream 500').toBe(502)

  fetchMock = reply('{}')
  vi.stubGlobal('fetch', fetchMock)
  expect((await call('/api/food/other')).status).toBe(404)
  expect((await call('/status')).status).toBe(404)
  expect(fetchMock).not.toHaveBeenCalled()

  // wrangler.jsonc allows // and /* */ comments and trailing commas
  const text = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')
  const config = JSON.parse(text) as { assets?: { run_worker_first?: boolean | string[] } }
  expect(config.assets?.run_worker_first).toContain('/api/*')
})
