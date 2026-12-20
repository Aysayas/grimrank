import { Page } from '../holo.tsx'

// Draft wording; the final privacy policy and terms come in Phase 8.
export function Privacy() {
  return (
    <Page title="PRIVACY" scene={1} className="privacy">
      <section className="panel">
        <p className="draft label">Draft</p>
        <ul className="privacy-list">
        <li>No third-party analytics or trackers.</li>
        <li>No ads.</li>
        <li>Your data is never sold.</li>
        <li>You can export all your data.</li>
        <li>Progress photos stay on your device.</li>
        </ul>
        <a className="primary" href="/">Back</a>
      </section>
    </Page>
  )
}
