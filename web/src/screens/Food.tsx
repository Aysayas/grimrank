import { useEffect, useRef, useState, type FormEvent } from 'react'
import { supabase } from '../supabase.ts'
import { Page } from '../holo.tsx'
import { MEALS, dayTotals, dishPer100g, entryNutrition, foodSourceLabel, type DishIngredient, type FoodEntry, type MealKey } from '../food.ts'
import { PH_FOODS } from '../ph-foods.ts'

type Source = 'off' | 'usda' | 'ph' | 'custom'
type Food = { source: Source; ref: string | null; name: string; kcal_100g: number; protein_100g: number }
type Entry = FoodEntry & { id: string; name: string; source: Source; source_ref: string | null }
type Target = { kcal: number; protein_g: number }
type CustomFood = { id: string; name: string; kcal_100g: number; protein_100g: number; ingredients: unknown }

const CACHE_KEY = 'grimrank-food-cache'
const CREDIT = 'Food data: Open Food Facts (ODbL), USDA FoodData Central.'
const round1 = (n: number) => Math.round(n * 10) / 10

const localDay = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Open Food Facts allows ~15 product reads a minute, so each looked-up barcode is kept in this browser.
const readCache = (): Record<string, Food> => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, Food> } catch { return {} }
}

function Result({ food, label, busy, onAdd, onAddToDish }: { food: Food; label: string; busy: boolean; onAdd: (food: Food, grams: number, meal: MealKey) => void; onAddToDish?: (food: Food, grams: number) => void }) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    onAdd(food, Number(f.get('grams')), f.get('meal') as MealKey)
  }
  return (
    <li data-testid="food-result" data-source={food.source}>
      <form className="food-add" onSubmit={submit}>
        <p><strong>{food.name}</strong> · {label} · {`${food.kcal_100g} kcal, ${food.protein_100g} g protein per 100 g`}</p>
        <label>Grams<input type="number" name="grams" defaultValue={100} min={0.1} max={5000} step="any" required /></label>
        <label>Meal<select name="meal">{MEALS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></label>
        <button type="submit" disabled={busy}>Add</button>
        {onAddToDish && <button type="button" disabled={busy} onClick={(e) => {
          const form = e.currentTarget.form!
          if (form.reportValidity()) onAddToDish(food, Number(new FormData(form).get('grams')))
        }}>Add to dish</button>}
      </form>
    </li>
  )
}

export function Food() {
  const [day, setDay] = useState(localDay)
  const [entries, setEntries] = useState<Entry[]>([])
  const [target, setTarget] = useState<Target | null>(null)
  const [customs, setCustoms] = useState<CustomFood[]>([])
  const dishIds = new Set(customs.filter((c) => c.ingredients != null).map((c) => c.id))
  const [workouts, setWorkouts] = useState<string[]>([])
  const [results, setResults] = useState<Food[] | null>(null)
  const [empty, setEmpty] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dish, setDish] = useState<DishIngredient[] | null>(null) // null = builder closed
  const [dishName, setDishName] = useState('')
  const barcodeRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  async function loadDay(d: string) {
    const [y, m, dd] = d.split('-').map(Number)
    const start = new Date(y, m - 1, dd), end = new Date(y, m - 1, dd + 1)
    const [e, w] = await Promise.all([
      supabase.from('food_entry').select('id,meal,name,source,source_ref,grams,kcal_100g,protein_100g').eq('day', d).order('created_at'),
      supabase.from('workout_session').select('id').gte('ended_at', start.toISOString()).lt('ended_at', end.toISOString()).order('ended_at'),
    ])
    setError(e.error?.message ?? w.error?.message ?? null)
    setEntries((e.data ?? []) as Entry[])
    setWorkouts((w.data ?? []).map((x) => x.id as string))
  }

  async function loadCustoms() {
    const { data, error: err } = await supabase.from('custom_food').select('id,name,kcal_100g,protein_100g,ingredients').order('name')
    if (err) setError(err.message)
    else setCustoms(data as CustomFood[])
  }

  useEffect(() => {
    supabase.from('nutrition_target').select('kcal,protein_g').maybeSingle().then(({ data }) => setTarget(data as Target | null))
    loadCustoms()
  }, [])
  useEffect(() => { loadDay(day) }, [day])

  // Runs a save with the buttons disabled, so a following action waits for it.
  async function run(task: () => PromiseLike<{ error: { message: string } | null }>, then: () => Promise<void> | void) {
    setBusy(true); setError(null)
    const { error: err } = await task()
    if (err) setError(err.message)
    else await then()
    setBusy(false)
  }

  function saveTargets(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const row = { kcal: Number(f.get('kcal')), protein_g: Number(f.get('protein_g')) }
    run(() => supabase.from('nutrition_target').upsert(row, { onConflict: 'owner' }), () => setTarget(row))
  }

  function saveCustom(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const row = { name: String(f.get('name')).trim(), kcal_100g: Number(f.get('kcal_100g')), protein_100g: Number(f.get('protein_100g')) }
    run(() => supabase.from('custom_food').insert(row), async () => { form.reset(); await loadCustoms() })
  }

  function closeDish() { setDish(null); setDishName('') }

  function saveDish() {
    const per = dishPer100g(dish ?? [])
    if (!per || !dishName.trim()) return
    const row = { name: dishName.trim(), kcal_100g: per.kcal, protein_100g: per.protein, ingredients: dish }
    run(() => supabase.from('custom_food').insert(row), async () => { closeDish(); await loadCustoms() })
  }

  function add(food: Food, grams: number, meal: MealKey) {
    const row = { day, meal, grams, name: food.name, source: food.source, source_ref: food.ref, kcal_100g: food.kcal_100g, protein_100g: food.protein_100g }
    run(() => supabase.from('food_entry').insert(row), () => loadDay(day))
  }

  function remove(id: string) {
    run(() => supabase.from('food_entry').delete().eq('id', id), () => loadDay(day))
  }

  async function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const q = String(new FormData(e.currentTarget).get('q')).trim()
    if (!q) return
    const has = (name: string) => name.toLowerCase().includes(q.toLowerCase())
    const local: Food[] = [
      ...PH_FOODS.filter((f) => has(f.name)).map((f) => ({ source: 'ph' as const, ref: String(f.usda.fdcId), name: f.name, kcal_100g: f.kcal_100g, protein_100g: f.protein_100g })),
      ...customs.filter((c) => has(c.name)).map((c) => ({ source: 'custom' as const, ref: c.id, name: c.name, kcal_100g: c.kcal_100g, protein_100g: c.protein_100g })),
    ]
    setBusy(true); setError(null)
    let usda: Food[] = []
    try {
      const res = await fetch(`/api/food/search?q=${encodeURIComponent(q)}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      usda = (await res.json()) as Food[]
    } catch (err) {
      setError(`USDA search unavailable (${err instanceof Error ? err.message : String(err)}).`)
    }
    setBusy(false)
    const all = [...local, ...usda]
    setResults(all); setEmpty(all.length ? null : 'No foods match.')
  }

  async function lookUp(code: string) {
    code = code.trim()
    if (!code) return
    setError(null)
    const cache = readCache()
    let food: Food | undefined = cache[code]
    if (!food) {
      setBusy(true)
      try {
        const res = await fetch(`/api/food/barcode/${encodeURIComponent(code)}`)
        if (res.ok) {
          food = (await res.json()) as Food
          localStorage.setItem(CACHE_KEY, JSON.stringify({ ...cache, [code]: food }))
        } else if (res.status !== 404) setError(res.status === 400 ? 'Barcodes are 8 to 14 digits.' : `Barcode lookup failed (HTTP ${res.status}).`)
      } catch (err) {
        setError(`Barcode lookup failed (${String(err)}).`)
      }
      setBusy(false)
    }
    setResults(food ? [food] : [])
    setEmpty(food ? null : 'No food found for this barcode.')
  }

  async function scan() {
    setError(null)
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      setScanning(true)
      const video = videoRef.current!
      video.srcObject = stream
      await video.play()
      const detector = new (window as unknown as { BarcodeDetector: new () => { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> } }).BarcodeDetector()
      for (let tries = 0; tries < 120; tries++) { // about 30 s
        const [hit] = await detector.detect(video)
        if (hit) {
          if (barcodeRef.current) barcodeRef.current.value = hit.rawValue
          await lookUp(hit.rawValue)
          return
        }
        await new Promise((r) => setTimeout(r, 250))
      }
      setError('No barcode seen. Type it instead.')
    } catch (err) {
      setError(`Camera unavailable (${String(err)}).`)
    } finally {
      stream?.getTracks().forEach((t) => t.stop())
      setScanning(false)
    }
  }

  const totals = dayTotals(entries)
  const dishPer = dish && dishPer100g(dish)

  return (
    <Page title="FOOD" scene={0} tab="/food" className="food" testid="food">
      {error && <p className="error panel" role="alert">{error}</p>}
      <section className="panel food-totals">
        <p className="label">✧ Health</p>
        <label>Date<input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} required /></label>
        <p data-testid="food-totals">
          {target ? `${totals.kcal} / ${target.kcal} kcal · ${totals.protein} / ${target.protein_g} g protein`
            : `${totals.kcal} kcal · ${totals.protein} g protein`}
        </p>
        {target && <div className="macro-bars" aria-hidden="true">
          <div className="xp"><div style={{ width: `${Math.min(100, (100 * totals.kcal) / target.kcal)}%` }} /></div>
          <div className="xp protein"><div style={{ width: `${Math.min(100, target.protein_g ? (100 * totals.protein) / target.protein_g : 0)}%` }} /></div>
        </div>}
        {!target && <p className="muted">Set targets to compare.</p>}
        <form className="food-row" onSubmit={saveTargets}>
          <label>Calorie target (kcal)<input type="number" name="kcal" min={500} max={10000} step={1} defaultValue={target?.kcal} key={`k${target?.kcal}`} required /></label>
          <label>Protein target (g)<input type="number" name="protein_g" min={0} max={500} step={1} defaultValue={target?.protein_g} key={`p${target?.protein_g}`} required /></label>
          <button type="submit" disabled={busy}>Save targets</button>
        </form>
      </section>

      <section className="panel">
        <h2>Training</h2>
        {workouts.length ? <ul className="food-list">
          {workouts.map((id) => <li key={id} data-testid="food-day-workout"><a href={`/history?id=${id}`}>Workout logged</a></li>)}
        </ul> : <p className="muted">No workout this day.</p>}
      </section>

      <section className="panel">
        <h2>Meals</h2>
        {!entries.length && <p className="muted">No food logged this day.</p>}
        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.key)
          const t = totals.byMeal[m.key]
          return (
            <div key={m.key} className="food-meal" data-testid="food-meal" data-meal={m.key}>
              <h3>{m.label} <span>{`${t.kcal} kcal · ${t.protein} g protein`}</span></h3>
              <ul className="food-list">
                {list.map((e) => {
                  const n = entryNutrition(e)
                  return (
                    <li key={e.id} data-testid="food-entry" data-source={e.source} data-kcal={Math.round(n.kcal)} data-protein={round1(n.protein)}>
                      <span><strong>{e.name}</strong> · {`${e.grams} g`} · {foodSourceLabel(e.source, e.source_ref, dishIds)}</span>
                      <button type="button" disabled={busy} onClick={() => remove(e.id)}>Remove</button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </section>

      <section className="panel">
        <h2>Add food</h2>
        <form className="food-row" onSubmit={search}>
          <label>Search foods<input type="search" name="q" maxLength={120} /></label>
          <button type="submit" className="primary" disabled={busy}>Search</button>
        </form>
        <form className="food-row" onSubmit={(e) => { e.preventDefault(); lookUp(barcodeRef.current?.value ?? '') }}>
          <label>Barcode<input ref={barcodeRef} name="barcode" inputMode="numeric" pattern="\d{8,14}" title="8 to 14 digits" /></label>
          <button type="submit" disabled={busy}>Look up</button>
          {'BarcodeDetector' in window && <button type="button" disabled={busy || scanning} onClick={scan}>Scan barcode</button>}
        </form>
        <video ref={videoRef} className="food-scan" hidden={!scanning} muted playsInline />
        {empty && <p>{empty}</p>}
        {results && results.length > 0 && <ul className="food-list">
          {results.map((f) => <Result key={`${f.source}:${f.ref ?? f.name}`} food={f} label={foodSourceLabel(f.source, f.ref, dishIds)} busy={busy} onAdd={add}
            onAddToDish={dish ? (food, grams) => setDish([...dish, { name: food.name, source: food.source, ref: food.ref, grams, kcal_100g: food.kcal_100g, protein_100g: food.protein_100g }]) : undefined} />)}
        </ul>}
        {!dish && <button type="button" onClick={() => setDish([])}>Create dish</button>}
        {dish && <div className="dish-builder" data-testid="dish-builder">
          <h3>New dish</h3>
          <label>Dish name<input value={dishName} onChange={(e) => setDishName(e.target.value)} maxLength={120} /></label>
          {dish.length ? <ul className="food-list">
            {dish.map((i, n) => <li key={n} data-testid="dish-ingredient">
              <span><strong>{i.name}</strong> · {`${i.grams} g`}</span>
              <button type="button" onClick={() => setDish(dish.filter((_, k) => k !== n))}>Remove</button>
            </li>)}
          </ul> : <p>Add ingredients from search.</p>}
          {dishPer && <p data-testid="dish-per-100g">{`${dishPer.kcal} kcal, ${dishPer.protein} g protein per 100 g`}</p>}
          <div className="food-row">
            <button type="button" disabled={busy || !dishName.trim() || !dish.length} onClick={saveDish}>Save dish</button>
            <button type="button" onClick={closeDish}>Cancel dish</button>
          </div>
        </div>}
      </section>

      <form className="panel" onSubmit={saveCustom}>
        <h2>New custom food</h2>
        <label>Food name<input name="name" maxLength={120} required /></label>
        <label>kcal per 100 g<input type="number" name="kcal_100g" min={0} max={900} step="any" required /></label>
        <label>Protein per 100 g<input type="number" name="protein_100g" min={0} max={100} step="any" required /></label>
        <button type="submit" className="primary" disabled={busy}>Save custom food</button>
      </form>

      <p className="food-credit">{CREDIT}</p>
    </Page>
  )
}
