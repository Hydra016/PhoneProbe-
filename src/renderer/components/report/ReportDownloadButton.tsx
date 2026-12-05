import { useState, useCallback } from 'react'
import { Download, Loader2, CheckCircle2 } from 'lucide-react'
import { Button } from '../ui/button'
import { getElectronAPI } from '../../lib/electron-api'
import type { InspectionReport } from '../../../shared/types/report'

interface ReportDownloadButtonProps {
  report: InspectionReport
  deviceName?: string
  variant?: 'default' | 'outline' | 'secondary'
  size?: 'default' | 'sm' | 'lg'
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 50)
}

export function ReportDownloadButton({
  report,
  deviceName,
  variant = 'outline',
  size = 'default'
}: ReportDownloadButtonProps) {
  const [isExporting, setIsExporting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDownload = useCallback(async () => {
    setIsExporting(true)
    setError(null)
    setIsSuccess(false)

    try {
      const api = getElectronAPI()
      if (!api) {
        throw new Error('Electron API not available')
      }

      // Export report to JSON
      const jsonContent = await api.exportReport(report)

      // Generate filename
      const name = deviceName || report.deviceInfo.marketingName || 'device'
      const sanitizedName = sanitizeFilename(name)
      const timestamp = new Date(report.createdAt).toISOString().split('T')[0]
      const filename = `inspection-${sanitizedName}-${timestamp}.json`

      // Create download via blob and anchor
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
      console.error('[ReportDownloadButton] Export error:', err)
      setError(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setIsExporting(false)
    }
  }, [report, deviceName])

  return (
    <div className="inline-flex flex-col items-start">
      <Button
        onClick={handleDownload}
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
            <Download className="mr-2 h-4 w-4" />
            Download Report
          </>
        )}
      </Button>
      {error && (
        <p className="text-xs text-red-500 mt-1">{error}</p>
      )}
    </div>
  )
}
