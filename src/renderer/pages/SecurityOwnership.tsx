import { useState, useEffect } from 'react'
import { Shield, ExternalLink, Check, X, AlertTriangle, HelpCircle, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { useDevice } from '../contexts/DeviceContext'
import { useDemo } from '../contexts/DemoContext'
import { getElectronAPI } from '../lib/electron-api'
import type { SecurityVerification } from '../../shared/types/security'
import { createDefaultSecurityVerification, LATVIA_MANUAL_CHECK_LINKS } from '../../shared/types/security'

type VerificationStatus = 'pass' | 'fail' | 'warning' | 'unknown'

interface StatusIndicatorProps {
  status: VerificationStatus
  label: string
  description: string
  source: string | null
}

function StatusIndicator({ status, label, description, source }: StatusIndicatorProps) {
  const getStatusIcon = () => {
    switch (status) {
      case 'pass':
        return <Check className="h-4 w-4 text-green-600" />
      case 'fail':
        return <X className="h-4 w-4 text-red-600" />
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-600" />
      case 'unknown':
        return <HelpCircle className="h-4 w-4 text-muted-foreground" />
    }
  }

  const getStatusColor = () => {
    switch (status) {
      case 'pass':
        return 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800'
      case 'fail':
        return 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800'
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950/30 dark:border-yellow-800'
      case 'unknown':
        return 'bg-muted border-border'
    }
  }

  return (
    <div className={`p-4 rounded-lg border ${getStatusColor()}`}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5">
          {getStatusIcon()}
        </div>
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

interface ManualCheckLinkProps {
  label: string
  url: string
  description: string
}

function ManualCheckLink({ label, url, description }: ManualCheckLinkProps) {
  const handleClick = () => {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <button
      onClick={handleClick}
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

export function SecurityOwnership() {
  const { device } = useDevice()
  const { isDemo } = useDemo()
  const [security, setSecurity] = useState<SecurityVerification>(createDefaultSecurityVerification())
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!device) return

    const fetchSecurityStatus = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const api = getElectronAPI()
        if (api) {
          const status = await api.getSecurityStatus(device.id)
          setSecurity(status)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch security status')
        console.error('[SecurityOwnership] Error fetching security status:', err)
      } finally {
        setIsLoading(false)
      }
    }

    fetchSecurityStatus()
  }, [device])

  const getActivationLockStatus = (): { status: VerificationStatus; description: string } => {
    switch (security.activationLockStatus) {
      case 'unlocked':
        return { status: 'pass', description: 'Activation Lock is OFF. Device can be set up without original owner.' }
      case 'locked':
        return { status: 'fail', description: 'Activation Lock is ON. Original owner credentials required. DO NOT PURCHASE.' }
      case 'unknown':
        return { status: 'unknown', description: 'Could not verify via USB. Check manually using Apple\'s coverage checker.' }
    }
  }

  const getFindMyStatus = (): { status: VerificationStatus; description: string } => {
    switch (security.findMyStatus) {
      case 'disabled':
        return { status: 'pass', description: 'Find My is disabled. Device is ready for new ownership.' }
      case 'enabled':
        return { status: 'warning', description: 'Find My is enabled. Ask seller to disable before purchasing.' }
      case 'unknown':
        return { status: 'unknown', description: 'Could not verify via USB. Check device settings directly.' }
    }
  }

  const getMDMStatus = (): { status: VerificationStatus; description: string } => {
    if (security.mdmEnrolled === null) {
      return { status: 'unknown', description: 'Could not determine MDM enrollment status.' }
    }
    if (security.mdmEnrolled) {
      return { status: 'fail', description: 'Device is MDM enrolled. May be a corporate device with restrictions.' }
    }
    return { status: 'pass', description: 'No MDM enrollment detected. Device is not managed.' }
  }

  const getCarrierLockStatus = (): { status: VerificationStatus; description: string } => {
    switch (security.carrierLockStatus) {
      case 'unlocked':
        return { status: 'pass', description: 'Device is carrier unlocked. Works with any SIM card.' }
      case 'locked':
        return { status: 'warning', description: 'Device is carrier locked. May only work with specific carriers.' }
      case 'unknown':
        return { status: 'unknown', description: 'Could not verify carrier lock status. Test with your SIM card.' }
    }
  }

  const getIMEIStatus = (): { status: VerificationStatus; description: string } => {
    switch (security.imeiBlacklistStatus) {
      case 'clean':
        return { status: 'pass', description: 'IMEI is clean. No reported issues.' }
      case 'blacklisted':
        return { status: 'fail', description: 'IMEI is BLACKLISTED. Device may be stolen/lost. DO NOT PURCHASE.' }
      case 'unknown':
        return { status: 'unknown', description: 'Cannot verify via USB. Use external IMEI check services.' }
    }
  }

  if (!device) {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="max-w-md text-center">
          <CardHeader>
            <Shield className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <CardTitle>No Device Connected</CardTitle>
            <CardDescription>
              Connect an iPhone to verify security and ownership status.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const activationLock = getActivationLockStatus()
  const findMy = getFindMyStatus()
  const mdm = getMDMStatus()
  const carrierLock = getCarrierLockStatus()
  const imei = getIMEIStatus()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Security & Ownership</h1>
        <p className="text-sm text-muted-foreground">
          Verify device security status before purchasing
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
          <span className="ml-3 text-muted-foreground">Checking security status...</span>
        </div>
      ) : (
        <>
          {/* Critical Checks */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Critical Ownership Checks</CardTitle>
              <CardDescription>
                These checks must pass before considering purchase
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <StatusIndicator
                status={activationLock.status}
                label="Activation Lock"
                description={activationLock.description}
                source={security.verificationSources.activationLock}
              />
              <StatusIndicator
                status={imei.status}
                label="IMEI Blacklist Status"
                description={imei.description}
                source={security.verificationSources.imeiBlacklist}
              />
              <StatusIndicator
                status={mdm.status}
                label="MDM Enrollment"
                description={mdm.description}
                source={security.verificationSources.mdm}
              />
            </CardContent>
          </Card>

          {/* Additional Checks */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Additional Checks</CardTitle>
              <CardDescription>
                Important but not necessarily deal-breakers
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <StatusIndicator
                status={findMy.status}
                label="Find My iPhone"
                description={findMy.description}
                source={security.verificationSources.findMy}
              />
              <StatusIndicator
                status={carrierLock.status}
                label="Carrier Lock"
                description={carrierLock.description}
                source={security.verificationSources.carrierLock}
              />
            </CardContent>
          </Card>

          {/* Manual Verification Links */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Manual Verification</CardTitle>
              <CardDescription>
                Use these services to verify status that cannot be checked via USB
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <ManualCheckLink
                  label="Apple Coverage Check"
                  url={security.manualCheckLinks.appleCoverage}
                  description="Official Apple tool to check coverage and Activation Lock"
                />
                <ManualCheckLink
                  label="Numuri.lv IMEI Check"
                  url={security.manualCheckLinks.imeiCheck}
                  description="Latvia database for checking IMEI status"
                />
                <ManualCheckLink
                  label="LMT Carrier Check"
                  url={security.manualCheckLinks.lmtCheck}
                  description="LMT Latvia carrier services"
                />
                <ManualCheckLink
                  label="Tele2 Carrier Check"
                  url={security.manualCheckLinks.tele2Check}
                  description="Tele2 Latvia carrier services"
                />
                <ManualCheckLink
                  label="Bite Carrier Check"
                  url={security.manualCheckLinks.biteCheck}
                  description="Bite Latvia carrier services"
                />
              </div>
            </CardContent>
          </Card>

          {/* Instructions for Unknown Statuses */}
          {(activationLock.status === 'unknown' || imei.status === 'unknown') && (
            <Card className="border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/30">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-600" />
                  Important: Manual Verification Required
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-sm">
                  {activationLock.status === 'unknown' && (
                    <div>
                      <p className="font-medium">To verify Activation Lock:</p>
                      <ol className="list-decimal list-inside mt-2 space-y-1 text-muted-foreground">
                        <li>Ask the seller to sign out of iCloud on the device</li>
                        <li>Go to Settings → [Name] → Sign Out</li>
                        <li>Verify at checkcoverage.apple.com using the serial number</li>
                        <li>Factory reset should complete without asking for Apple ID</li>
                      </ol>
                    </div>
                  )}
                  {imei.status === 'unknown' && (
                    <div>
                      <p className="font-medium">To verify IMEI status:</p>
                      <ol className="list-decimal list-inside mt-2 space-y-1 text-muted-foreground">
                        <li>Find IMEI in Settings → General → About</li>
                        <li>Check on numuri.lv or other IMEI databases</li>
                        <li>Ask if device has any outstanding payments</li>
                        <li>Request proof of original purchase if possible</li>
                      </ol>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
