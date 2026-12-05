import { useState, useCallback, useEffect } from 'react'
import { useDevice } from '../contexts/DeviceContext'
import { useDemo } from '../contexts/DemoContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { ReportDownloadButton } from '../components/report/ReportDownloadButton'
import { 
  Brain, 
  AlertCircle, 
  CheckCircle2, 
  AlertTriangle, 
  Info,
  RefreshCw,
  HelpCircle,
  DollarSign,
  MessageSquare,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  Smartphone,
  Battery,
  Wrench,
  Shield,
  Camera,
  ShoppingCart,
  FileJson
} from 'lucide-react'
import { cn } from '../lib/utils'
import { getElectronAPI } from '../lib/electron-api'
import type { 
  AIInspectionAnalysisZ, 
  AIFindingZ, 
  AIRiskFactorZ, 
  AIFollowUpQuestionZ 
} from '../../shared/schemas'
import type { InspectionReport, ReportGenerationInput } from '../../shared/types/report'

type Severity = 'INFO' | 'WARNING' | 'CRITICAL'
type Likelihood = 'LOW' | 'MEDIUM' | 'HIGH'

function getSeverityIcon(severity: Severity) {
  switch (severity) {
    case 'INFO':
      return <Info className="h-4 w-4 text-blue-500" />
    case 'WARNING':
      return <AlertTriangle className="h-4 w-4 text-yellow-500" />
    case 'CRITICAL':
      return <AlertCircle className="h-4 w-4 text-red-500" />
  }
}

function getSeverityBadgeColor(severity: Severity) {
  switch (severity) {
    case 'INFO':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
    case 'WARNING':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
    case 'CRITICAL':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
  }
}

function getLikelihoodIcon(likelihood: Likelihood) {
  switch (likelihood) {
    case 'LOW':
      return <TrendingDown className="h-4 w-4 text-green-500" />
    case 'MEDIUM':
      return <TrendingUp className="h-4 w-4 text-yellow-500" />
    case 'HIGH':
      return <TrendingUp className="h-4 w-4 text-red-500" />
  }
}

function getRecommendationColor(rec: string) {
  switch (rec) {
    case 'BUY':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-green-200 dark:border-green-800'
    case 'BUY_IF_DISCOUNTED':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800'
    case 'FURTHER_VERIFICATION_REQUIRED':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800'
    case 'DO_NOT_BUY':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 border-red-200 dark:border-red-800'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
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
      return rec
  }
}

export function AIAnalysis() {
  const { device, diagnostics, isLoading } = useDevice()
  const { isDemo } = useDemo()
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<AIInspectionAnalysisZ | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aiStatus, setAIStatus] = useState<{ configured: boolean; provider: string } | null>(null)
  const [report, setReport] = useState<InspectionReport | null>(null)

  // Check AI status on mount
  useEffect(() => {
    const checkAIStatus = async () => {
      try {
        const api = getElectronAPI()
        if (api) {
          const status = await api.getAIStatus()
          setAIStatus(status)
        }
      } catch (err) {
        console.error('[AIAnalysis] Failed to get AI status:', err)
      }
    }
    checkAIStatus()
  }, [])

  // Generate base report when device connects
  useEffect(() => {
    const generateBaseReport = async () => {
      if (!device || diagnostics.length === 0) return
      
      try {
        const api = getElectronAPI()
        if (!api) return

        const input: ReportGenerationInput = {
          device,
          diagnostics,
          isDemo
        }

        const generatedReport = await api.generateReport(input)
        setReport(generatedReport)
      } catch (err) {
        console.error('[AIAnalysis] Failed to generate base report:', err)
      }
    }

    generateBaseReport()
  }, [device, diagnostics, isDemo])

  const handleAnalyze = useCallback(async () => {
    if (!device || diagnostics.length === 0) {
      setError('No device data available for analysis')
      return
    }

    setIsAnalyzing(true)
    setError(null)

    try {
      const api = getElectronAPI()
      if (!api) {
        throw new Error('Electron API not available')
      }

      const result = await api.analyzeInspection({
        diagnostics
      })

      if (result.success && result.data) {
        const aiAnalysis = result.data as AIInspectionAnalysisZ
        setAnalysisResult(aiAnalysis)
        
        // Update report with AI analysis
        if (report) {
          const updatedReport: InspectionReport = {
            ...report,
            aiAnalysis,
            evidenceSources: {
              ...report.evidenceSources,
              aiAnalysis: 'AI_INTERPRETATION'
            }
          }
          setReport(updatedReport)
        }
      } else {
        setError(result.error || 'Analysis failed')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed')
      console.error('[AIAnalysis] Analysis error:', err)
    } finally {
      setIsAnalyzing(false)
    }
  }, [device, diagnostics, report])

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
              <Brain className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>No Device Connected</CardTitle>
            <CardDescription>
              Connect an iPhone to generate an AI inspection analysis.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI Inspection Analysis</h1>
          <p className="text-sm text-muted-foreground">
            {device.marketingName} — Comprehensive AI-powered assessment
          </p>
        </div>
        {report && (
          <ReportDownloadButton 
            report={report} 
            deviceName={device.marketingName}
          />
        )}
      </div>

      {/* AI Status */}
      {aiStatus && !aiStatus.configured && (
        <Card className="border-yellow-200 dark:border-yellow-800">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <div>
                <p className="font-medium">AI Not Configured</p>
                <p className="text-sm text-muted-foreground">
                  Go to Settings to configure OpenAI or Ollama to enable AI analysis.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Generate Analysis */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Generate Analysis
          </CardTitle>
          <CardDescription>
            Run a comprehensive AI analysis of all available diagnostic data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4 text-sm">
            <p className="font-medium mb-2">Available data for analysis:</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>• {diagnostics.length} diagnostic results from USB</li>
              <li>• Device: {device.marketingName} ({device.model})</li>
              {device.osVersion && <li>• iOS version: {device.osVersion}</li>}
            </ul>
          </div>

          <Button
            onClick={handleAnalyze}
            disabled={isAnalyzing || (aiStatus !== null && !aiStatus.configured)}
            className="w-full"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Brain className="mr-2 h-4 w-4" />
                Generate AI Analysis
              </>
            )}
          </Button>

          {error && (
            <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Full Report Preview - Shows all sections */}
      {report && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileJson className="h-5 w-5" />
              Report Preview
            </CardTitle>
            <CardDescription>
              Summary of all inspection data collected
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Device Info */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Smartphone className="h-4 w-4" />
                <span className="font-medium">Device Info</span>
              </div>
              <div className="text-sm text-muted-foreground grid grid-cols-2 gap-2">
                <div>Model: {report.deviceInfo.marketingName}</div>
                <div>iOS: {report.deviceInfo.osVersion ?? 'Unknown'}</div>
              </div>
            </div>

            {/* Diagnostics Summary */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="h-4 w-4" />
                <span className="font-medium">Diagnostics</span>
              </div>
              <div className="text-sm text-muted-foreground flex gap-4">
                <span className="text-green-600">{report.diagnosticResults.filter(d => d.status === 'PASS').length} Passed</span>
                <span className="text-red-600">{report.diagnosticResults.filter(d => d.status === 'FAIL').length} Failed</span>
                <span className="text-yellow-600">{report.diagnosticResults.filter(d => d.status === 'WARNING').length} Warnings</span>
              </div>
            </div>

            {/* Battery */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Battery className="h-4 w-4" />
                <span className="font-medium">Battery</span>
                {!report.batteryDiagnostics && (
                  <span className="text-xs bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 px-2 py-0.5 rounded">
                    Not Verified
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {report.batteryDiagnostics 
                  ? `Health: ${report.batteryDiagnostics.maximumCapacity ?? 'Unknown'}% | Cycles: ${report.batteryDiagnostics.cycleCount ?? 'Unknown'}`
                  : 'Add battery screenshot for full analysis'
                }
              </p>
            </div>

            {/* Parts & Service */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Wrench className="h-4 w-4" />
                <span className="font-medium">Parts & Service History</span>
                {!report.partsServiceHistory && (
                  <span className="text-xs bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 px-2 py-0.5 rounded">
                    Not Verified
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {report.partsServiceHistory 
                  ? 'Parts history captured'
                  : 'Add parts screenshot for full analysis'
                }
              </p>
            </div>

            {/* Security */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="h-4 w-4" />
                <span className="font-medium">Security & Ownership</span>
              </div>
              <p className="text-sm text-muted-foreground">
                {report.securityVerification 
                  ? `Activation Lock: ${report.securityVerification.activationLockStatus} | Find My: ${report.securityVerification.findMyStatus}`
                  : 'Security status unknown'
                }
              </p>
            </div>

            {/* Physical Condition */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Camera className="h-4 w-4" />
                <span className="font-medium">Physical Condition</span>
                {!report.physicalConditionAnalysis && (
                  <span className="text-xs bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 px-2 py-0.5 rounded">
                    Not Verified
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {report.physicalConditionAnalysis 
                  ? `Condition: ${report.physicalConditionAnalysis.overall_condition}`
                  : 'Upload photos for physical condition analysis'
                }
              </p>
            </div>

            {/* Marketplace */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <ShoppingCart className="h-4 w-4" />
                <span className="font-medium">Marketplace Comparison</span>
                {!report.marketplaceListing && (
                  <span className="text-xs bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200 px-2 py-0.5 rounded">
                    Not Entered
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {report.marketplaceListing 
                  ? `Asking: ${report.marketplaceListing.askingPrice} ${report.marketplaceListing.currency}`
                  : 'Enter listing details for price comparison'
                }
              </p>
            </div>

            {/* AI Analysis Status */}
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="h-4 w-4" />
                <span className="font-medium">AI Analysis</span>
                {!report.aiAnalysis && (
                  <span className="text-xs bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 px-2 py-0.5 rounded">
                    Available
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {report.aiAnalysis 
                  ? `${report.aiAnalysis.findings.length} findings, ${report.aiAnalysis.risk_factors.length} risk factors`
                  : 'Click "Generate AI Analysis" above to add AI insights'
                }
              </p>
            </div>

            {/* Purchase Decision */}
            <div className={cn(
              'p-4 rounded-lg border-2',
              getRecommendationColor(report.purchaseDecision.recommendation)
            )}>
              <p className="font-semibold">
                {getRecommendationLabel(report.purchaseDecision.recommendation)}
              </p>
              <p className="text-sm mt-1 opacity-90">{report.purchaseDecision.reasoning}</p>
              <div className="mt-2 text-xs opacity-75">
                Score: {report.purchaseDecision.deviceConditionScore}/100 | 
                Confidence: {report.purchaseDecision.confidenceLevel}
              </div>
            </div>

            {/* Unverified Checks */}
            {report.unverifiedChecks.length > 0 && (
              <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800">
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200 mb-2">
                  <HelpCircle className="h-4 w-4 inline mr-1" />
                  Unverified Checks ({report.unverifiedChecks.length})
                </p>
                <ul className="text-xs text-yellow-700 dark:text-yellow-300 space-y-1">
                  {report.unverifiedChecks.slice(0, 5).map((check, i) => (
                    <li key={i}>• {check}</li>
                  ))}
                  {report.unverifiedChecks.length > 5 && (
                    <li>+{report.unverifiedChecks.length - 5} more</li>
                  )}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Analysis Results */}
      {analysisResult && (
        <>
          {/* Overall Assessment */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                Overall Assessment
                <span className={cn(
                  'text-xs px-2 py-1 rounded-full',
                  'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
                )}>
                  AI Interpretation
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Recommendation Badge */}
              <div className={cn(
                'p-4 rounded-lg border-2',
                getRecommendationColor(analysisResult.overall_assessment.purchase_recommendation)
              )}>
                <div className="text-lg font-semibold">
                  {getRecommendationLabel(analysisResult.overall_assessment.purchase_recommendation)}
                </div>
                <p className="text-sm mt-2">{analysisResult.overall_assessment.summary}</p>
              </div>

              {/* Condition Rating */}
              <div className="flex items-center gap-4">
                <div className="text-sm">
                  <span className="text-muted-foreground">Condition: </span>
                  <span className="font-medium">{analysisResult.overall_assessment.condition_rating}</span>
                </div>
                <div className="text-sm">
                  <span className="text-muted-foreground">Confidence: </span>
                  <span className={cn(
                    'px-2 py-0.5 rounded',
                    analysisResult.overall_assessment.confidence === 'HIGH' && 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
                    analysisResult.overall_assessment.confidence === 'MEDIUM' && 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
                    analysisResult.overall_assessment.confidence === 'LOW' && 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                  )}>
                    {analysisResult.overall_assessment.confidence}
                  </span>
                </div>
              </div>

              {/* Key Points */}
              <div className="grid grid-cols-2 gap-4">
                {analysisResult.overall_assessment.key_positives.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-green-600 dark:text-green-400">Positives</p>
                    <ul className="space-y-1">
                      {analysisResult.overall_assessment.key_positives.map((item: string, i: number) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {analysisResult.overall_assessment.key_concerns.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-red-600 dark:text-red-400">Concerns</p>
                    <ul className="space-y-1">
                      {analysisResult.overall_assessment.key_concerns.map((item: string, i: number) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Findings */}
          {analysisResult.findings.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Info className="h-5 w-5 text-blue-500" />
                  Findings ({analysisResult.findings.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysisResult.findings.map((finding: AIFindingZ) => (
                    <div
                      key={finding.id}
                      className="flex items-start gap-3 p-3 rounded-lg bg-muted/50"
                    >
                      {getSeverityIcon(finding.severity)}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium">{finding.title}</span>
                          <span className={cn('text-xs px-2 py-0.5 rounded', getSeverityBadgeColor(finding.severity))}>
                            {finding.severity}
                          </span>
                          {finding.is_verified_fact && (
                            <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                              Verified
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{finding.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Source: {finding.evidence_source} • Category: {finding.category}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Risk Factors */}
          {analysisResult.risk_factors.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-orange-500" />
                  Risk Factors ({analysisResult.risk_factors.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysisResult.risk_factors.map((risk: AIRiskFactorZ, index: number) => (
                    <div
                      key={index}
                      className="p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-2">
                        {getLikelihoodIcon(risk.likelihood)}
                        <span className="font-medium">{risk.risk}</span>
                      </div>
                      <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                        <span>Likelihood: {risk.likelihood}</span>
                        <span>Impact: {risk.impact}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-2">
                        <strong>Mitigation:</strong> {risk.mitigation}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Follow-up Questions */}
          {analysisResult.follow_up_questions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-purple-500" />
                  Questions for Seller ({analysisResult.follow_up_questions.length})
                </CardTitle>
                <CardDescription>
                  Suggested questions to ask the seller based on the analysis
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysisResult.follow_up_questions.map((q: AIFollowUpQuestionZ, index: number) => (
                    <div
                      key={index}
                      className="p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex items-start gap-2">
                        <HelpCircle className="h-4 w-4 text-purple-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-medium">{q.question}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            <strong>Why:</strong> {q.reason}
                          </p>
                          <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                            <strong>Good answer:</strong> {q.expected_good_answer}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Repair Costs */}
          {analysisResult.estimated_repair_costs.breakdown.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-green-500" />
                  Estimated Repair Costs
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(analysisResult.estimated_repair_costs.total_minimum !== null || 
                  analysisResult.estimated_repair_costs.total_maximum !== null) && (
                  <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 mb-4">
                    <p className="text-lg font-semibold text-green-800 dark:text-green-200">
                      Total Estimate: ${analysisResult.estimated_repair_costs.total_minimum ?? 0} - ${analysisResult.estimated_repair_costs.total_maximum ?? 0} {analysisResult.estimated_repair_costs.currency}
                    </p>
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 px-2">Item</th>
                        <th className="text-left py-2 px-2">Apple</th>
                        <th className="text-left py-2 px-2">Third-Party</th>
                        <th className="text-left py-2 px-2">Recommended</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysisResult.estimated_repair_costs.breakdown.map((item, index) => (
                        <tr key={index} className="border-b border-border last:border-0">
                          <td className="py-2 px-2">{item.item}</td>
                          <td className="py-2 px-2">{item.apple_cost}</td>
                          <td className="py-2 px-2">{item.third_party_cost}</td>
                          <td className="py-2 px-2 capitalize">{item.recommended_provider}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Disclaimer */}
          <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Important Disclaimer:</strong> This analysis is generated by AI and represents 
              an interpretation of the available data, not measured facts. AI-generated findings 
              should be verified through hands-on inspection. The purchase recommendation is a 
              suggestion only and should not be the sole basis for a buying decision.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
