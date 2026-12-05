import { FlaskConical } from 'lucide-react'
import { useDemo } from '../../contexts/DemoContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { Switch } from '../ui/switch'

export function DemoToggle() {
  const { isDemo, setIsDemo } = useDemo()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5" />
          Demo Mode
        </CardTitle>
        <CardDescription>
          Test the app with simulated device data
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Enable Demo Mode</p>
            <p className="text-xs text-muted-foreground">
              Shows a simulated iPhone 17 with example diagnostics
            </p>
          </div>
          <Switch
            checked={isDemo}
            onCheckedChange={setIsDemo}
            aria-label="Toggle demo mode"
          />
        </div>
        
        {isDemo && (
          <div className="mt-4 p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
            <p className="text-xs text-amber-800 dark:text-amber-200">
              Demo mode is active. All device data shown is simulated and clearly labeled as "Demo Simulated".
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
