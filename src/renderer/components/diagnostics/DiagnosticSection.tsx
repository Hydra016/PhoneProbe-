import type { DiagnosticResult } from '../../../shared/types'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { DiagnosticCard } from './DiagnosticCard'

interface DiagnosticSectionProps {
  title: string
  results: DiagnosticResult[]
}

export function DiagnosticSection({ title, results }: DiagnosticSectionProps) {
  if (results.length === 0) {
    return null
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="divide-y divide-border">
          {results.map(result => (
            <DiagnosticCard key={result.id} result={result} />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
