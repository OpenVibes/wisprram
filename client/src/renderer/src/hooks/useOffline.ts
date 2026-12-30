import { useEffect, useState } from 'react'
import type { OfflineStatus } from '../../../shared/ipc'

export function getOfflineBridge(): NonNullable<typeof window.wisprram.offline> | undefined {
  return typeof window !== 'undefined' ? window.wisprram?.offline : undefined
}

/** Live state of offline dictation; null while loading or when this build has none. */
export function useOffline(): OfflineStatus | null {
  const [status, setStatus] = useState<OfflineStatus | null>(null)
  useEffect(() => {
    const b = getOfflineBridge()
    if (!b) return
    let alive = true
    b.status().then((s) => alive && setStatus((cur) => cur ?? s)).catch(() => undefined)
    const off = b.onStatus(setStatus)
    return () => {
      alive = false
      off()
    }
  }, [])
  return status
}
