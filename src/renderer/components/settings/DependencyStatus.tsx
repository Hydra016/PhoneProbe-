import { useEffect, useState } from 'react'
import { CheckCircle, XCircle, Terminal, Package } from 'lucide-react'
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
            Phone tools
          </CardTitle>
          <CardDescription>Checking bundled tools...</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (!status) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Terminal className="h-5 w-5" />
          Phone tools
        </CardTitle>
        <CardDescription>
          {status.toolsBundled
            ? 'Included with the app — no Homebrew or Android SDK needed'
            : 'Not bundled yet (development build)'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
            <Package className="h-3 w-3" />
            iPhone: {status.iosBackend === 'none' ? 'unavailable' : status.iosBackend}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
            <Package className="h-3 w-3" />
            Android: {status.androidBackend === 'none' ? 'unavailable' : status.androidBackend}
          </span>
        </div>

        <div className="space-y-2">
          {status.tools.map(tool => (
            <div
              key={tool.tool}
              className="flex items-center justify-between py-2 px-3 rounded-md bg-muted/50 gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                {tool.installed ? (
                  <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                )}
                <code className="text-sm font-mono truncate">{tool.tool}</code>
                {tool.source === 'bundled' && (
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground shrink-0">bundled</span>
                )}
              </div>
              <span className="text-xs text-muted-foreground truncate max-w-[45%] text-right">
                {tool.installed ? tool.path : 'Not found'}
              </span>
            </div>
          ))}
        </div>

        {!status.allInstalled && <InstallGuide />}
      </CardContent>
    </Card>
  )
}
