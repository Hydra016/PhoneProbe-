import { useState, useCallback } from 'react'
import { useDevice } from '../contexts/DeviceContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { ScreenshotUploader } from '../components/upload/ScreenshotUploader'
import { 
  Camera, 
  AlertCircle, 
  CheckCircle2, 
  AlertTriangle, 
  Info,
  Trash2,
  Eye,
  RefreshCw
} from 'lucide-react'
import { cn } from '../lib/utils'
import { getElectronAPI } from '../lib/electron-api'
import type { PhysicalConditionAnalysisZ, PhysicalConditionIssueZ } from '../../shared/schemas'

type Severity = 'MINOR' | 'MODERATE' | 'SEVERE'
type OverallCondition = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR'

function getSeverityIcon(severity: Severity) {
  switch (severity) {
    case 'MINOR':
      return <Info className="h-4 w-4 text-blue-500" />
    case 'MODERATE':
      return <AlertTriangle className="h-4 w-4 text-yellow-500" />
    case 'SEVERE':
      return <AlertCircle className="h-4 w-4 text-red-500" />
  }
}

function getSeverityColor(severity: Severity) {
  switch (severity) {
    case 'MINOR':
      return 'text-blue-600 dark:text-blue-400'
    case 'MODERATE':
      return 'text-yellow-600 dark:text-yellow-400'
    case 'SEVERE':
      return 'text-red-600 dark:text-red-400'
  }
}

function getConditionColor(condition: OverallCondition) {
  switch (condition) {
    case 'EXCELLENT':
      return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950'
    case 'GOOD':
      return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950'
    case 'FAIR':
      return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950'
    case 'POOR':
      return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950'
  }
}

function getConditionIcon(condition: OverallCondition) {
  switch (condition) {
    case 'EXCELLENT':
    case 'GOOD':
      return <CheckCircle2 className="h-5 w-5" />
    case 'FAIR':
      return <AlertTriangle className="h-5 w-5" />
    case 'POOR':
      return <AlertCircle className="h-5 w-5" />
  }
}

interface UploadedPhoto {
  id: string
  base64: string
  name: string
}

export function PhysicalCondition() {
  const { device, isLoading } = useDevice()
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([])
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<PhysicalConditionAnalysisZ | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handlePhotoUpload = useCallback((imageBase64: string) => {
    const newPhoto: UploadedPhoto = {
      id: `photo-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      base64: imageBase64,
      name: `Photo ${uploadedPhotos.length + 1}`
    }
    setUploadedPhotos(prev => [...prev, newPhoto])
    setAnalysisResult(null) // Clear previous analysis when new photos added
    setError(null)
  }, [uploadedPhotos.length])

  const handleRemovePhoto = useCallback((photoId: string) => {
    setUploadedPhotos(prev => prev.filter(p => p.id !== photoId))
    setAnalysisResult(null)
  }, [])

  const handleAnalyze = useCallback(async () => {
    if (uploadedPhotos.length === 0) {
      setError('Please upload at least one photo')
      return
    }

    setIsAnalyzing(true)
    setError(null)

    try {
      const api = getElectronAPI()
      if (!api) {
        throw new Error('Electron API not available')
      }

      // Analyze the first photo (or could combine multiple)
      const result = await api.analyzeImage('physical', uploadedPhotos[0].base64)

      if (result.success && result.data) {
        setAnalysisResult(result.data as PhysicalConditionAnalysisZ)
      } else {
        setError(result.error || 'Analysis failed')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed')
      console.error('[PhysicalCondition] Analysis error:', err)
    } finally {
      setIsAnalyzing(false)
    }
  }, [uploadedPhotos])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading...</p>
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
              <Camera className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>No Device Connected</CardTitle>
            <CardDescription>
              Connect an iPhone to analyze its physical condition.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Physical Condition</h1>
        <p className="text-sm text-muted-foreground">
          {device.marketingName} — Visual inspection and AI analysis
        </p>
      </div>

      {/* Photo Capture Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Camera className="h-5 w-5" />
            Photo Guidelines
          </CardTitle>
          <CardDescription>
            For best results, take clear photos of the device from multiple angles
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div className="space-y-2">
              <div className="font-medium">Front</div>
              <p className="text-muted-foreground">Screen facing camera, well-lit to show scratches</p>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Back</div>
              <p className="text-muted-foreground">Back panel showing camera bump and overall condition</p>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Corners</div>
              <p className="text-muted-foreground">Close-ups of all four corners for dent/drop damage</p>
            </div>
            <div className="space-y-2">
              <div className="font-medium">Ports</div>
              <p className="text-muted-foreground">Charging port, speakers, SIM tray for debris/damage</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Photo Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Upload Device Photos</CardTitle>
          <CardDescription>
            Upload photos of the device for AI-powered physical condition analysis
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ScreenshotUploader
            label="Drop device photos here"
            description="Or click to select files"
            onUpload={handlePhotoUpload}
            isUploading={false}
            uploadSuccess={false}
            error={null}
            accept="image/*"
          />

          {/* Uploaded Photos Grid */}
          {uploadedPhotos.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Uploaded Photos ({uploadedPhotos.length})</span>
                <button
                  onClick={() => setUploadedPhotos([])}
                  className="text-sm text-muted-foreground hover:text-foreground"
                >
                  Clear all
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {uploadedPhotos.map(photo => (
                  <div
                    key={photo.id}
                    className="relative group rounded-lg overflow-hidden border border-border"
                  >
                    <img
                      src={photo.base64}
                      alt={photo.name}
                      className="w-full h-24 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        onClick={() => window.open(photo.base64, '_blank')}
                        className="p-1 bg-white/20 rounded hover:bg-white/30"
                        title="View full size"
                      >
                        <Eye className="h-4 w-4 text-white" />
                      </button>
                      <button
                        onClick={() => handleRemovePhoto(photo.id)}
                        className="p-1 bg-white/20 rounded hover:bg-white/30"
                        title="Remove"
                      >
                        <Trash2 className="h-4 w-4 text-white" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Analyze Button */}
          <button
            onClick={handleAnalyze}
            disabled={uploadedPhotos.length === 0 || isAnalyzing}
            className={cn(
              'w-full py-2 px-4 rounded-md font-medium transition-colors',
              'bg-primary text-primary-foreground hover:bg-primary/90',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'flex items-center justify-center gap-2'
            )}
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Analyze Photos
              </>
            )}
          </button>

          {error && (
            <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Analysis Results */}
      {analysisResult && (
        <>
          {/* Overall Condition */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                Overall Condition
                <span className={cn(
                  'text-xs px-2 py-1 rounded-full',
                  'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                )}>
                  AI Analysis
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className={cn(
                'flex items-center gap-3 p-4 rounded-lg',
                getConditionColor(analysisResult.overall_condition)
              )}>
                {getConditionIcon(analysisResult.overall_condition)}
                <div>
                  <div className="font-semibold text-lg">{analysisResult.overall_condition}</div>
                  <p className="text-sm opacity-80">{analysisResult.condition_summary}</p>
                </div>
              </div>

              {/* Confidence indicator */}
              <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                <span>Analysis confidence:</span>
                <span className={cn(
                  'px-2 py-0.5 rounded',
                  analysisResult.confidence === 'HIGH' && 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
                  analysisResult.confidence === 'MEDIUM' && 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
                  analysisResult.confidence === 'LOW' && 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                )}>
                  {analysisResult.confidence}
                </span>
                {analysisResult.confidence_notes && (
                  <span className="text-xs">— {analysisResult.confidence_notes}</span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Identified Issues */}
          {analysisResult.identified_issues.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-orange-500" />
                  Identified Issues ({analysisResult.identified_issues.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysisResult.identified_issues.map((issue: PhysicalConditionIssueZ, index: number) => (
                    <div
                      key={index}
                      className="flex items-start gap-3 p-3 rounded-lg bg-muted/50"
                    >
                      {getSeverityIcon(issue.severity)}
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{issue.issue}</span>
                          <span className={cn('text-xs px-2 py-0.5 rounded', getSeverityColor(issue.severity))}>
                            {issue.severity}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">Location: {issue.location}</p>
                        <p className="text-sm text-muted-foreground">Category: {issue.category}</p>
                        {issue.repair_recommended && issue.estimated_repair_cost && (
                          <p className="text-sm mt-1">
                            Est. repair: Apple {issue.estimated_repair_cost.apple}, Third-party {issue.estimated_repair_cost.third_party}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Refurbishment Signs */}
          {analysisResult.signs_of_refurbishment.detected && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  Refurbishment Indicators
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {analysisResult.signs_of_refurbishment.indicators.map((indicator: string, index: number) => (
                    <li key={index} className="flex items-center gap-2 text-sm">
                      <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />
                      {indicator}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Recommendations */}
          {analysisResult.recommendations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Info className="h-5 w-5 text-blue-500" />
                  Recommendations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {analysisResult.recommendations.map((rec: string, index: number) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                      {rec}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Disclaimer */}
          <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Important:</strong> This analysis is based on AI interpretation of uploaded photos. 
              It is not a substitute for hands-on physical inspection. Always verify findings in person 
              before making a purchase decision.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
