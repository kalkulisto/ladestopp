import { useEffect, useRef, useState } from 'react'
import type { ApiKeys } from '../lib/settings'

interface Props {
  keys: ApiKeys
  onSave: (keys: ApiKeys) => void
  onClose: () => void
}

const FIELDS = [
  {
    id: 'ocm',
    label: 'Open Charge Map',
    hint: 'Nur für Strecken im Ausland. In Deutschland kommen die Säulen aus dem Register der Bundesnetzagentur.',
    url: 'https://openchargemap.org/profile/applications',
  },
  {
    id: 'ors',
    label: 'OpenRouteService',
    hint: 'Empfohlen für Route und Adresssuche. Ohne Schlüssel laufen freie Demo-Dienste ohne Garantie.',
    url: 'https://account.heigit.org',
  },
] as const

export function SettingsDialog({ keys, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(keys)

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="settings-title"
      className="m-auto w-[min(100%-2rem,30rem)] rounded-lg bg-asphalt p-5 text-ink backdrop:bg-black/60"
    >
      <h2 id="settings-title" className="mb-4 text-2xl font-bold">Einstellungen</h2>
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          onSave({ ocm: draft.ocm.trim(), ors: draft.ors.trim() })
        }}
      >
        {FIELDS.map((f) => (
          <div key={f.id}>
            <label htmlFor={f.id} className="font-bold">{f.label}, API-Schlüssel</label>
            <p id={`${f.id}-hint`} className="mb-1 text-base text-ink-soft">
              {f.hint}{' '}
              <a href={f.url} target="_blank" rel="noreferrer" className="text-route underline underline-offset-2">
                Schlüssel holen
              </a>
            </p>
            <input
              id={f.id}
              aria-describedby={`${f.id}-hint`}
              value={draft[f.id]}
              onChange={(e) => setDraft({ ...draft, [f.id]: e.target.value })}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-14 w-full rounded-lg border border-line bg-panel px-4"
            />
          </div>
        ))}
        <p className="text-base text-ink-soft">Die Schlüssel bleiben in diesem Browser gespeichert.</p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose} className="h-14 rounded-lg border border-line font-bold">Abbrechen</button>
          <button type="submit" className="h-14 rounded-lg bg-sign font-bold text-white">Speichern</button>
        </div>
      </form>
    </dialog>
  )
}
