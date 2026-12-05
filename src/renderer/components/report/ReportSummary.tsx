import { 
  Smartphone, 
  Battery, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle, 
  HelpCircle,
  Clock
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { cn } from '../../lib/utils'
import type { Device, DiagnosticResult } from '../../../shared/types'
import type { PurchaseDecision } from '../../../shared/types/decision'

interface ReportSummaryProps {
  device: Device
  diagnostics: DiagnosticResult[]
  purchaseDecision?: PurchaseDecision | null
  batteryHealth?: number | null
  timestamp?: number
}

function getRecommendationColor(rec: string) {
  switch (rec) {
    case 'BUY':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-green-300 dark:border-green-700'
    case 'BUY_IF_DISCOUNTED':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 border-yellow-300 dark:border-yellow-700'
    case 'FURTHER_VERIFICATION_REQUIRED':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 border-blue-300 dark:border-blue-700'
    case 'DO_NOT_BUY':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 border-red-300 dark:border-red-700'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200 border-gray-300 dark:border-gray-700'
  }
}

function getRecommendationLabel(rec: string) {
  switch (rec) {
    case 'BUY':
      return 'Recommended to Buy'
    case 'BUY_IF_DISCOUNTED':
      return 'Buy if Discounted'
    case 'FURTHER_VERIFICATION_REQUIRED':
      return 'Further Verification Required'
    case 'DO_NOT_BUY':
      return 'Not Recommended'
    default:
      return 'Analyzing...'
  }
}

export function ReportSummary({
  device,
  diagnostics,
  purchaseDecision,
  batteryHealth,
  timestamp
}: ReportSummaryProps) {
  const passCount = diagnostics.filter(d => d.status === 'PASS').length
  const failCount = diagnostics.filter(d => d.status === 'FAIL').length
  const warningCount = diagnostics.filter(d => d.status === 'WARNING').length
  const unknownCount = diagnostics.filter(d => d.status === 'UNKNOWN' || d.status === 'MANUAL_CHECK_REQUIRED').length
  
  const totalChecks = diagnostics.length
  const completeness = purchaseDecision?.inspectionCompleteness ?? Math.round((passCount + failCount + warningCount) / Math.max(totalChecks, 1) * 100)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          Inspection Summary
        </CardTitle>
        <CardDescription>
          Quick overview of inspection results
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Device Info Card */}
        <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/50">
          <div className="p-2 rounded-full bg-primary/10">
            <Smartphone className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <p className="font-medium">{device.marketingName}</p>
            <p className="text-sm text-muted-foreground">
              {device.model} • {device.osVersion ?? 'Unknown iOS'}
            </p>
          </div>
        </div>

        {/* Recommendation Badge */}
        {purchaseDecision && (
          <div className={cn(
            'p-4 rounded-lg border-2',
            getRecommendationColor(purchaseDecision.recommendation)
          )}>
            <p className="font-semibold">
              {getRecommendationLabel(purchaseDecision.recommendation)}
            </p>
            {purchaseDecision.reasoning && (
              <p className="text-sm mt-1 opacity-90">{purchaseDecision.reasoning}</p>
            )}
          </div>
        )}

        {/* Key Metrics */}
        <div className="grid grid-cols-3 gap-4">
          {/* Battery Health */}
          <div className="p-3 rounded-lg bg-muted/50 text-center">
            <Battery className={cn(
              'h-5 w-5 mx-auto mb-1',
              batteryHealth && batteryHealth >= 80 ? 'text-green-500' :
              batteryHealth && batteryHealth >= 70 ? 'text-yellow-500' :
              batteryHealth ? 'text-red-500' : 'text-muted-foreground'
            )} />
            <p className="text-sm text-muted-foreground">Battery</p>
            <p className="font-semibold">
              {batteryHealth ? `${batteryHealth}%` : 'N/A'}
            </p>
          </div>

          {/* Inspection Completeness */}
          <div className="p-3 rounded-lg bg-muted/50 text-center">
            <CheckCircle2 className={cn(
              'h-5 w-5 mx-auto mb-1',
              completeness >= 80 ? 'text-green-500' :
              completeness >= 50 ? 'text-yellow-500' : 'text-red-500'
            )} />
            <p className="text-sm text-muted-foreground">Complete</p>
            <p className="font-semibold">{completeness}%</p>
          </div>

          {/* Confidence */}
          <div className="p-3 rounded-lg bg-muted/50 text-center">
            <div className={cn(
              'h-5 w-5 mx-auto mb-1 flex items-center justify-center',
              purchaseDecision?.confidenceLevel === 'high' ? 'text-green-500' :
              purchaseDecision?.confidenceLevel === 'medium' ? 'text-yellow-500' : 'text-red-500'
            )}>
              {purchaseDecision?.confidenceLevel === 'high' ? <CheckCircle2 className="h-5 w-5" /> :
               purchaseDecision?.confidenceLevel === 'medium' ? <AlertTriangle className="h-5 w-5" /> :
               <HelpCircle className="h-5 w-5" />}
            </div>
            <p className="text-sm text-muted-foreground">Confidence</p>
            <p className="font-semibold capitalize">{purchaseDecision?.confidenceLevel ?? 'Low'}</p>
          </div>
        </div>

        {/* Diagnostic Summary */}
        <div className="flex items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
              <CheckCircle2 className="h-4 w-4" />
              {passCount} Passed
            </span>
            <span className="flex items-center gap-1 text-red-600 dark:text-red-400">
              <AlertCircle className="h-4 w-4" />
              {failCount} Failed
            </span>
            <span className="flex items-center gap-1 text-yellow-600 dark:text-yellow-400">
              <AlertTriangle className="h-4 w-4" />
              {warningCount} Warnings
            </span>
            {unknownCount > 0 && (
              <span className="flex items-center gap-1 text-muted-foreground">
                <HelpCircle className="h-4 w-4" />
                {unknownCount} Unknown
              </span>
            )}
          </div>
        </div>

        {/* Critical Issues */}
        {purchaseDecision && purchaseDecision.criticalIssues.length > 0 && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800">
            <p className="text-sm font-medium text-red-800 dark:text-red-200 mb-1">
              Critical Issues ({purchaseDecision.criticalIssues.length})
            </p>
            <ul className="text-sm text-red-700 dark:text-red-300 space-y-1">
              {purchaseDecision.criticalIssues.slice(0, 3).map((issue, i) => (
                <li key={i} className="flex items-start gap-1">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  {issue}
                </li>
              ))}
              {purchaseDecision.criticalIssues.length > 3 && (
                <li className="text-xs opacity-75">
                  +{purchaseDecision.criticalIssues.length - 3} more issues
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Timestamp */}
        {timestamp && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {new Date(timestamp).toLocaleString()}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
