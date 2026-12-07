import { useState, useEffect } from 'react'
import { Search, ExternalLink, Check, X, AlertTriangle, Info, Copy, CheckCircle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { Button } from '../ui/button'
import { getElectronAPI } from '../../lib/electron-api'
import type { IMEIValidationResult, BlacklistCheckService } from '../../../shared/ipc-channels'

interface IMEIVerificationProps {
  initialIMEI?: string | null
}

export function IMEIVerification({ initialIMEI }: IMEIVerificationProps) {
  const [imei, setIMEI] = useState(initialIMEI || '')
  const [validation, setValidation] = useState<IMEIValidationResult | null>(null)
  const [blacklistServices, setBlacklistServices] = useState<BlacklistCheckService[]>([])
  const [isValidating, setIsValidating] = useState(false)
  const [copied, setCopied] = useState(false)

  // Load blacklist services on mount
  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return

    // Get services for Latvia by default
    api.getIMEIBlacklistServices('Latvia').then(services => {
      setBlacklistServices(services)
    })
  }, [])

  // Auto-validate when initialIMEI changes
  useEffect(() => {
    if (initialIMEI && initialIMEI !== imei) {
      setIMEI(initialIMEI)
      handleValidate(initialIMEI)
    }
  }, [initialIMEI])

  const handleValidate = async (imeiToValidate?: string) => {
    const api = getElectronAPI()
    if (!api) return

    const targetIMEI = imeiToValidate || imei
    if (!targetIMEI.trim()) return

    setIsValidating(true)
    try {
      const result = await api.validateIMEI(targetIMEI.trim())
      setValidation(result)
    } catch (error) {
      console.error('IMEI validation error:', error)
    } finally {
      setIsValidating(false)
    }
  }

  const handleCopyIMEI = () => {
    if (validation?.imei) {
      navigator.clipboard.writeText(validation.imei)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const openBlacklistService = (service: BlacklistCheckService) => {
    // Try to open with IMEI pre-filled if supported
    let url = service.url
    if (validation?.imei) {
      if (service.name === 'Swappa ESN Check') {
        url = `https://swappa.com/esn?esn=${validation.imei}`
      } else if (service.name === 'IMEI.info') {
        url = `https://www.imei.info/check/?imei=${validation.imei}`
      }
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-5 w-5" />
          IMEI Verification
        </CardTitle>
        <CardDescription>
          Validate IMEI format and check blacklist status using external services
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* IMEI Input */}
        <div className="space-y-2">
          <label className="text-sm font-medium">IMEI Number</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={imei}
              onChange={(e) => setIMEI(e.target.value.replace(/[^\d\s\-]/g, ''))}
              placeholder="Enter 15-digit IMEI"
              className="flex-1 px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              maxLength={20}
            />
            <Button
              onClick={() => handleValidate()}
              disabled={!imei.trim() || isValidating}
            >
              {isValidating ? 'Checking...' : 'Validate'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Find IMEI: Dial *#06# on the phone, or check Settings → General → About (iOS) / Settings → About Phone (Android)
          </p>
        </div>

        {/* Validation Result */}
        {validation && (
          <div className="space-y-4">
            {/* Format Validation */}
            <div className={`p-4 rounded-lg border ${
              validation.isValid 
                ? 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800'
                : 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800'
            }`}>
              <div className="flex items-start gap-3">
                {validation.isValid ? (
                  <Check className="h-5 w-5 text-green-600 mt-0.5" />
                ) : (
                  <X className="h-5 w-5 text-red-600 mt-0.5" />
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {validation.isValid ? 'Valid IMEI Format' : 'Invalid IMEI'}
                    </span>
                    {validation.isValid && (
                      <button
                        onClick={handleCopyIMEI}
                        className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                      >
                        {copied ? (
                          <>
                            <CheckCircle className="h-3 w-3" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {validation.isValid 
                      ? `IMEI: ${validation.imei.substring(0, 8)}****${validation.imei.substring(12)}`
                      : validation.isFormatValid 
                        ? 'Checksum validation failed. This IMEI may be incorrect.'
                        : 'IMEI must be exactly 15 digits.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Device Info from TAC */}
            {validation.isValid && (validation.manufacturer || validation.reportingBody) && (
              <div className="p-4 rounded-lg border bg-muted/30">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-primary mt-0.5" />
                  <div className="space-y-2">
                    <span className="font-medium">Device Information (from TAC)</span>
                    <div className="text-sm space-y-1">
                      {validation.manufacturer && (
                        <p>
                          <span className="text-muted-foreground">Manufacturer:</span>{' '}
                          {validation.manufacturer}
                        </p>
                      )}
                      {validation.modelHint && (
                        <p>
                          <span className="text-muted-foreground">Model:</span>{' '}
                          {validation.modelHint}
                        </p>
                      )}
                      {validation.reportingBody && (
                        <p>
                          <span className="text-muted-foreground">Certified by:</span>{' '}
                          {validation.reportingBody}
                        </p>
                      )}
                      <p>
                        <span className="text-muted-foreground">TAC:</span>{' '}
                        {validation.tac}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Blacklist Warning */}
            <div className="p-4 rounded-lg border bg-yellow-50 border-yellow-200 dark:bg-yellow-950/30 dark:border-yellow-800">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                <div>
                  <span className="font-medium">Blacklist Check Required</span>
                  <p className="text-sm text-muted-foreground mt-1">
                    IMEI format validation doesn't guarantee the device isn't stolen or blacklisted.
                    Use the services below to verify the IMEI against carrier and law enforcement databases.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Blacklist Check Services */}
        <div className="space-y-3">
          <h4 className="font-medium text-sm">Check Blacklist Status</h4>
          <p className="text-xs text-muted-foreground">
            Click a service below to check if this IMEI is reported stolen or blocked.
            Free services may have limited coverage.
          </p>
          <div className="grid gap-2">
            {blacklistServices.map((service) => (
              <button
                key={service.name}
                onClick={() => openBlacklistService(service)}
                className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors text-left"
              >
                <ExternalLink className="h-4 w-4 text-primary shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{service.name}</span>
                    <span className="text-xs text-muted-foreground px-1.5 py-0.5 bg-muted rounded">
                      {service.region}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {service.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Important Note */}
        <div className="p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
          <strong>Important:</strong> A clean IMEI check doesn't guarantee the phone isn't stolen or has no outstanding payments.
          Always verify ownership with the seller and check for Activation Lock / FRP before purchasing.
        </div>
      </CardContent>
    </Card>
  )
}
