import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../supabase.ts'
import { Page } from '../holo.tsx'
import { MEASUREMENTS, bodySeries, type BodyEntry, type MeasurementKey } from '../body.ts'

const W = 320, H = 140, PAD = 20
const COLS = 'day,weight_kg,waist_cm,chest_cm,hips_cm,arm_cm,thigh_cm,note'

const localDay = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Progress photos live only in this browser's IndexedDB; they are never sent to Supabase or any server.
type Photo = { id: string; day: string; blob: Blob }
type ShownPhoto = { id: string; day: string; url: string }

function photoStore<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('grimrank-photos', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('photos', { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('photos', mode)
      const req = run(tx.objectStore('photos'))
      tx.oncomplete = () => { db.close(); resolve(req.result) }
      tx.onerror = () => { db.close(); reject(tx.error) }
    }
  })
}

function Chart({ points, testId, attr, unit, label }: { points: { day: string; value: number }[]; testId: string; attr: 'data-kg' | 'data-cm'; unit: string; label: string }) {
  const vals = points.map((p) => p.value)
  const lo = Math.min(...vals), span = Math.max(...vals) - lo || 1
  const n = points.length
  const xy = points.map((p, i) => [PAD + (n === 1 ? (W - PAD) / 2 : (i / (n - 1)) * (W - 2 * PAD)), PAD + (1 - (p.value - lo) / span) * (H - 2 * PAD)])
  return (
    <svg className="chart" data-testid={testId} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <polyline points={xy.map((p) => p.join(',')).join(' ')} />
      {points.map((p, i) => (
        <circle key={p.day} cx={xy[i][0]} cy={xy[i][1]} r={4} data-day={p.day} {...{ [attr]: p.value }}>
          <title>{`${p.day}: ${p.value} ${unit}`}</title>
        </circle>
      ))}
    </svg>
  )
}

const num = (v: FormDataEntryValue | null) => (v === null || v === '' ? null : Number(v))

export function Body() {
  const [entries, setEntries] = useState<BodyEntry[]>([])
  const [day, setDay] = useState(localDay)
  const [measure, setMeasure] = useState<MeasurementKey>('waist_cm')
  const [photos, setPhotos] = useState<ShownPhoto[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const { data, error: err } = await supabase.from('body_entry').select(COLS).order('day', { ascending: false })
    if (err) setError(err.message)
    else setEntries(data as BodyEntry[])
  }

  async function loadPhotos() {
    const all = await photoStore<Photo[]>('readonly', (s) => s.getAll())
    setPhotos((old) => {
      old.forEach((p) => URL.revokeObjectURL(p.url))
      return all.sort((a, b) => b.day.localeCompare(a.day)).map((p) => ({ id: p.id, day: p.day, url: URL.createObjectURL(p.blob) }))
    })
  }

  useEffect(() => {
    load()
    loadPhotos().catch((e) => setError(String(e)))
  }, [])

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const row = {
      day,
      weight_kg: num(f.get('weight_kg')),
      ...Object.fromEntries(MEASUREMENTS.map((m) => [m.key, num(f.get(m.key))])),
      note: String(f.get('note') ?? '').trim() || null,
    }
    setBusy(true); setError(null)
    const { error: err } = await supabase.from('body_entry').upsert(row, { onConflict: 'owner,day' })
    setBusy(false)
    if (err) setError(err.message)
    else await load()
  }

  async function addPhoto(file: File | undefined) {
    if (!file) return
    try {
      await photoStore('readwrite', (s) => s.put({ id: crypto.randomUUID(), day, blob: file } satisfies Photo))
      await loadPhotos()
    } catch (e) { setError(String(e)) }
  }

  async function deletePhoto(id: string) {
    try {
      await photoStore('readwrite', (s) => s.delete(id))
      await loadPhotos()
    } catch (e) { setError(String(e)) }
  }

  const weights = bodySeries(entries, 'weight_kg')
  const sizes = bodySeries(entries, measure)
  const label = MEASUREMENTS.find((m) => m.key === measure)!.label

  return (
    <Page title="BODY" scene={1} tab="/status" className="body" testid="body">
      {error && <p className="error panel" role="alert">{error}</p>}
      <form className="panel" onSubmit={save}>
        <p className="label">✧ Health</p>
        <h2>Log today</h2>
        <label>Date<input type="date" value={day} onChange={(e) => setDay(e.target.value)} required /></label>
        <div className="body-fields">
          <label>Weight (kg)<input type="number" name="weight_kg" step="any" min={20} max={400} /></label>
          {MEASUREMENTS.map((m) => (
            <label key={m.key}>{`${m.label} (cm)`}<input type="number" name={m.key} step="any" min={10} max={300} /></label>
          ))}
        </div>
        <label>Physique notes<textarea name="note" maxLength={1000} rows={3} /></label>
        <button type="submit" className="primary" disabled={busy}>Save entry</button>
      </form>

      <section className="panel">
        <h2>Weight</h2>
        {weights.length ? <Chart points={weights} testId="weight-chart" attr="data-kg" unit="kg" label="Weight per day" />
          : <p className="muted">Log a weigh-in to see your chart.</p>}
      </section>

      <section className="panel">
        <h2>Measurements</h2>
        <label>Measurement
          <select value={measure} onChange={(e) => setMeasure(e.target.value as MeasurementKey)}>
            {MEASUREMENTS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </label>
        {sizes.length ? <Chart points={sizes} testId="measure-chart" attr="data-cm" unit="cm" label={`${label} per day`} />
          : <p className="muted">Log a measurement to see your chart.</p>}
      </section>

      <section className="panel">
        <h2>Entries</h2>
        {!entries.length && <p className="muted">No entries yet.</p>}
        <ul className="body-entries">
          {entries.map((e) => (
            <li key={e.day} data-testid="body-entry" data-day={e.day}>
              <strong>{e.day}</strong>{' '}
              {[
                e.weight_kg !== null && `${e.weight_kg} kg`,
                ...MEASUREMENTS.filter((m) => e[m.key] !== null).map((m) => `${m.label} ${e[m.key]} cm`),
              ].filter(Boolean).join(' · ')}
              {e.note && <p>{e.note}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Progress photos</h2>
        <label>Add progress photo<input type="file" accept="image/*" onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = '' }} /></label>
        {photos.length ? <div className="photo-grid">
          {photos.map((p) => (
            <figure key={p.id} data-testid="progress-photo" data-day={p.day}>
              <img src={p.url} alt={`Progress photo ${p.day}`} />
              <figcaption>{p.day}</figcaption>
              <button type="button" onClick={() => deletePhoto(p.id)}>Delete photo</button>
            </figure>
          ))}
        </div> : <p className="muted">No progress photos yet. Photos stay on this device.</p>}
      </section>
    </Page>
  )
}
