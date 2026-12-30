import { useState } from 'react'
import { useApp } from '../app/AppContext'
import { errorMessage } from '../lib/format'
import { Icon } from './Icon'
import { useToast } from './Toast'
import { Button } from './ui'

/** On every page while macOS keeps the dictation key from us. It goes away by itself once access is given. */
export function KeyNotice(): React.JSX.Element | null {
  const { status } = useApp()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!status?.keyBlocked) return null

  const allow = async (): Promise<void> => {
    setBusy(true)
    try {
      if ((await window.wisprram.permissions.request('accessibility')) !== 'granted') await window.wisprram.permissions.openSettings('accessibility')
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="callout callout-warn key-notice" role="alert">
      <Icon name="alert" size={16} />
      <div className="key-notice-text">
        <strong>WisprRam can’t hear your dictation key.</strong>
        <span>Switch WisprRam on under Accessibility in System Settings. Already on? Remove it there with the minus button, then add it again.</span>
      </div>
      <Button size="sm" variant="primary" busy={busy} onClick={() => void allow()}>
        Open Accessibility
      </Button>
    </div>
  )
}
