import { useEffect, useRef, type ReactNode } from 'react'

const link = 'text-route underline underline-offset-2'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-lg font-bold">{title}</h3>
      {children}
    </section>
  )
}

export function AboutDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    // Sonst springt der Browser zum ersten Link und damit ans Ende des Textes.
    heading.current!.focus()
    return () => el.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="about-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,34rem)] overflow-y-auto rounded-lg bg-asphalt p-5 text-base text-ink backdrop:bg-black/60"
    >
      <h2 id="about-title" ref={heading} tabIndex={-1} className="mb-4 text-2xl font-bold outline-none">Über Ladestopp</h2>
      <div className="flex flex-col gap-5">
        <Section title="Für welches Auto?">
          <p>
            Gerechnet wird mit dem Hyundai Ioniq Elektro der ersten Generation (vFL, 28 kWh). Für das spätere Modell mit
            38 kWh oder andere Autos stimmen die Werte nicht.
          </p>
        </Section>
        <Section title="Ohne Gewähr">
          <p>
            Ladestopp ist ein privates, kostenloses Hobbyprojekt in der Testphase. Die Planung kennt weder Höhenprofil noch
            Wetter, Tempo, Belegung oder Störungen. Plane Reserve ein und prüfe jede Säule vor der Fahrt in der App des Anbieters.
          </p>
        </Section>
        <Section title="Welche Daten gehen wohin?">
          <p>
            Die App hat kein Konto, keine Werbung und keine Statistik. Einstellungen und Schlüssel bleiben in deinem Browser.
            Für die Suche spricht dein Gerät direkt mit diesen Diensten. Sie sehen dabei auch deine IP-Adresse:
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>GitHub Pages liefert die App und die Liste der Ladestationen.</li>
            <li>Photon (komoot) erhält den Text aus Start und Ziel.</li>
            <li>OSRM erhält die Koordinaten von Start und Ziel.</li>
            <li>OpenStreetMap liefert die Kartenbilder und sieht den gezeigten Ausschnitt.</li>
            <li>Mit eigenen Schlüsseln: OpenRouteService statt Photon und OSRM, Open Charge Map für Orte im Ausland.</li>
            <li>Google Maps oder Apple Karten erhalten Säule oder Route, sobald du sie dort öffnest.</li>
          </ul>
          <p>Deinen Standort fragt die App nur ab, wenn das Startfeld leer ist und du es im Browser erlaubst.</p>
        </Section>
        <Section title="Datenquellen">
          <p>
            Ladestationen: <a href="https://www.bundesnetzagentur.de/ladesaeulenkarte" target="_blank" rel="noreferrer" className={link}>Bundesnetzagentur.de</a>, bearbeitet, CC BY 4.0.
            Karte und Routen: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className={link}>OpenStreetMap-Mitwirkende</a>, ODbL.
          </p>
        </Section>
        <Section title="Fehler gefunden?">
          <p>
            Melde ihn auf <a href="https://github.com/kalkulisto/ladestopp/issues" target="_blank" rel="noreferrer" className={link}>GitHub</a>.
            Dort liegt auch der Quelltext.
          </p>
        </Section>
        <button type="button" onClick={onClose} className="h-14 rounded-lg bg-sign text-lg font-bold text-white">Schließen</button>
      </div>
    </dialog>
  )
}
