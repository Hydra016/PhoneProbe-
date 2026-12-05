import { Smartphone } from 'lucide-react'
import type { Device, DiagnosticResult } from '../../../shared/types'
import { Card, CardContent } from '../ui/card'
import { StatusBadge } from '../diagnostics/StatusBadge'

interface DeviceSummaryCardProps {
  device: Device
  diagnostics: DiagnosticResult[]
}

export function DeviceSummaryCard({ device, diagnostics }: DeviceSummaryCardProps) {
  // Find specific diagnostics
  const storage = diagnostics.find(d => d.id === 'storage-capacity')
  const battery = diagnostics.find(d => d.id === 'battery-level')
  const osVersion = diagnostics.find(d => d.id === 'os-version')

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start gap-6">
          <div className="w-20 h-28 bg-muted rounded-xl flex items-center justify-center">
            <Smartphone className="w-10 h-10 text-muted-foreground" />
          </div>
          
          <div className="flex-1">
            <h2 className="text-xl font-semibold">{device.marketingName}</h2>
            <p className="text-sm text-muted-foreground mb-4">{device.name}</p>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">iOS Version</p>
                <p className="text-sm font-medium">
                  {osVersion?.value || device.osVersion || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Storage</p>
                <p className="text-sm font-medium">
                  {storage?.value || 'Unknown'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Battery</p>
                <p className="text-sm font-medium">
                  {battery?.value || 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Status</p>
                <StatusBadge 
                  status={device.connectionStatus === 'connected' ? 'PASS' : 'WARNING'} 
                />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
