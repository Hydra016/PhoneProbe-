import type { DiagnosticResult } from '../../../shared/types'
import { CheckCircle, AlertTriangle, XCircle, HelpCircle } from 'lucide-react'

interface DiagnosticSummaryProps {
  diagnostics: DiagnosticResult[]
}

export function DiagnosticSummary({ diagnostics }: DiagnosticSummaryProps) {
  const counts = {
    pass: diagnostics.filter(d => d.status === 'PASS').length,
    warning: diagnostics.filter(d => d.status === 'WARNING').length,
    fail: diagnostics.filter(d => d.status === 'FAIL').length,
    unknown: diagnostics.filter(d => d.status === 'UNKNOWN' || d.status === 'UNSUPPORTED').length
  }

  const stats = [
    {
      label: 'Passed',
      count: counts.pass,
      icon: CheckCircle,
      color: 'text-green-500'
    },
    {
      label: 'Warnings',
      count: counts.warning,
      icon: AlertTriangle,
      color: 'text-amber-500'
    },
    {
      label: 'Failed',
      count: counts.fail,
      icon: XCircle,
      color: 'text-red-500'
    },
    {
      label: 'Unknown',
      count: counts.unknown,
      icon: HelpCircle,
      color: 'text-gray-400'
    }
  ]

  return (
    <div className="grid grid-cols-4 gap-4">
      {stats.map(stat => {
        const Icon = stat.icon
        return (
          <div
            key={stat.label}
            className="flex items-center gap-3 p-4 rounded-lg bg-muted/50"
          >
            <Icon className={`h-5 w-5 ${stat.color}`} />
            <div>
              <p className="text-2xl font-semibold">{stat.count}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
