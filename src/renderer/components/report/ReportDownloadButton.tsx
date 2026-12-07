import { useState, useCallback } from 'react'
import { Download, Loader2, CheckCircle2, FileText, FileJson } from 'lucide-react'
import { Button } from '../ui/button'
import { getElectronAPI } from '../../lib/electron-api'
import type { InspectionReport } from '../../../shared/types/report'
import type { MarketValuation } from '../../../shared/types/valuation'

interface ReportDownloadButtonProps {
  report: InspectionReport
  valuation?: MarketValuation | null
  deviceName?: string
  variant?: 'default' | 'outline' | 'secondary'
  size?: 'default' | 'sm' | 'lg'
  format?: 'json' | 'pdf' | 'both'
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 50)
}

export function ReportDownloadButton({
  report,
  valuation = null,
  deviceName,
  variant = 'outline',
  size = 'default',
  format = 'both'
}: ReportDownloadButtonProps) {
  const [isExporting, setIsExporting] = useState(false)
  const [exportType, setExportType] = useState<'json' | 'pdf' | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const name = deviceName || report.deviceInfo.marketingName || 'device'
  const sanitizedName = sanitizeFilename(name)
  const timestamp = new Date(report.createdAt).toISOString().split('T')[0]

  const handleDownloadJSON = useCallback(async () => {
    setIsExporting(true)
    setExportType('json')
    setError(null)
    setIsSuccess(false)

    try {
      const api = getElectronAPI()
      if (!api) {
        throw new Error('Electron API not available')
      }

      const jsonContent = await api.exportReport(report)
      const filename = `inspection-${sanitizedName}-${timestamp}.json`

      const blob = new Blob([jsonContent], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      setIsSuccess(true)
      setTimeout(() => setIsSuccess(false), 2000)
    } catch (err) {
      console.error('[ReportDownloadButton] JSON export error:', err)
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setIsExporting(false)
      setExportType(null)
    }
  }, [report, sanitizedName, timestamp])

  const handleDownloadPDF = useCallback(async () => {
    setIsExporting(true)
    setExportType('pdf')
    setError(null)
    setIsSuccess(false)

    try {
      const api = getElectronAPI()
      if (!api) {
        throw new Error('Electron API not available')
      }

      const pdfData = await api.exportReportPDF(report, valuation)
      const filename = `inspection-${sanitizedName}-${timestamp}.pdf`

      const blob = new Blob([new Uint8Array(pdfData)], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      setIsSuccess(true)
      setTimeout(() => setIsSuccess(false), 2000)
    } catch (err) {
      console.error('[ReportDownloadButton] PDF export error:', err)
      setError(err instanceof Error ? err.message : 'PDF export failed')
    } finally {
      setIsExporting(false)
      setExportType(null)
    }
  }, [report, valuation, sanitizedName, timestamp])

  if (format === 'json') {
    return (
      <div className="inline-flex flex-col items-start">
        <Button
          onClick={handleDownloadJSON}
          disabled={isExporting}
          variant={variant}
          size={size}
        >
          {isExporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Exporting...
            </>
          ) : isSuccess ? (
            <>
              <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" />
              Downloaded
            </>
          ) : (
            <>
              <FileJson className="mr-2 h-4 w-4" />
              Download JSON
            </>
          )}
        </Button>
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </div>
    )
  }

  if (format === 'pdf') {
    return (
      <div className="inline-flex flex-col items-start">
        <Button
          onClick={handleDownloadPDF}
          disabled={isExporting}
          variant={variant}
          size={size}
        >
          {isExporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generating PDF...
            </>
          ) : isSuccess ? (
            <>
              <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" />
              Downloaded
            </>
          ) : (
            <>
              <FileText className="mr-2 h-4 w-4" />
              Download PDF
            </>
          )}
        </Button>
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </div>
    )
  }

  // Both formats - dropdown style
  return (
    <div className="inline-flex flex-col items-start">
      <div className="flex gap-2">
        <Button
          onClick={handleDownloadPDF}
          disabled={isExporting}
          variant={variant}
          size={size}
        >
          {isExporting && exportType === 'pdf' ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : isSuccess && exportType === 'pdf' ? (
            <>
              <CheckCircle2 className="mr-2 h-4 w-4 text-green-500" />
              Downloaded
            </>
          ) : (
            <>
              <FileText className="mr-2 h-4 w-4" />
              PDF Report
            </>
          )}
        </Button>
        <Button
          onClick={handleDownloadJSON}
          disabled={isExporting}
          variant="ghost"
          size={size}
          title="Download raw JSON data"
        >
          {isExporting && exportType === 'json' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileJson className="h-4 w-4" />
          )}
        </Button>
      </div>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  )
}
