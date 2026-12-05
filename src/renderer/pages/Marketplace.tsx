import { useState, useEffect } from 'react'
import { ShoppingCart, AlertTriangle, Check, Info, Loader2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { useDevice } from '../contexts/DeviceContext'
import { useDemo } from '../contexts/DemoContext'
import { getElectronAPI } from '../lib/electron-api'
import type { MarketplaceListing, ListingAnalysisResult, ListingDiscrepancy } from '../../shared/types/marketplace'
import type { InspectionData } from '../../shared/types/decision'
import { createDefaultMarketplaceListing } from '../../shared/types/marketplace'
import { createDefaultInspectionData } from '../../shared/types/decision'

// Demo context values (must match main process demo data)
const DEMO_CONTEXT = {
  askingPrice: 700,
  currency: 'EUR',
  location: 'Riga, Latvia',
  advertisedBatteryHealth: 90
}

interface InputFieldProps {
  label: string
  type?: string
  value: string | number
  onChange: (value: string) => void
  placeholder?: string
  prefix?: string
  suffix?: string
}

function InputField({ label, type = 'text', value, onChange, placeholder, prefix, suffix }: InputFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      <div className="relative">
        {prefix && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
            {prefix}
          </span>
        )}
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-10' : ''}`}
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
            {suffix}
          </span>
        )}
      </div>
    </div>
  )
}

interface SelectFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
  placeholder?: string
}

function SelectField({ label, value, onChange, options, placeholder }: SelectFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}

interface DiscrepancyCardProps {
  discrepancy: ListingDiscrepancy
}

function DiscrepancyCard({ discrepancy }: DiscrepancyCardProps) {
  const getIcon = () => {
    switch (discrepancy.severity) {
      case 'critical':
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-600" />
      case 'info':
        return <Info className="h-4 w-4 text-blue-600" />
    }
  }

  const getColor = () => {
    switch (discrepancy.severity) {
      case 'critical':
        return 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30'
      case 'warning':
        return 'border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/30'
      case 'info':
        return 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/30'
    }
  }

  return (
    <div className={`p-4 rounded-lg border ${getColor()}`}>
      <div className="flex items-start gap-3">
        {getIcon()}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium capitalize">{discrepancy.field}</span>
            <span className="text-muted-foreground">
              Advertised: <span className="font-medium">{discrepancy.advertised}</span>
            </span>
            <span className="text-muted-foreground">→</span>
            <span className="text-muted-foreground">
              Actual: <span className="font-medium">{discrepancy.actual}</span>
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{discrepancy.description}</p>
        </div>
      </div>
    </div>
  )
}

const MODEL_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: 'iPhone 15 Pro Max', label: 'iPhone 15 Pro Max' },
  { value: 'iPhone 15 Pro', label: 'iPhone 15 Pro' },
  { value: 'iPhone 15 Plus', label: 'iPhone 15 Plus' },
  { value: 'iPhone 15', label: 'iPhone 15' },
  { value: 'iPhone 14 Pro Max', label: 'iPhone 14 Pro Max' },
  { value: 'iPhone 14 Pro', label: 'iPhone 14 Pro' },
  { value: 'iPhone 14 Plus', label: 'iPhone 14 Plus' },
  { value: 'iPhone 14', label: 'iPhone 14' },
  { value: 'iPhone 13 Pro Max', label: 'iPhone 13 Pro Max' },
  { value: 'iPhone 13 Pro', label: 'iPhone 13 Pro' },
  { value: 'iPhone 13', label: 'iPhone 13' },
  { value: 'iPhone 13 mini', label: 'iPhone 13 mini' },
  { value: 'iPhone 12 Pro Max', label: 'iPhone 12 Pro Max' },
  { value: 'iPhone 12 Pro', label: 'iPhone 12 Pro' },
  { value: 'iPhone 12', label: 'iPhone 12' },
  { value: 'iPhone 12 mini', label: 'iPhone 12 mini' },
  { value: 'iPhone 11 Pro Max', label: 'iPhone 11 Pro Max' },
  { value: 'iPhone 11 Pro', label: 'iPhone 11 Pro' },
  { value: 'iPhone 11', label: 'iPhone 11' },
  { value: 'iPhone SE (3rd gen)', label: 'iPhone SE (3rd gen)' },
  { value: 'iPhone SE (2nd gen)', label: 'iPhone SE (2nd gen)' },
  { value: 'iPhone XS Max', label: 'iPhone XS Max' },
  { value: 'iPhone XS', label: 'iPhone XS' },
  { value: 'iPhone XR', label: 'iPhone XR' },
  { value: 'iPhone X', label: 'iPhone X' },
  { value: 'iPhone 17', label: 'iPhone 17 (Demo)' }
]

const STORAGE_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: '64 GB', label: '64 GB' },
  { value: '128 GB', label: '128 GB' },
  { value: '256 GB', label: '256 GB' },
  { value: '512 GB', label: '512 GB' },
  { value: '1 TB', label: '1 TB' }
]

const CONDITION_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: 'excellent', label: 'Excellent / Like New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Poor' }
]

export function Marketplace() {
  const { device, diagnostics } = useDevice()
  const { isDemo } = useDemo()
  const [listing, setListing] = useState<MarketplaceListing>(createDefaultMarketplaceListing())
  const [analysisResult, setAnalysisResult] = useState<ListingAnalysisResult | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  // Build inspection data from device diagnostics
  const buildInspectionData = (): InspectionData => {
    const data = createDefaultInspectionData()

    if (isDemo) {
      // Use demo data
      data.model = 'iPhone 17'
      data.storage = '256 GB'
      data.osVersion = '19.0'
      data.batteryHealth = 90
      data.batteryCycleCount = 342
      data.isActivated = true
      data.activationLockStatus = 'unlocked'
      data.findMyStatus = 'disabled'
      data.carrierLockStatus = 'unlocked'
      data.physicalCondition = 'good'
      data.allPartsGenuine = true
      data.askingPrice = listing.askingPrice
      return data
    }

    // Build from diagnostics
    const getDiagValue = (id: string): string | null => {
      const diag = diagnostics.find(d => d.id === id)
      if (diag && diag.value !== null) {
        return String(diag.value)
      }
      return null
    }

    data.model = getDiagValue('device-model') || getDiagValue('marketing-name')
    data.storage = getDiagValue('storage-capacity')
    data.osVersion = getDiagValue('os-version')

    // Try to get battery health
    const batteryHealth = getDiagValue('battery-health')
    if (batteryHealth) {
      const match = batteryHealth.match(/(\d+)/)
      if (match) {
        data.batteryHealth = parseInt(match[1], 10)
      }
    }

    // Count diagnostics by status
    data.passCount = diagnostics.filter(d => d.status === 'PASS').length
    data.warningCount = diagnostics.filter(d => d.status === 'WARNING').length
    data.failCount = diagnostics.filter(d => d.status === 'FAIL').length
    data.unknownCount = diagnostics.filter(d => d.status === 'UNKNOWN' || d.status === 'MANUAL_CHECK_REQUIRED').length

    data.askingPrice = listing.askingPrice

    return data
  }

  const handleAnalyze = async () => {
    setIsAnalyzing(true)
    try {
      const api = getElectronAPI()
      if (api) {
        const inspectionData = buildInspectionData()
        const result = await api.analyzeMarketplaceListing(listing, inspectionData)
        setAnalysisResult(result)
      }
    } catch (error) {
      console.error('[Marketplace] Analysis error:', error)
    } finally {
      setIsAnalyzing(false)
    }
  }

  const updateListing = (field: keyof MarketplaceListing, value: string | number | null) => {
    setListing(prev => ({ ...prev, [field]: value }))
    // Clear analysis when form changes
    setAnalysisResult(null)
  }

  // Pre-fill demo data
  useEffect(() => {
    if (isDemo) {
      setListing({
        listingUrl: 'https://ss.lv/msg/electronics/phones/iphone/12345.html',
        pastedDescription: 'Selling iPhone 17, 256GB, in excellent condition. Battery health 90%. Always kept in case.',
        askingPrice: DEMO_CONTEXT.askingPrice,
        advertisedBatteryHealth: DEMO_CONTEXT.advertisedBatteryHealth,
        advertisedModel: 'iPhone 17',
        advertisedStorage: '256 GB',
        advertisedCondition: 'excellent',
        sellerLocation: DEMO_CONTEXT.location,
        currency: DEMO_CONTEXT.currency
      })
    }
  }, [isDemo])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Marketplace Comparison</h1>
        <p className="text-sm text-muted-foreground">
          Compare seller claims against actual inspection results
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Listing Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Listing Details</CardTitle>
            <CardDescription>
              Enter what the seller is advertising
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <InputField
              label="Listing URL (optional)"
              value={listing.listingUrl || ''}
              onChange={(v) => updateListing('listingUrl', v || null)}
              placeholder="https://ss.lv/..."
            />

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Description (optional)</label>
              <textarea
                value={listing.pastedDescription || ''}
                onChange={(e) => updateListing('pastedDescription', e.target.value || null)}
                placeholder="Paste the seller's description here..."
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <InputField
                label="Asking Price"
                type="number"
                value={listing.askingPrice}
                onChange={(v) => updateListing('askingPrice', parseFloat(v) || 0)}
                prefix="€"
              />
              <InputField
                label="Battery Health (%)"
                type="number"
                value={listing.advertisedBatteryHealth ?? ''}
                onChange={(v) => updateListing('advertisedBatteryHealth', v ? parseInt(v, 10) : null)}
                suffix="%"
                placeholder="e.g., 90"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <SelectField
                label="Advertised Model"
                value={listing.advertisedModel || ''}
                onChange={(v) => updateListing('advertisedModel', v || null)}
                options={MODEL_OPTIONS}
              />
              <SelectField
                label="Advertised Storage"
                value={listing.advertisedStorage || ''}
                onChange={(v) => updateListing('advertisedStorage', v || null)}
                options={STORAGE_OPTIONS}
              />
            </div>

            <SelectField
              label="Advertised Condition"
              value={listing.advertisedCondition || ''}
              onChange={(v) => updateListing('advertisedCondition', v || null)}
              options={CONDITION_OPTIONS}
            />

            <InputField
              label="Seller Location"
              value={listing.sellerLocation}
              onChange={(v) => updateListing('sellerLocation', v)}
              placeholder="Riga, Latvia"
            />

            <Button
              onClick={handleAnalyze}
              disabled={isAnalyzing || !device}
              className="w-full"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Analyze Listing
                </>
              )}
            </Button>

            {!device && (
              <p className="text-sm text-muted-foreground text-center">
                Connect a device or enable Demo Mode to analyze
              </p>
            )}
          </CardContent>
        </Card>

        {/* Analysis Results */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Analysis Results</CardTitle>
            <CardDescription>
              {analysisResult
                ? `Found ${analysisResult.discrepancies.length} discrepancy(ies)`
                : 'Enter listing details and click Analyze'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!analysisResult ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <ShoppingCart className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  Fill in the listing details to compare against inspection results
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary */}
                <div className="flex gap-4">
                  {analysisResult.hasCriticalDiscrepancies && (
                    <div className="flex items-center gap-2 text-sm text-red-600">
                      <AlertTriangle className="h-4 w-4" />
                      Critical issues found
                    </div>
                  )}
                  {analysisResult.hasWarningDiscrepancies && !analysisResult.hasCriticalDiscrepancies && (
                    <div className="flex items-center gap-2 text-sm text-yellow-600">
                      <AlertTriangle className="h-4 w-4" />
                      Warnings found
                    </div>
                  )}
                  {!analysisResult.hasCriticalDiscrepancies && !analysisResult.hasWarningDiscrepancies && analysisResult.discrepancies.length === 0 && (
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <Check className="h-4 w-4" />
                      Listing matches inspection
                    </div>
                  )}
                </div>

                {/* Discrepancies */}
                {analysisResult.discrepancies.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-medium">Discrepancies</h4>
                    {analysisResult.discrepancies.map((discrepancy, index) => (
                      <DiscrepancyCard key={index} discrepancy={discrepancy} />
                    ))}
                  </div>
                )}

                {/* Matched Fields */}
                {analysisResult.matchedFields.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Verified Matches</h4>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.matchedFields.map((field) => (
                        <span
                          key={field}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-green-50 text-green-700 text-xs dark:bg-green-950/30 dark:text-green-400"
                        >
                          <Check className="h-3 w-3" />
                          {field}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Unverifiable Fields */}
                {analysisResult.unverifiableFields.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Could Not Verify</h4>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.unverifiableFields.map((field) => (
                        <span
                          key={field}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-muted text-muted-foreground text-xs"
                        >
                          {field}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
