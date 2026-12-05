import { FlaskConical } from 'lucide-react'

export function DemoBanner() {
  return (
    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-xs font-medium">
      <FlaskConical className="h-3 w-3" />
      <span>DEMO MODE — Simulated Data</span>
    </div>
  )
}
