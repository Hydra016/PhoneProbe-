import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, Terminal } from 'lucide-react'
import { getElectronAPI, type DependencyCheckResult } from '../../lib/electron-api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/card'
import { InstallGuide } from './InstallGuide'

export function DependencyStatus() {
  const [status, setStatus] = useState<DependencyCheckResult | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const api = getElectronAPI()
    if (api) {
      api.checkDependencies()
        .then(setStatus)
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Terminal className="h-5 w-5" />
            Dependencies
          </CardTitle>
          <CardDescription>Checking installed tools...</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (!status) {
    return null
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Terminal className="h-5 w-5" />
          Dependencies
        </CardTitle>
        <CardDescription>
          libimobiledevice tools required for iOS diagnostics
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {status.tools.map(tool => (
            <div
              key={tool.tool}
              className="flex items-center justify-between py-2 px-3 rounded-md bg-muted/50"
            >
              <div className="flex items-center gap-2">
                {tool.installed ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500" />
                )}
                <code className="text-sm font-mono">{tool.tool}</code>
              </div>
              <span className="text-xs text-muted-foreground">
                {tool.installed ? tool.path : 'Not installed'}
              </span>
            </div>
          ))}
        </div>

        {!status.allInstalled && <InstallGuide />}
      </CardContent>
    </Card>
  )
}
