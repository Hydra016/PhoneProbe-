import { DependencyStatus } from '../components/settings/DependencyStatus'
import { DemoToggle } from '../components/settings/DemoToggle'
import { ThemeToggle } from '../components/settings/ThemeToggle'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'

export function Settings() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure PhoneCheck AI preferences
        </p>
      </div>

      <DependencyStatus />
      <DemoToggle />
      <ThemeToggle />

      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
          <CardDescription>
            PhoneCheck AI — Used smartphone inspection tool
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Version</dt>
              <dd className="font-medium">0.1.0</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Phase</dt>
              <dd className="font-medium">1 — Foundation</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Platform Support</dt>
              <dd className="font-medium">iOS (via libimobiledevice)</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}
