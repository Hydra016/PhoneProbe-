import { useDevice } from '../../contexts/DeviceContext'
import { cn } from '../../lib/utils'

export function ConnectionStatus() {
  const { device, isLoading } = useDevice()

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-muted-foreground opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-muted-foreground" />
        </span>
        <span>Checking...</span>
      </div>
    )
  }

  if (!device) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="relative flex h-2.5 w-2.5">
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-muted-foreground" />
        </span>
        <span>No device connected</span>
      </div>
    )
  }

  const statusConfig = {
    connected: {
      color: 'bg-green-500',
      text: 'Connected',
      pulse: false
    },
    'connected-untrusted': {
      color: 'bg-amber-500',
      text: 'Trust required',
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
