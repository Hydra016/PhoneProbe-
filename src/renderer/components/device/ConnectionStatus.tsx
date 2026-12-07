import { useEffect, useState } from 'react'
import { useDevice } from '../../contexts/DeviceContext'
import { getElectronAPI } from '../../lib/electron-api'
import { cn } from '../../lib/utils'
import type { ConnectionSetupStatus } from '../../../shared/ipc-channels'

export function ConnectionStatus() {
  const { device, isLoading } = useDevice()
  const [setup, setSetup] = useState<ConnectionSetupStatus | null>(null)

  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return
    api.getConnectionStatus().then(setSetup).catch(() => undefined)
    return api.onConnectionStatus(setSetup)
  }, [])

  if (setup?.phase === 'starting') {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-500 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky-500" />
        </span>
        <span>Setting up iPhone connection…</span>
      </div>
    )
  }

  if (setup?.phase === 'error') {
    return (
      <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400" title={setup.message}>
        <span className="relative flex h-2.5 w-2.5">
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
        </span>
        <span>Connection setup issue</span>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-muted-foreground opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-muted-foreground" />
        </span>
        <span>Checking…</span>
      </div>
    )
  }

  if (!device) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="relative flex h-2.5 w-2.5">
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-muted-foreground" />
        </span>
        <span>No phone connected</span>
      </div>
    )
  }

  const statusConfig = {
    connected: {
      color: 'bg-green-500',
      text: device.type === 'android' ? 'Android connected' : 'iPhone connected',
      pulse: false
    },
    'connected-untrusted': {
      color: 'bg-amber-500',
      text: device.type === 'android' ? 'Allow USB debugging' : 'Trust required',
      pulse: true
    },
    disconnected: {
      color: 'bg-muted-foreground',
      text: 'Disconnected',
      pulse: false
    }
  }

  const config = statusConfig[device.connectionStatus]

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="relative flex h-2.5 w-2.5">
        {config.pulse && (
          <span className={cn(
            'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
            config.color
          )} />
        )}
        <span className={cn(
          'relative inline-flex rounded-full h-2.5 w-2.5',
          config.color
        )} />
      </span>
      <span className={device.connectionStatus === 'connected' ? 'text-foreground' : 'text-muted-foreground'}>
        {config.text}
      </span>
    </div>
  )
}
