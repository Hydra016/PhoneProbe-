import type { ComponentStatusZ } from '../schemas'

/**
 * Component entry in the parts/service history
 */
export interface ComponentEntry {
  /** Status of the component */
  status: ComponentStatusZ
  /** Source of the status information */
  source: 'usb' | 'screenshot' | 'manual'
  /** Additional notes about the component */
  notes: string | null
}

/**
 * Parts and service history for iPhone components
 * Tracks the status of replaceable components
 */
export interface PartsServiceHistory {
  /** Battery component status */
  battery: ComponentEntry | null
  /** Display/screen component status */
  display: ComponentEntry | null
  /** Logic board component status */
  logicBoard: ComponentEntry | null
  /** Front-facing camera component status */
  frontCamera: ComponentEntry | null
  /** Rear camera system component status */
  rearCameras: ComponentEntry | null
  /** Face ID sensor component status */
  faceId: ComponentEntry | null
  /** Charging port (Lightning/USB-C) component status */
  chargingPort: ComponentEntry | null
  /** Housing/enclosure component status */
  housing: ComponentEntry | null
}

/**
 * All component keys in the parts/service history
 */
export const COMPONENT_KEYS = [
  'battery',
  'display',
  'logicBoard',
  'frontCamera',
  'rearCameras',
  'faceId',
  'chargingPort',
  'housing'
] as const

export type ComponentKey = typeof COMPONENT_KEYS[number]

/**
 * Human-readable labels for component keys
 */
export const COMPONENT_LABELS: Record<ComponentKey, string> = {
  battery: 'Battery',
  display: 'Display',
  logicBoard: 'Logic Board',
  frontCamera: 'Front Camera',
  rearCameras: 'Rear Camera System',
  faceId: 'Face ID',
  chargingPort: 'Charging Port',
  housing: 'Housing'
}

/**
 * Human-readable labels for component statuses
 */
export const STATUS_LABELS: Record<ComponentStatusZ, string> = {
  genuine: 'Genuine Apple Part',
  genuine_replacement: 'Genuine Apple Replacement',
  previously_used_genuine: 'Previously Used Genuine Part',
  unknown: 'Unknown',
  repair_incomplete: 'Repair Incomplete',
  potential_inconsistency: 'Potential Inconsistency',
  not_verified: 'Not Verified',
  not_supported: 'Not Supported on This Device'
}
