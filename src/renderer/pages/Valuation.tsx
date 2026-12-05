import { useState, useEffect, useCallback } from 'react'
import { DollarSign, TrendingUp, TrendingDown, Minus, ExternalLink, Loader2, AlertCircle, CheckCircle, Info } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { useDevice } from '../contexts/DeviceContext'
import { useDemo } from '../contexts/DemoContext'
import { getElectronAPI } from '../lib/electron-api'
import type { MarketValuation, ValuationInput, ValuationComparison } from '../../shared/types/valuation'

type PhysicalCondition = 'excellent' | 'good' | 'fair' | 'poor'

interface CheckboxFieldProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

function CheckboxField({ label, checked, onChange }: CheckboxFieldProps) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
      />
      <span className="text-sm">{label}</span>
    </label>
  )
}

interface SelectFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}

function SelectField({ label, value, onChange, options }: SelectFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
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

function ConfidenceBadge({ confidence }: { confidence: 'high' | 'medium' | 'low' }) {
  const colors = {
    high: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    low: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
  }
  
  return (
    <span className={`px-2 py-1 rounded text-xs font-medium ${colors[confidence]}`}>
      {confidence.toUpperCase()} CONFIDENCE
    </span>
  )
}

function PriceTrendIcon({ trend }: { trend: 'rising' | 'stable' | 'falling' | 'unknown' }) {
  switch (trend) {
    case 'rising':
      return <TrendingUp className="h-4 w-4 text-green-500" />
    case 'falling':
      return <TrendingDown className="h-4 w-4 text-red-500" />
    case 'stable':
      return <Minus className="h-4 w-4 text-muted-foreground" />
    default:
      return null
  }
}

function VerdictBadge({ verdict }: { verdict: ValuationComparison['verdict'] }) {
  const styles = {
    'great-deal': 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    'fair-price': 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
    'slightly-high': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    'overpriced': 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    'unknown': 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
  }
  
  const labels = {
    'great-deal': '🎉 Great Deal!',
    'fair-price': '✓ Fair Price',
    'slightly-high': '⚠️ Slightly High',
    'overpriced': '⛔ Overpriced',
    'unknown': '? Unknown'
  }
  
  return (
    <span className={`px-3 py-1.5 rounded-lg text-sm font-medium ${styles[verdict]}`}>
      {labels[verdict]}
    </span>
  )
}

const CONDITION_OPTIONS = [
  { value: 'excellent', label: 'Excellent - Like new, no visible wear' },
  { value: 'good', label: 'Good - Minor signs of use' },
  { value: 'fair', label: 'Fair - Noticeable wear, minor scratches' },
  { value: 'poor', label: 'Poor - Heavy wear, visible damage' }
]

const WARRANTY_OPTIONS = [
  { value: 'unknown', label: 'Unknown' },
  { value: 'active', label: 'Active Warranty' },
  { value: 'expired', label: 'Expired' }
]

export function Valuation() {
  const { device, diagnostics } = useDevice()
  const { isDemo } = useDemo()
  
  const [valuation, setValuation] = useState<MarketValuation | null>(null)
  const [comparison, setComparison] = useState<ValuationComparison | null>(null)
  const [isCalculating, setIsCalculating] = useState(false)
  const [askingPrice, setAskingPrice] = useState<string>('')
  
  // Form state
  const [physicalCondition, setPhysicalCondition] = useState<PhysicalCondition>('good')
  const [hasOriginalParts, setHasOriginalParts] = useState(true)
  const [hasRepairHistory, setHasRepairHistory] = useState(false)
  const [warrantyStatus, setWarrantyStatus] = useState<'active' | 'expired' | 'unknown'>('unknown')
  const [carrierLocked, setCarrierLocked] = useState(false)
  const [accessories, setAccessories] = useState({
    originalBox: false,
    charger: true,
    cable: true,
    earphones: false
  })
  
  // Extract device data
  const getDeviceModel = useCallback((): string => {
    if (isDemo) return 'iPhone 17'
    return device?.marketingName || device?.model || ''
  }, [device, isDemo])
  
  const getStorageGb = useCallback((): number | null => {
    if (isDemo) return 256
    const storageDiag = diagnostics.find(d => d.id === 'storage' || d.id === 'storage_capacity')
    if (!storageDiag?.value) return null
    const match = String(storageDiag.value).match(/(\d+)/)
    return match ? parseInt(match[1], 10) : null
  }, [diagnostics, isDemo])
  
  const getBatteryHealth = useCallback((): number | null => {
    if (isDemo) return 90
    const batteryDiag = diagnostics.find(d => d.id === 'battery-health')
    if (!batteryDiag?.value) return null
    const match = String(batteryDiag.value).match(/(\d+)/)
    return match ? parseInt(match[1], 10) : null
  }, [diagnostics, isDemo])
  
  const getCycleCount = useCallback((): number | null => {
    if (isDemo) return 342
    const cycleDiag = diagnostics.find(d => d.id === 'cycle-count')
    if (!cycleDiag?.value) return null
    const num = parseInt(String(cycleDiag.value), 10)
    return isNaN(num) ? null : num
  }, [diagnostics, isDemo])
  
  const isLocked = useCallback((): boolean => {
    if (isDemo) return false
    const activationDiag = diagnostics.find(d => d.id === 'activation_lock' || d.id === 'activation-lock')
    return activationDiag?.status === 'FAIL'
  }, [diagnostics, isDemo])

  const calculateValuation = async () => {
    setIsCalculating(true)
    setValuation(null)
    setComparison(null)
    
    try {
      const api = getElectronAPI()
      if (!api) return
      
      const input: ValuationInput = {
        model: getDeviceModel(),
        storageGb: getStorageGb(),
        batteryHealth: getBatteryHealth(),
        cycleCount: getCycleCount(),
        physicalCondition,
        hasOriginalParts,
        hasRepairHistory,
        includedAccessories: accessories,
        warrantyStatus,
        carrierLocked,
        isLocked: isLocked()
      }
      
      const result = await api.calculateValuation(input)
      setValuation(result)
      
      // If asking price is set, compare it
      if (askingPrice) {
        const price = parseFloat(askingPrice)
        if (!isNaN(price) && price > 0) {
          const comparisonResult = await api.compareAskingPrice(price, result)
          setComparison(comparisonResult)
        }
      }
    } catch (error) {
      console.error('[Valuation] Error calculating:', error)
    } finally {
      setIsCalculating(false)
    }
  }
  
  // Recalculate comparison when asking price changes
  const handleAskingPriceChange = async (value: string) => {
    setAskingPrice(value)
    
    if (!valuation) return
    
    const price = parseFloat(value)
    if (isNaN(price) || price <= 0) {
      setComparison(null)
      return
    }
    
    try {
      const api = getElectronAPI()
      if (!api) return
      
      const result = await api.compareAskingPrice(price, valuation)
      setComparison(result)
    } catch (error) {
      console.error('[Valuation] Error comparing price:', error)
    }
  }
  
  // Set demo defaults
  useEffect(() => {
    if (isDemo) {
      setAskingPrice('700')
    }
  }, [isDemo])

  const model = getDeviceModel()
  const hasDevice = !!model

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Market Valuation</h1>
        <p className="text-sm text-muted-foreground">
          Calculate fair market value based on device condition
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Device Condition</CardTitle>
            <CardDescription>
              {hasDevice ? `Valuing: ${model}` : 'Connect a device to calculate valuation'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Auto-detected info */}
            {hasDevice && (
              <div className="p-3 bg-muted/50 rounded-lg space-y-1">
                <div className="text-sm">
                  <span className="text-muted-foreground">Storage:</span>{' '}
                  <span className="font-medium">{getStorageGb() ? `${getStorageGb()} GB` : 'Unknown'}</span>
                </div>
                <div className="text-sm">
                  <span className="text-muted-foreground">Battery Health:</span>{' '}
                  <span className="font-medium">{getBatteryHealth() ? `${getBatteryHealth()}%` : 'Unknown'}</span>
                </div>
                {getCycleCount() && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">Cycle Count:</span>{' '}
                    <span className="font-medium">{getCycleCount()}</span>
                  </div>
                )}
              </div>
            )}

            <SelectField
              label="Physical Condition"
              value={physicalCondition}
              onChange={(v) => setPhysicalCondition(v as PhysicalCondition)}
              options={CONDITION_OPTIONS}
            />

            <SelectField
              label="Warranty Status"
              value={warrantyStatus}
              onChange={(v) => setWarrantyStatus(v as 'active' | 'expired' | 'unknown')}
              options={WARRANTY_OPTIONS}
            />

            <div className="space-y-3">
              <label className="text-sm font-medium">Device Status</label>
              <div className="space-y-2">
                <CheckboxField
                  label="All original Apple parts"
                  checked={hasOriginalParts}
                  onChange={setHasOriginalParts}
                />
                <CheckboxField
                  label="Has repair history"
                  checked={hasRepairHistory}
                  onChange={setHasRepairHistory}
                />
                <CheckboxField
                  label="Carrier locked"
                  checked={carrierLocked}
                  onChange={setCarrierLocked}
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium">Included Accessories</label>
              <div className="grid grid-cols-2 gap-2">
                <CheckboxField
                  label="Original box"
                  checked={accessories.originalBox}
                  onChange={(v) => setAccessories(a => ({ ...a, originalBox: v }))}
                />
                <CheckboxField
                  label="Charger"
                  checked={accessories.charger}
                  onChange={(v) => setAccessories(a => ({ ...a, charger: v }))}
                />
                <CheckboxField
                  label="Cable"
                  checked={accessories.cable}
                  onChange={(v) => setAccessories(a => ({ ...a, cable: v }))}
                />
                <CheckboxField
                  label="Earphones"
                  checked={accessories.earphones}
                  onChange={(v) => setAccessories(a => ({ ...a, earphones: v }))}
                />
              </div>
            </div>

            <div className="pt-2">
              <InputField
                label="Seller's Asking Price (optional)"
                type="number"
                value={askingPrice}
                onChange={handleAskingPriceChange}
                prefix="€"
                placeholder="Enter to compare"
              />
            </div>

            <Button
              onClick={calculateValuation}
              disabled={isCalculating || !hasDevice}
              className="w-full"
            >
              {isCalculating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Calculating...
                </>
              ) : (
                <>
                  <DollarSign className="mr-2 h-4 w-4" />
                  Calculate Value
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Valuation Results */}
        <div className="space-y-6">
          {/* Price Comparison */}
          {comparison && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Price Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Asking Price</p>
                    <p className="text-2xl font-bold">€{comparison.askingPrice}</p>
                  </div>
                  <VerdictBadge verdict={comparison.verdict} />
                </div>
                <p className="text-sm text-muted-foreground">{comparison.explanation}</p>
              </CardContent>
            </Card>
          )}

          {/* Valuation Card */}
          {valuation && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Estimated Value</CardTitle>
                  <ConfidenceBadge confidence={valuation.confidence} />
                </div>
                <CardDescription>{valuation.confidenceReason}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {valuation.estimatedValue.fairValue !== null ? (
                  <>
                    {/* Main Values */}
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div>
                        <p className="text-sm text-muted-foreground">Suggested Offer</p>
                        <p className="text-xl font-bold text-green-600 dark:text-green-400">
                          €{valuation.estimatedValue.suggestedOffer}
                        </p>
                        <p className="text-xs text-muted-foreground">Start here</p>
                      </div>
                      <div className="border-x border-border px-4">
                        <p className="text-sm text-muted-foreground">Fair Value</p>
                        <p className="text-2xl font-bold text-primary">
                          €{valuation.estimatedValue.fairValue}
                        </p>
                        <p className="text-xs text-muted-foreground">Market price</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Max Price</p>
                        <p className="text-xl font-bold text-red-600 dark:text-red-400">
                          €{valuation.estimatedValue.maxRecommendedPrice}
                        </p>
                        <p className="text-xs text-muted-foreground">Don't exceed</p>
                      </div>
                    </div>

                    {/* Value Range */}
                    {valuation.estimatedValue.valueRange && (
                      <div className="text-center text-sm text-muted-foreground">
                        Value range: €{valuation.estimatedValue.valueRange.low} – €{valuation.estimatedValue.valueRange.high}
                      </div>
                    )}

                    {/* Adjustments */}
                    {valuation.adjustments.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Price Adjustments</p>
                        <div className="space-y-1">
                          {valuation.adjustments.map((adj, i) => (
                            <div key={i} className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">{adj.reason}</span>
                              <span className={adj.amountChange >= 0 ? 'text-green-600' : 'text-red-600'}>
                                {adj.amountChange >= 0 ? '+' : ''}€{Math.round(adj.amountChange)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Repair Costs */}
                    {valuation.totalRepairCost > 0 && (
                      <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                        <div className="flex items-center gap-2 text-yellow-800 dark:text-yellow-200">
                          <AlertCircle className="h-4 w-4" />
                          <span className="font-medium">Estimated Repair Costs: €{valuation.totalRepairCost}</span>
                        </div>
                        <ul className="mt-2 space-y-1 text-sm text-yellow-700 dark:text-yellow-300">
                          {valuation.repairEstimates.map((r, i) => (
                            <li key={i}>• {r.component}: €{r.cost} {r.notes && `– ${r.notes}`}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-6">
                    <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">Unable to determine market value</p>
                    <p className="text-sm text-muted-foreground mt-1">Check manual sources below</p>
                  </div>
                )}

                {/* Warnings */}
                {valuation.warnings.length > 0 && (
                  <div className="space-y-2">
                    {valuation.warnings.map((warning, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 bg-red-50 dark:bg-red-900/20 rounded text-sm text-red-800 dark:text-red-200">
                        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                        <span>{warning}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Notes */}
                {valuation.notes.length > 0 && (
                  <div className="space-y-2">
                    {valuation.notes.map((note, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <Info className="h-4 w-4 mt-0.5 shrink-0" />
                        <span>{note}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Manual Check Links */}
                <div className="pt-4 border-t border-border">
                  <p className="text-sm font-medium mb-3">Check Prices Manually</p>
                  <div className="flex flex-wrap gap-2">
                    {valuation.manualCheckLinks.map((link, i) => (
                      <a
                        key={i}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-muted hover:bg-muted/80 rounded-md text-sm transition-colors"
                      >
                        {link.name}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>

                {/* Comparables */}
                {valuation.comparables.length > 0 && (
                  <div className="pt-4 border-t border-border">
                    <p className="text-sm font-medium mb-3">Similar Listings</p>
                    <div className="space-y-2">
                      {valuation.comparables.slice(0, 3).map((listing, i) => (
                        <a
                          key={i}
                          href={listing.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between p-2 hover:bg-muted rounded-md transition-colors"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{listing.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {listing.source} • {listing.location || 'Unknown location'}
                            </p>
                          </div>
                          <div className="text-right ml-4">
                            <p className="font-medium">€{listing.price}</p>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Empty State */}
          {!valuation && !isCalculating && (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <DollarSign className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  {hasDevice 
                    ? 'Set device condition and click Calculate Value'
                    : 'Connect a device or enable Demo Mode to calculate valuation'
                  }
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
