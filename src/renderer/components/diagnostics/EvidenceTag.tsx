import type { EvidenceSource } from '../../../shared/types/diagnostic'
import { cn } from '../../lib/utils'

interface EvidenceTagProps {
  source: EvidenceSource
}

const sourceLabels: Record<EvidenceSource, string> = {
  USB_DIAGNOSTIC: 'USB Diagnostic',
  SYSTEM_QUERY: 'System Query',
  USER_INPUT: 'User Input',
  DEMO_SIMULATED: 'Demo Simulated'
}

const sourceStyles: Record<EvidenceSource, string> = {
  USB_DIAGNOSTIC: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  SYSTEM_QUERY: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  USER_INPUT: 'bg-gray-100 text-gray-800 dark:bg-gray-800/30 dark:text-gray-300',
  DEMO_SIMULATED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
}

export function EvidenceTag({ source }: EvidenceTagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium',
        sourceStyles[source]
      )}
    >
      {sourceLabels[source]}
    </span>
  )
}
