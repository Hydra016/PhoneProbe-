import { useState, useCallback } from 'react'
import { useDevice } from '../contexts/DeviceContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { ScreenshotUploader } from '../components/upload/ScreenshotUploader'
import { Wrench, CheckCircle2, AlertCircle, HelpCircle, Info } from 'lucide-react'
import { 
  COMPONENT_KEYS, 
  COMPONENT_LABELS, 
  STATUS_LABELS,
  type ComponentKey,
  type PartsServiceHistory,
  type ComponentEntry
} from '../../shared/types/parts-service'
import type { ComponentStatusZ, PartsScreenshotAnalysisZ } from '../../shared/types'
import { cn } from '../lib/utils'
import { getElectronAPI } from '../lib/electron-api'

/** Default parts service history (all not verified) */
const DEFAULT_PARTS_HISTORY: PartsServiceHistory = {
  battery: null,
  display: null,
  logicBoard: null,
  frontCamera: null,
  rearCameras: null,
  faceId: null,
  chargingPort: null,
  housing: null
}

function getStatusIcon(status: ComponentStatusZ | null) {
  if (!status) {
    return <HelpCircle className="h-4 w-4 text-muted-foreground" />
  }
  
  switch (status) {
    case 'genuine':
    case 'genuine_replacement':
      return <CheckCircle2 className="h-4 w-4 text-green-500" />
    case 'previously_used_genuine':
      return <AlertCircle className="h-4 w-4 text-yellow-500" />
    case 'repair_incomplete':
    case 'potential_inconsistency':
      return <AlertCircle className="h-4 w-4 text-red-500" />
    case 'not_verified':
    case 'unknown':
    case 'not_supported':
    default:
      return <HelpCircle className="h-4 w-4 text-muted-foreground" />
  }
}

function getStatusColor(status: ComponentStatusZ | null): string {
  if (!status) {
    return 'text-muted-foreground'
  }
  
  switch (status) {
    case 'genuine':
    case 'genuine_replacement':
      return 'text-green-600 dark:text-green-400'
    case 'previously_used_genuine':
      return 'text-yellow-600 dark:text-yellow-400'
    case 'repair_incomplete':
    case 'potential_inconsistency':
      return 'text-red-600 dark:text-red-400'
    default:
      return 'text-muted-foreground'
  }
}

function getSourceBadge(source: 'usb' | 'screenshot' | 'manual' | null) {
  if (!source) return null
  
  const styles = {
    usb: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    screenshot: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    manual: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
  }
  
  const labels = {
    usb: 'USB',
    screenshot: 'Screenshot',
    manual: 'Manual'
  }
  
  return (
    <span className={cn('text-xs px-2 py-0.5 rounded-full', styles[source])}>
      {labels[source]}
    </span>
  )
}

export function PartsRepairs() {
  const { device, isLoading } = useDevice()
  const [isUploading, setIsUploading] = useState(false)
  const [uploadSuccess, setUploadSuccess] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [analysisMessage, setAnalysisMessage] = useState<string | null>(null)
  const [partsAnalysis, setPartsAnalysis] = useState<PartsScreenshotAnalysisZ | null>(null)
  
  // Parts service history state (populated from AI analysis)
  const [partsHistory, setPartsHistory] = useState<PartsServiceHistory>(DEFAULT_PARTS_HISTORY)

  const handleScreenshotUpload = useCallback(async (imageBase64: string) => {
    setIsUploading(true)
    setUploadError(null)
    setUploadSuccess(false)
    setAnalysisMessage(null)
    setPartsAnalysis(null)

    try {
      const api = getElectronAPI()
      if (!api) {
        throw new Error('Electron API not available')
      }

      const result = await api.analyzePartsScreenshot(imageBase64)
      
      if (result.success) {
        setUploadSuccess(true)
        setAnalysisMessage(result.message)
        
        // Check if we have actual analysis data
        if ('data' in result && result.data) {
          const analysis = result.data as PartsScreenshotAnalysisZ
          setPartsAnalysis(analysis)
          
          // Map AI components to parts history
          const newHistory: PartsServiceHistory = { ...DEFAULT_PARTS_HISTORY }
          analysis.components.forEach(comp => {
            const normalizedName = comp.name.toLowerCase()
            let key: ComponentKey | null = null
            
            if (normalizedName.includes('battery')) key = 'battery'
            else if (normalizedName.includes('display') || normalizedName.includes('screen')) key = 'display'
            else if (normalizedName.includes('logic') || normalizedName.includes('board')) key = 'logicBoard'
            else if (normalizedName.includes('front') && normalizedName.includes('camera')) key = 'frontCamera'
            else if (normalizedName.includes('rear') && normalizedName.includes('camera')) key = 'rearCameras'
            else if (normalizedName.includes('face id') || normalizedName.includes('faceid')) key = 'faceId'
            else if (normalizedName.includes('charging') || normalizedName.includes('port')) key = 'chargingPort'
            else if (normalizedName.includes('housing') || normalizedName.includes('enclosure')) key = 'housing'
            
            if (key) {
              newHistory[key] = {
                status: comp.status as ComponentStatusZ,
                source: 'screenshot',
                notes: comp.warning_text
              }
            }
          })
          setPartsHistory(newHistory)
        }
      } else {
        setUploadError(result.message)
      }
    } catch (error) {
      setUploadError('Failed to upload screenshot. Please try again.')
      console.error('[PartsRepairs] Screenshot upload error:', error)
    } finally {
      setIsUploading(false)
    }
  }, [])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading parts information...</p>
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
              <Wrench className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>No Device Connected</CardTitle>
            <CardDescription>
              Connect an iPhone to view parts and service history.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Parts &amp; Service History</h1>
        <p className="text-sm text-muted-foreground">
          {device.marketingName} — Component inspection and repair history
        </p>
      </div>

      {/* Component Inspection Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            Component Status
          </CardTitle>
          <CardDescription>
            Status of replaceable components based on Apple's Parts &amp; Service History
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 font-medium">Component</th>
                  <th className="text-left py-3 px-2 font-medium">Status</th>
                  <th className="text-left py-3 px-2 font-medium">Source</th>
                  <th className="text-left py-3 px-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {COMPONENT_KEYS.map((key: ComponentKey) => {
                  const entry: ComponentEntry | null = partsHistory[key]
                  const status = entry?.status ?? null
                  const source = entry?.source ?? null
                  const notes = entry?.notes ?? null
                  
                  return (
                    <tr key={key} className="border-b border-border last:border-0">
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(status)}
                          <span>{COMPONENT_LABELS[key]}</span>
                        </div>
                      </td>
                      <td className={cn('py-3 px-2', getStatusColor(status))}>
                        {status ? STATUS_LABELS[status] : 'Not Verified'}
                      </td>
                      <td className="py-3 px-2">
                        {getSourceBadge(source) ?? (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-muted-foreground">
                        {notes ?? '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Info className="h-5 w-5 text-blue-500" />
            How to Check Parts &amp; Service History
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-muted-foreground space-y-2">
            <p>
              Parts &amp; Service History shows whether components have been replaced and if
              replacements used genuine Apple parts. This feature is available on:
            </p>
            <ul className="list-disc list-inside ml-2 space-y-1">
              <li>iPhone XR, XS, XS Max and later</li>
              <li>iOS 15.2 and later</li>
            </ul>
          </div>

          <div className="text-sm space-y-2">
            <p className="font-medium text-foreground">To view Parts &amp; Service History:</p>
            <ol className="list-decimal list-inside space-y-1 ml-2 text-muted-foreground">
              <li>On the iPhone, go to <strong>Settings</strong></li>
              <li>Tap <strong>General</strong></li>
              <li>Tap <strong>About</strong></li>
              <li>Scroll down to find <strong>Parts and Service History</strong></li>
              <li>Take a screenshot showing all component statuses</li>
              <li>Upload the screenshot below for analysis</li>
            </ol>
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Note:</strong> If you don't see Parts and Service History, the device 
              either hasn't had any parts replaced, or is an older model that doesn't support 
              this feature.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Screenshot Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Upload Parts &amp; Service History Screenshot</CardTitle>
          <CardDescription>
            Upload a screenshot of the Parts and Service History screen for AI-powered analysis
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ScreenshotUploader
            label="Drop Parts & Service History screenshot here"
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
          {partsAnalysis && (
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
                {/* Overall Assessment */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                  <div className={cn(
                    'p-2 rounded-lg text-center',
                    partsAnalysis.overall_assessment.all_genuine 
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                      : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                  )}>
                    <div className="font-medium">All Genuine</div>
                    <div>{partsAnalysis.overall_assessment.all_genuine ? 'Yes' : 'No'}</div>
                  </div>
                  <div className={cn(
                    'p-2 rounded-lg text-center',
                    !partsAnalysis.overall_assessment.has_unknown_parts
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                      : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                  )}>
                    <div className="font-medium">Unknown Parts</div>
                    <div>{partsAnalysis.overall_assessment.has_unknown_parts ? 'Yes' : 'No'}</div>
                  </div>
                  <div className={cn(
                    'p-2 rounded-lg text-center',
                    'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                  )}>
                    <div className="font-medium">Replaced Parts</div>
                    <div>{partsAnalysis.overall_assessment.has_replaced_parts ? 'Yes' : 'No'}</div>
                  </div>
                  <div className={cn(
                    'p-2 rounded-lg text-center',
                    !partsAnalysis.overall_assessment.has_warnings
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                      : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                  )}>
                    <div className="font-medium">Warnings</div>
                    <div>{partsAnalysis.overall_assessment.has_warnings ? 'Yes' : 'No'}</div>
                  </div>
                </div>

                {/* Concerns */}
                {partsAnalysis.concerns.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs text-muted-foreground">AI Concerns</span>
                    <ul className="space-y-1">
                      {partsAnalysis.concerns.map((concern, index) => (
                        <li key={index} className="text-sm flex items-start gap-2 text-yellow-600 dark:text-yellow-400">
                          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                          {concern}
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
                    partsAnalysis.confidence === 'HIGH' && 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
                    partsAnalysis.confidence === 'MEDIUM' && 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
                    partsAnalysis.confidence === 'LOW' && 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                  )}>
                    {partsAnalysis.confidence}
                  </span>
                  {partsAnalysis.confidence_notes && (
                    <span>— {partsAnalysis.confidence_notes}</span>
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
