import { ShieldAlert } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { TrustInstructions } from './TrustInstructions'

export function TrustPrompt() {
  return (
    <Card className="border-amber-200 dark:border-amber-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <ShieldAlert className="h-5 w-5" />
          Trust Required
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">
          Your iPhone is connected but not yet trusted. PhoneCheck AI needs you to authorize this computer on your device to read diagnostic information.
        </p>
        <TrustInstructions />
      </CardContent>
    </Card>
  )
}
