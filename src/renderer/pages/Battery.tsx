import { useState, useCallback } from 'react'
import { useDevice } from '../contexts/DeviceContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { ScreenshotUploader } from '../components/upload/ScreenshotUploader'
import { Battery as BatteryIcon, AlertCircle, CheckCircle2, Info } from 'lucide-react'
import type { DiagnosticResult } from '../../shared/types'
import type { BatteryScreenshotAnalysisZ } from '../../shared/schemas'
import { cn } from '../lib/utils'
import { getElectronAPI } from '../lib/electron-api'

/** Battery-related diagnostic IDs */
const BATTERY_DIAGNOSTIC_IDS = [
  'battery-level',
  'charging-status',
  'external-power',
  'battery-health',
  'battery-cycle-count'
]

/** Fields that require manual verification */
const MANUAL_CHECK_FIELDS = [
  { id: 'battery-health', label: 'Maximum Capacity', path: 'Settings → Battery → Battery Health' },
  { id: 'battery-cycle-count', label: 'Cycle Count', path: 'Settings → Battery → Battery Health (iOS 17.4+)' }
]

function getStatusIcon(status: DiagnosticResult['status']) {
  switch (status) {
    case 'PASS':
      return <CheckCircle2 className="h-4 w-4 text-green-500" />
    case 'WARNING':
      return <AlertCircle className="h-4 w-4 text-yellow-500" />
    case 'FAIL':
      return <AlertCircle className="h-4 w-4 text-red-500" />
    case 'MANUAL_CHECK_REQUIRED':
      return <Info className="h-4 w-4 text-blue-500" />
    default:
      return <Info className="h-4 w-4 text-muted-foreground" />
  }
}

function getStatusColor(status: DiagnosticResult['status']) {
  switch (status) {
    case 'PASS':
      return 'text-green-600 dark:text-green-400'
    case 'WARNING':
      return 'text-yellow-600 dark:text-yellow-400'
    case 'FAIL':
      return 'text-red-600 dark:text-red-400'
    case 'MANUAL_CHECK_REQUIRED':
      return 'text-blue-600 dark:text-blue-400'
    default:
      return 'text-muted-foreground'
  }
}

export function Battery() {
  const { device, diagnostics, isLoading } = useDevice()
  const [isUploading, setIsUploading] = useState(false)
  const [uploadSuccess, setUploadSuccess] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [analysisMessage, setAnalysisMessage] = useState<string | null>(null)
  const [batteryAnalysis, setBatteryAnalysis] = useState<BatteryScreenshotAnalysisZ | null>(null)

  const handleScreenshotUpload = useCallback(async (imageBase64: string) => {
    setIsUploading(true)
    setUploadError(null)
    setUploadSuccess(false)
    setAnalysisMessage(null)
    setBatteryAnalysis(null)

    try {
      const api = getElectronAPI()
      if (!api) {
        throw new Error('Electron API not available')
      }

      const result = await api.analyzeBatteryScreenshot(imageBase64)
      
      if (result.success) {
        setUploadSuccess(true)
        setAnalysisMessage(result.message)
        // Check if we have actual analysis data
        if ('data' in result && result.data) {
          setBatteryAnalysis(result.data as BatteryScreenshotAnalysisZ)
        }
      } else {
        setUploadError(result.message)
      }
    } catch (error) {
      setUploadError('Failed to upload screenshot. Please try again.')
      console.error('[Battery] Screenshot upload error:', error)
    } finally {
      setIsUploading(false)
    }
  }, [])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading battery diagnostics...</p>
        </div>
      </div>
    )
  }

  if (!device) {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="max-w-md text-center">
          <CardHeader>
            <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <BatteryIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>No Device Connected</CardTitle>
            <CardDescription>
              Connect an iPhone to view battery diagnostics.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  // Filter battery-related diagnostics
  const batteryDiagnostics = diagnostics.filter(d => 
    BATTERY_DIAGNOSTIC_IDS.includes(d.id)
  )

  // Separate USB-available and manual-check-required results
  const usbResults = batteryDiagnostics.filter(d => 
    d.status !== 'MANUAL_CHECK_REQUIRED' && d.status !== 'UNSUPPORTED'
  )
  const manualResults = batteryDiagnostics.filter(d => 
    d.status === 'MANUAL_CHECK_REQUIRED'
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Battery Diagnostics</h1>
        <p className="text-sm text-muted-foreground">
          {device.marketingName} — Battery health and status
        </p>
      </div>

      {/* USB-Retrieved Battery Data */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BatteryIcon className="h-5 w-5" />
            USB Diagnostics
          </CardTitle>
          <CardDescription>
            Data retrieved directly from the device via USB connection
          </CardDescription>
        </CardHeader>
        <CardContent>
          {usbResults.length > 0 ? (
            <div className="space-y-3">
              {usbResults.map(result => (
                <div
                  key={result.id}
                  className="flex items-center justify-between py-2 border-b border-border last:border-0"
                >
                  <div className="flex items-center gap-2">
                    {getStatusIcon(result.status)}
                    <span className="text-sm font-medium">{result.name}</span>
                  </div>
                  <span className={cn('text-sm', getStatusColor(result.status))}>
                    {result.value ?? 'N/A'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No battery data available via USB. The device may need to be trusted.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Manual Verification Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Info className="h-5 w-5 text-blue-500" />
            Manual Verification Required
          </CardTitle>
          <CardDescription>
            Some battery health data is not accessible via USB and requires manual verification
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* List of fields requiring manual check */}
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm font-medium mb-3">The following data requires manual verification:</p>
            <ul className="space-y-2">
              {MANUAL_CHECK_FIELDS.map(field => {
                const result = manualResults.find(r => r.id === field.id)
                return (
                  <li key={field.id} className="flex items-start gap-2 text-sm">
                    <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-medium">{field.label}</span>
                      {result?.value && (
                        <span className="ml-2 text-green-600">({result.value})</span>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Navigate to: {field.path}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          {/* Instructions */}
          <div className="text-sm text-muted-foreground space-y-2">
            <p className="font-medium text-foreground">How to check Battery Health:</p>
            <ol className="list-decimal list-inside space-y-1 ml-2">
              <li>On the iPhone, go to <strong>Settings</strong></li>
              <li>Tap <strong>Battery</strong></li>
              <li>Tap <strong>Battery Health &amp; Charging</strong></li>
              <li>Take a screenshot showing Maximum Capacity and Cycle Count</li>
              <li>Upload the screenshot below for analysis</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      {/* Screenshot Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Upload Battery Health Screenshot</CardTitle>
          <CardDescription>
            Upload a screenshot of the Battery Health screen for AI-powered analysis
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ScreenshotUploader
            label="Drop Battery Health screenshot here"
            description="Or click to select a file"
            onUpload={handleScreenshotUpload}
            isUploading={isUploading}
            uploadSuccess={uploadSuccess}
            error={uploadError}
          />

          {analysisMessage && (
            <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <p className="text-sm text-blue-800 dark:text-blue-200">
                {analysisMessage}
              </p>
            </div>
          )}

          {/* AI Analysis Results */}
          {batteryAnalysis && (
            <Card className="border-purple-200 dark:border-purple-800">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  AI Screenshot Analysis
                  <span className={cn(
                    'text-xs px-2 py-0.5 rounded-full',
                    'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                  )}>
                    AI_SCREENSHOT_ANALYSIS
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Extracted Data */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">Maximum Capacity</span>
                    <p className="text-lg font-semibold">
                      {batteryAnalysis.extracted_data.maximum_capacity_percent !== null 
                        ? `${batteryAnalysis.extracted_data.maximum_capacity_percent}%`
                        : 'Not detected'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">Cycle Count</span>
                    <p className="text-lg font-semibold">
                      {batteryAnalysis.extracted_data.cycle_count !== null 
                        ? batteryAnalysis.extracted_data.cycle_count
                        : 'Not detected'}
                    </p>
                  </div>
                </div>

                {batteryAnalysis.extracted_data.peak_performance_status && (
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">Peak Performance</span>
                    <p className="text-sm">{batteryAnalysis.extracted_data.peak_performance_status}</p>
                  </div>
                )}

                {batteryAnalysis.extracted_data.health_message && (
                  <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                    <p className="text-sm text-yellow-800 dark:text-yellow-200">
                      <strong>Health Message:</strong> {batteryAnalysis.extracted_data.health_message}
                    </p>
                  </div>
                )}

                {/* Warnings */}
                {batteryAnalysis.warnings.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs text-muted-foreground">AI Warnings</span>
                    <ul className="space-y-1">
                      {batteryAnalysis.warnings.map((warning, index) => (
                        <li key={index} className="text-sm flex items-start gap-2 text-yellow-600 dark:text-yellow-400">
                          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Confidence */}
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Confidence:</span>
                  <span className={cn(
                    'px-2 py-0.5 rounded',
                    batteryAnalysis.confidence === 'HIGH' && 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
                    batteryAnalysis.confidence === 'MEDIUM' && 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
                    batteryAnalysis.confidence === 'LOW' && 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                  )}>
                    {batteryAnalysis.confidence}
                  </span>
                  {batteryAnalysis.confidence_notes && (
                    <span>— {batteryAnalysis.confidence_notes}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
