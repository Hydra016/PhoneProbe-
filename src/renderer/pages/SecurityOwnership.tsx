import { useState, useEffect } from 'react'
import { Shield, ExternalLink, Check, X, AlertTriangle, HelpCircle, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { useDevice } from '../contexts/DeviceContext'
import { getElectronAPI } from '../lib/electron-api'
import { IMEIVerification } from '../components/security/IMEIVerification'
import type { SecurityStatusResult } from '../../shared/types/android-security'
import type { SecurityVerification } from '../../shared/types/security'
import type { AndroidSecurityVerification } from '../../shared/types/android-security'
import { LATVIA_MANUAL_CHECK_LINKS } from '../../shared/types/security'

type VerificationStatus = 'pass' | 'fail' | 'warning' | 'unknown'

interface StatusIndicatorProps {
  status: VerificationStatus
  label: string
  description: string
  source?: string | null
}

function StatusIndicator({ status, label, description, source }: StatusIndicatorProps) {
  const icon = {
    pass: <Check className="h-4 w-4 text-green-600" />,
    fail: <X className="h-4 w-4 text-red-600" />,
    warning: <AlertTriangle className="h-4 w-4 text-yellow-600" />,
    unknown: <HelpCircle className="h-4 w-4 text-muted-foreground" />
  }[status]

  const color = {
    pass: 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800',
    fail: 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800',
    warning: 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950/30 dark:border-yellow-800',
    unknown: 'bg-muted border-border'
  }[status]

  return (
    <div className={`p-4 rounded-lg border ${color}`}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium">{label}</span>
            {source && (
              <span className="text-xs text-muted-foreground px-1.5 py-0.5 bg-background rounded">
                via {source}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>
      </div>
    </div>
  )
}

function ManualCheckLink({ label, url, description }: { label: string; url: string; description: string }) {
  return (
    <button
      onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
      className="flex items-start gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors text-left w-full"
    >
      <ExternalLink className="h-4 w-4 mt-0.5 text-primary" />
      <div className="flex-1 min-w-0">
        <span className="font-medium text-sm">{label}</span>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
    </button>
  )
}

function IosSecurityView({ security }: { security: SecurityVerification }) {
  const activation = {
    unlocked: { status: 'pass' as const, description: 'Activation Lock is OFF. Device can be set up without the original owner.' },
    locked: { status: 'fail' as const, description: 'Activation Lock is ON. Original owner credentials required. Do not buy.' },
    unknown: { status: 'unknown' as const, description: 'Could not verify via USB. Check manually using Apple\'s coverage checker.' }
  }[security.activationLockStatus]

  const findMy = {
    disabled: { status: 'pass' as const, description: 'Find My is disabled. Device is ready for new ownership.' },
    enabled: { status: 'warning' as const, description: 'Find My is enabled. Ask the seller to disable it before purchasing.' },
    unknown: { status: 'unknown' as const, description: 'Could not verify via USB. Check Settings → [name] → Find My on the phone.' }
  }[security.findMyStatus]

  const mdm = security.mdmEnrolled === null
    ? { status: 'unknown' as const, description: 'Could not determine MDM enrollment status.' }
    : security.mdmEnrolled
      ? { status: 'fail' as const, description: 'Device is MDM enrolled. It may be a corporate phone with remote lock.' }
      : { status: 'pass' as const, description: 'No MDM enrollment detected.' }

  const carrier = {
    unlocked: { status: 'pass' as const, description: 'Carrier unlocked. Works with any SIM.' },
    locked: { status: 'warning' as const, description: 'Carrier locked. May only work with one network.' },
    unknown: { status: 'unknown' as const, description: 'Could not verify. Test with your own SIM.' }
  }[security.carrierLockStatus]

  const imei = {
    clean: { status: 'pass' as const, description: 'IMEI is clean.' },
    blacklisted: { status: 'fail' as const, description: 'IMEI is blacklisted. Do not buy.' },
    unknown: { status: 'unknown' as const, description: 'Cannot verify via USB. Use an IMEI check service.' }
  }[security.imeiBlacklistStatus]

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Critical ownership checks</CardTitle>
          <CardDescription>These should be clear before you buy</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <StatusIndicator status={activation.status} label="Activation Lock" description={activation.description} source={security.verificationSources.activationLock} />
          <StatusIndicator status={imei.status} label="IMEI blacklist" description={imei.description} source={security.verificationSources.imeiBlacklist} />
          <StatusIndicator status={mdm.status} label="MDM enrollment" description={mdm.description} source={security.verificationSources.mdm} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Additional checks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <StatusIndicator status={findMy.status} label="Find My iPhone" description={findMy.description} source={security.verificationSources.findMy} />
          <StatusIndicator status={carrier.status} label="Carrier lock" description={carrier.description} source={security.verificationSources.carrierLock} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Manual verification</CardTitle>
          <CardDescription>Checks that cannot be done over USB</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ManualCheckLink label="Apple Coverage Check" url={security.manualCheckLinks.appleCoverage} description="Official Apple tool for coverage and Activation Lock" />
            <ManualCheckLink label="Numuri.lv IMEI Check" url={security.manualCheckLinks.imeiCheck} description="Latvia IMEI database" />
            <ManualCheckLink label="LMT" url={security.manualCheckLinks.lmtCheck} description="LMT Latvia" />
            <ManualCheckLink label="Tele2" url={security.manualCheckLinks.tele2Check} description="Tele2 Latvia" />
            <ManualCheckLink label="Bite" url={security.manualCheckLinks.biteCheck} description="Bite Latvia" />
          </div>
        </CardContent>
      </Card>
    </>
  )
}

function AndroidSecurityView({ security }: { security: AndroidSecurityVerification }) {
  const encryption = {
    encrypted: { status: 'pass' as const, description: 'Device storage is encrypted.' },
    unencrypted: { status: 'warning' as const, description: 'Device storage is not encrypted.' },
    unsupported: { status: 'unknown' as const, description: 'Encryption is not supported on this device.' },
    unknown: { status: 'unknown' as const, description: 'Could not read encryption status.' }
  }[security.encryptionStatus]

  const bootloader = {
    green: { status: 'pass' as const, description: 'Bootloader locked with verified boot.' },
    yellow: { status: 'warning' as const, description: 'Bootloader locked with a custom key.' },
    orange: { status: 'warning' as const, description: 'Bootloader is unlocked — custom firmware or rooting is possible.' },
    red: { status: 'fail' as const, description: 'Verified boot failed. Firmware may be compromised.' },
    unknown: { status: 'unknown' as const, description: 'Could not read bootloader status.' }
  }[security.bootloaderStatus]

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Device integrity</CardTitle>
          <CardDescription>Read over USB</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <StatusIndicator status={encryption.status} label="Encryption" description={encryption.description} source={security.verificationSources.encryption} />
          <StatusIndicator status={bootloader.status} label="Bootloader" description={bootloader.description} source={security.verificationSources.bootloader} />
          <StatusIndicator
            status={security.usbDebuggingEnabled ? 'warning' : 'pass'}
            label="USB debugging"
            description={security.usbDebuggingEnabled
              ? 'USB debugging is on (expected while checking). Turn it off after you finish.'
              : 'USB debugging is off.'}
            source={security.verificationSources.usbDebugging}
          />
        </CardContent>
      </Card>

      <Card className="border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/30">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-yellow-600" />
            Check by hand before paying
          </CardTitle>
          <CardDescription>
            Android does not expose account locks over USB
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <p className="font-medium">Google account / Factory Reset Protection</p>
            <ol className="list-decimal list-inside mt-2 space-y-1 text-muted-foreground">
              {security.manualVerificationSteps.googleFrp.map(step => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
          {security.isSamsung && security.manualVerificationSteps.samsungAccount && (
            <div>
              <p className="font-medium">Samsung account</p>
              <ol className="list-decimal list-inside mt-2 space-y-1 text-muted-foreground">
                {security.manualVerificationSteps.samsungAccount.map(step => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          )}
          <div>
            <p className="font-medium">After the check</p>
            <ol className="list-decimal list-inside mt-2 space-y-1 text-muted-foreground">
              {security.manualVerificationSteps.disableUsbDebugging.map(step => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">IMEI check</CardTitle>
          <CardDescription>Dial *#06# on the phone, then check externally</CardDescription>
        </CardHeader>
        <CardContent>
          <ManualCheckLink
            label="Numuri.lv IMEI Check"
            url={LATVIA_MANUAL_CHECK_LINKS.imeiCheck}
            description="Latvia IMEI database"
          />
        </CardContent>
      </Card>
    </>
  )
}

export function SecurityOwnership() {
  const { device, diagnostics } = useDevice()
  const [result, setResult] = useState<SecurityStatusResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Extract IMEI from diagnostics
  const deviceIMEI = diagnostics.find(d => d.id === 'imei' || d.id === 'imei-1')?.value as string | undefined

  useEffect(() => {
    if (!device) {
      setResult(null)
      return
    }

    let cancelled = false
    const run = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const api = getElectronAPI()
        if (!api) return
        const status = await api.getSecurityStatus(device.id)
        if (!cancelled) setResult(status)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to fetch security status')
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    run()
    return () => { cancelled = true }
  }, [device])

  if (!device) {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="max-w-md text-center">
          <CardHeader>
            <Shield className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <CardTitle>No phone connected</CardTitle>
            <CardDescription>
              Connect an iPhone or Android phone to verify security and ownership.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Security & Ownership</h1>
        <p className="text-sm text-muted-foreground">
          {device.type === 'android' ? 'Android account and integrity checks' : 'iPhone Activation Lock and ownership checks'}
        </p>
      </div>

      {error && (
        <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30">
          <CardContent className="pt-4">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-3 text-muted-foreground">Checking security status…</span>
        </div>
      ) : result?.platform === 'android' ? (
        <AndroidSecurityView security={result.data} />
      ) : result?.platform === 'ios' ? (
        <IosSecurityView security={result.data} />
      ) : null}

      {/* IMEI Verification - extract IMEI from diagnostics */}
      <IMEIVerification initialIMEI={deviceIMEI || null} />
    </div>
  )
}
