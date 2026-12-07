import { useState, useEffect, useCallback } from 'react'
import { Smartphone, ArrowRight, Brain, FileText } from 'lucide-react'
import type { Page } from '../App'
import { useDevice } from '../contexts/DeviceContext'
import { useDemo } from '../contexts/DemoContext'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { DeviceSummaryCard } from '../components/device/DeviceSummaryCard'
import { DiagnosticSummary } from '../components/diagnostics/DiagnosticSummary'
import { TrustPrompt } from '../components/device/TrustPrompt'
import { ReportSummary } from '../components/report/ReportSummary'
import { ReportDownloadButton } from '../components/report/ReportDownloadButton'
import { getElectronAPI } from '../lib/electron-api'
import type { PurchaseDecision } from '../../shared/types/decision'
import type { InspectionReport, ReportGenerationInput } from '../../shared/types/report'

interface OverviewProps {
  onNavigate: (page: Page) => void
}

export function Overview({ onNavigate }: OverviewProps) {
  const { device, diagnostics, isLoading } = useDevice()
  const { isDemo } = useDemo()
  const [purchaseDecision, setPurchaseDecision] = useState<PurchaseDecision | null>(null)
  const [report, setReport] = useState<InspectionReport | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  // Generate report when device and diagnostics are available
  const generateReport = useCallback(async () => {
    if (!device || diagnostics.length === 0) return

    setIsGenerating(true)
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
      setPurchaseDecision(generatedReport.purchaseDecision)
    } catch (err) {
      console.error('[Overview] Failed to generate report:', err)
    } finally {
      setIsGenerating(false)
    }
  }, [device, diagnostics, isDemo])

  // Auto-generate report when device connects
  useEffect(() => {
    if (device && diagnostics.length > 0 && !report) {
      generateReport()
    }
  }, [device, diagnostics, report, generateReport])

  // Reset report when device disconnects
  useEffect(() => {
    if (!device) {
      setReport(null)
      setPurchaseDecision(null)
    }
  }, [device])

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

  // No device connected
  if (!device) {
    return (
      <div className="flex items-center justify-center h-full">
        <Card className="max-w-md text-center">
          <CardHeader>
            <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Smartphone className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>Connect a Device</CardTitle>
            <CardDescription>
              Connect an iPhone or Android phone via USB to begin inspection.
              {!isDemo && ' Or enable Demo Mode in Settings to try the app.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => onNavigate('settings')}>
              Go to Settings
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Device needs trust
  if (device.connectionStatus === 'connected-untrusted') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Device Connected</h1>
          <p className="text-sm text-muted-foreground">
            Authorization required to continue
          </p>
        </div>
        <TrustPrompt />
      </div>
    )
  }

  // Device connected and trusted
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">
            Device inspection summary
          </p>
        </div>
        <div className="flex items-center gap-2">
          {report && (
            <ReportDownloadButton 
              report={report} 
              deviceName={device.marketingName}
              variant="outline"
            />
          )}
          <Button onClick={() => onNavigate('device-info')}>
            View Details
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Report Summary */}
      {diagnostics.length > 0 && (
        <ReportSummary
          device={device}
          diagnostics={diagnostics}
          purchaseDecision={purchaseDecision}
          batteryHealth={null} // Battery health requires screenshot in most cases
          timestamp={report?.createdAt}
        />
      )}

      <DeviceSummaryCard device={device} diagnostics={diagnostics} />

      {diagnostics.length > 0 && (
        <div>
          <h2 className="text-lg font-medium mb-4">Diagnostic Summary</h2>
          <DiagnosticSummary diagnostics={diagnostics} />
        </div>
      )}

      {/* Generate Full Report CTA */}
      {diagnostics.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Brain className="h-5 w-5" />
              Want a More Detailed Analysis?
            </CardTitle>
            <CardDescription>
              Generate a comprehensive AI-powered inspection report with findings, 
              risk factors, and purchase recommendations.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Button onClick={() => onNavigate('ai-analysis')}>
              <Brain className="mr-2 h-4 w-4" />
              Generate AI Analysis
            </Button>
            <Button variant="outline" onClick={() => onNavigate('battery')}>
              <FileText className="mr-2 h-4 w-4" />
              Add Battery Data
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
