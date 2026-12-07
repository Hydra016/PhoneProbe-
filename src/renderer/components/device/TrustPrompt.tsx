import { ShieldAlert } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { TrustInstructions } from './TrustInstructions'
import { useDevice } from '../../contexts/DeviceContext'

export function TrustPrompt() {
  const { device } = useDevice()
  const isAndroid = device?.type === 'android'

  return (
    <Card className="border-amber-200 dark:border-amber-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <ShieldAlert className="h-5 w-5" />
          {isAndroid ? 'Allow USB debugging' : 'Trust Required'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">
          {isAndroid
            ? 'Your Android phone is connected but has not allowed USB debugging for this computer yet. Authorize it on the phone to continue.'
            : 'Your iPhone is connected but not yet trusted. PhoneCheck AI needs you to authorize this computer on your device to read diagnostic information.'}
        </p>
        <TrustInstructions platform={isAndroid ? 'android' : 'ios'} />
      </CardContent>
    </Card>
  )
}
