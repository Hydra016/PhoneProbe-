import type { DiagnosticStatus } from '../../../shared/types/diagnostic'
import { cn } from '../../lib/utils'

interface StatusBadgeProps {
  status: DiagnosticStatus
  showLabel?: boolean
}

const statusConfig: Record<DiagnosticStatus, { label: string; className: string }> = {
  PASS: {
    label: 'Pass',
    className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
  },
  FAIL: {
    label: 'Fail',
    className: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
  },
  WARNING: {
    label: 'Warning',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
  },
  UNKNOWN: {
    label: 'Unknown',
    className: 'bg-gray-100 text-gray-600 dark:bg-gray-800/30 dark:text-gray-400'
  },
  UNSUPPORTED: {
    label: 'N/A',
    className: 'bg-gray-100 text-gray-500 dark:bg-gray-800/30 dark:text-gray-500'
  },
  MANUAL_CHECK_REQUIRED: {
    label: 'Manual Check',
    className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
  }
}

export function StatusBadge({ status, showLabel = true }: StatusBadgeProps) {
  const config = statusConfig[status]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium',
        config.className
      )}
    >
      <span
        className={cn(
          'w-1.5 h-1.5 rounded-full',
          status === 'PASS' && 'bg-green-500',
          status === 'FAIL' && 'bg-red-500',
          status === 'WARNING' && 'bg-amber-500',
          status === 'UNKNOWN' && 'bg-gray-400',
          status === 'UNSUPPORTED' && 'bg-gray-400',
          status === 'MANUAL_CHECK_REQUIRED' && 'bg-blue-500'
        )}
      />
      {showLabel && config.label}
    </span>
  )
}
