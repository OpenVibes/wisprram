import { useState } from 'react'
import type { OfflineLanguage } from '../../../shared/ipc'
import { useApp } from '../app/AppContext'
import { getOfflineBridge, useOffline } from '../hooks/useOffline'
import { errorMessage } from '../lib/format'
import { chosenLanguages, formatSize, missingSpoken, thisComputer } from '../lib/offline'
import { Icon } from './Icon'
import { useToast } from './Toast'
import { Badge, Button, Card, IconButton, Row, Skeleton, Switch } from './ui'

/** Settings → "Offline": the speech model on this computer that takes over when the server can't be reached. */
export function OfflineCard(): React.JSX.Element | null {
  const { settings, platform, updateSettings } = useApp()
  const toast = useToast()
  const status = useOffline()
  const bridge = getOfflineBridge()
  const [pick, setPick] = useState('')
  if (!bridge || !settings || (status && !status.supported)) return null

  const here = thisComputer(platform)
  const on = settings.offlineFallback !== false
  const all = status?.languages ?? []
  const mine = chosenLanguages(all, settings.offlineLanguages)
  const rest = all.filter((l) => !mine.includes(l))
  const selected = rest.find((l) => l.code === pick)
  const spoken = missingSpoken(all, settings.language)

  const add = (l: OfflineLanguage): void => {
    setPick('')
    bridge
      .install(l.code)
      .then(async () => {
        const now = (await bridge.status()).languages.find((x) => x.code === l.code)
        if (now?.chosen && now.installed) toast(`${l.name} now works on ${here}`)
      })
      .catch((e) => toast(errorMessage(e, 'Could not add the language'), 'error'))
  }
  const run = (p: Promise<void>, fallback: string): void => void p.catch((e) => toast(errorMessage(e, fallback), 'error'))

  return (
    <Card id="sec-offline" title="Offline" description={`A small speech model on ${here} takes over when your server can't be reached, so your key always works.`}>
      <Row title="Keep dictating without the server" description="WisprRam goes back to your server by itself as soon as it answers.">
        <Switch label="Keep dictating without the server" checked={on} onChange={(v) => void updateSettings({ offlineFallback: v })} />
      </Row>

      <div className={`field ${on ? '' : 'is-off'}`}>
        <span className="field-label">Languages on {here}</span>
        {!status ? (
          <Skeleton h={48} r={12} />
        ) : mine.length === 0 ? (
          <p className="muted small recent-empty">No language yet. Add the ones you speak.</p>
        ) : (
          <ul className="saved-list lang-list">
            {mine.map((l, i) => (
              <LanguageRow
                key={l.code}
                lang={l}
                first={i === 0 && mine.length > 1}
                onAdd={() => add(l)}
                onCancel={() => run(bridge.cancel(l.code), 'Could not cancel')}
                onRemove={() => run(bridge.remove(l.code), 'Could not remove the language')}
              />
            ))}
          </ul>
        )}
        <div className="folder-row">
          <select className="input lang-pick" aria-label="Language to add" value={selected ? pick : ''} disabled={!status} onChange={(e) => setPick(e.target.value)}>
            <option value="">Add a language…</option>
            {rest.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
                {l.installed ? ' (already here)' : ` (${formatSize(l.downloadBytes)})`}
              </option>
            ))}
          </select>
          <Button icon="plus" disabled={!selected} onClick={() => selected && add(selected)}>
            {selected && !selected.installed ? `Download ${formatSize(selected.downloadBytes)}` : 'Add'}
          </Button>
        </div>
        <span className="hint">
          With more than one, WisprRam hears which one you are speaking.
          {status && status.diskBytes > 0 && ` Downloads use ${formatSize(status.diskBytes)}.`}
        </span>
      </div>

      {on && spoken && spoken.progress === undefined && (
        <div className="callout callout-warn">
          <Icon name="alert" size={16} />
          <span>
            Your spoken language is set to {spoken.name}, which isn’t on {here} yet.{' '}
            <button type="button" className="link" onClick={() => add(spoken)}>
              Add {spoken.name} ({formatSize(spoken.downloadBytes)})
            </button>
          </span>
        </div>
      )}

      <div className="callout">
        <Icon name="info" size={16} />
        <span>Offline you get the words, with punctuation. AI cleanup, your dictionary, snippets and command mode come back with your server. Languages are downloaded once from Hugging Face; your voice is never sent there.</span>
      </div>
    </Card>
  )
}

function LanguageRow({ lang, first, onAdd, onCancel, onRemove }: { lang: OfflineLanguage; first: boolean; onAdd: () => void; onCancel: () => void; onRemove: () => void }): React.JSX.Element {
  const busy = lang.progress !== undefined
  const pct = Math.round((lang.progress ?? 0) * 100)
  return (
    <li>
      <div className="saved-main lang-main">
        <p className="lang-name">
          {lang.name} {first && <Badge>Main</Badge>}
        </p>
        {busy ? (
          <span className="lang-progress" role="progressbar" aria-label={`Downloading ${lang.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <i style={{ width: `${pct}%` }} />
          </span>
        ) : (
          <span className={`small ${lang.error ? 'warn-text' : 'muted'}`}>{lang.error ?? (lang.installed ? (lang.builtIn ? 'Ready · comes with the app' : 'Ready') : 'Not downloaded')}</span>
        )}
      </div>
      {busy ? (
        <>
          <span className="muted small lang-pct">{pct}%</span>
          <Button size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </>
      ) : (
        <>
          {!lang.installed && (
            <Button size="sm" onClick={onAdd}>
              Download {formatSize(lang.downloadBytes)}
            </Button>
          )}
          <IconButton icon="x" label={`Remove ${lang.name}`} onClick={onRemove} />
        </>
      )}
    </li>
  )
}
