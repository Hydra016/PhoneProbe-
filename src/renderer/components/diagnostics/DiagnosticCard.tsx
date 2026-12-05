import type { DiagnosticResult } from '../../../shared/types'
import { StatusBadge } from './StatusBadge'
import { EvidenceTag } from './EvidenceTag'

interface DiagnosticCardProps {
  result: DiagnosticResult
}

export function DiagnosticCard({ result }: DiagnosticCardProps) {
  const displayValue = result.value !== null && result.value !== undefined
    ? String(result.value)
    : '—'

  return (
    <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{result.name}</p>
        <p className="text-xs text-muted-foreground">
          {displayValue}
        </p>
      </div>
      
      <div className="flex items-center gap-2 ml-4">
        <EvidenceTag source={result.evidenceSource} />
        <StatusBadge status={result.status} showLabel={false} />
      </div>
    </div>
  )
}
