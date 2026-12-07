import { useDevice } from '../contexts/DeviceContext'
import { DiagnosticSection } from '../components/diagnostics/DiagnosticSection'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Smartphone } from 'lucide-react'
import type { DiagnosticResult } from '../../shared/types'

export function DeviceInfo() {
  const { device, diagnostics, isLoading } = useDevice()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading diagnostics...</p>
        </div>
      </div>
    )
  }

  if (!device) {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="max-w-md text-center">
          <CardHeader>
            <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Smartphone className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>No Device Connected</CardTitle>
            <CardDescription>
              Connect a phone to view device information.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  // Group diagnostics by category
  const categories: { title: string; ids: string[] }[] = [
    {
      title: 'Identity',
      ids: ['device-model', 'hardware-model', 'manufacturer', 'serial-number', 'imei', 'imei-2', 'model-number-type', 'sales-region']
    },
    {
      title: 'System',
      ids: ['os-version', 'security-patch', 'activation-status', 'bootloader-status', 'knox-warranty']
    },
    {
      title: 'Wireless & Sensors',
      ids: ['wifi-chip', 'bluetooth-chip', 'cellular-modem', 'wifi-status', 'signal-strength', 'sensors', 'cameras', 'display']
    },
    {
      title: 'Storage',
      ids: ['storage-capacity', 'storage-available']
    },
    {
      title: 'Battery',
      ids: ['battery-level', 'battery-health', 'battery-max-capacity', 'battery-cycle-count', 'charging-status']
    },
    {
      title: 'Carrier',
      ids: ['sim-status', 'sim-tray', 'carrier-lock']
    }
  ]

  const groupedDiagnostics = categories.map(category => ({
    title: category.title,
    results: category.ids
      .map(id => diagnostics.find(d => d.id === id))
      .filter((d): d is DiagnosticResult => d !== undefined)
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Device Information</h1>
        <p className="text-sm text-muted-foreground">
          {device.marketingName} — {device.name}
        </p>
      </div>

      <div className="grid gap-6">
        {groupedDiagnostics.filter(group => group.results.length > 0).map(group => (
          <DiagnosticSection
            key={group.title}
            title={group.title}
            results={group.results}
          />
        ))}
      </div>

      {diagnostics.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              {device.connectionStatus === 'connected-untrusted'
                ? 'Trust the device on your iPhone to view diagnostics.'
                : 'No diagnostic information available.'}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
