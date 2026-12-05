import type { Device, DiagnosticResult } from '../../../shared/types'
import type { PartsServiceHistory } from '../../../shared/types/parts-service'
import type { BatteryDiagnosticsResult } from '../../../shared/types/battery'
import type { SecurityVerification } from '../../../shared/types/security'
import type { MarketplaceListing } from '../../../shared/types/marketplace'

export const DEMO_DEVICE: Device = {
  id: 'demo-device-001',
  type: 'ios',
  name: 'iPhone 17',
  model: 'iPhone18,1',
  marketingName: 'iPhone 17',
  connectionStatus: 'connected',
  serialNumber: 'DEMO-SERIAL-001',
  osVersion: '19.0'
}

export const DEMO_DEVICE_CONTEXT = {
  askingPrice: 700,
  currency: 'EUR',
  currencySymbol: '€',
  location: 'Riga, Latvia',
  advertisedBatteryHealth: 90
}

/** Demo battery diagnostics with both USB-available and manual-check fields */
export const DEMO_BATTERY_DIAGNOSTICS: BatteryDiagnosticsResult = {
  level: 85,
  isCharging: false,
  externalPowerConnected: true,
  maximumCapacity: 90,
  cycleCount: 342,
  designCapacity: 3274,
  currentFullChargeCapacity: 2947,
  temperature: 28.5,
  voltage: 4150,
  manufacturer: null,
  manufacturingDate: null,
  firstUseDate: null,
  isReplacement: false,
  dataSource: 'usb',
  unavailableFields: ['manufacturer', 'manufacturingDate', 'firstUseDate']
}

/** Demo parts/service history with some components verified */
export const DEMO_PARTS_SERVICE_HISTORY: PartsServiceHistory = {
  battery: {
    status: 'genuine',
    source: 'screenshot',
    notes: 'Original Apple battery'
  },
  display: {
    status: 'genuine_replacement',
    source: 'screenshot',
    notes: 'Replaced by Apple Authorized Service Provider'
  },
  logicBoard: {
    status: 'genuine',
    source: 'screenshot',
    notes: null
  },
  frontCamera: {
    status: 'genuine',
    source: 'screenshot',
    notes: null
  },
  rearCameras: {
    status: 'genuine',
    source: 'screenshot',
    notes: null
  },
  faceId: {
    status: 'genuine',
    source: 'screenshot',
    notes: null
  },
  chargingPort: null, // Not verified - demonstrates MANUAL_CHECK_REQUIRED flow
  housing: null
}

/** Demo security verification status */
export const DEMO_SECURITY_VERIFICATION: SecurityVerification = {
  activationLockStatus: 'unlocked',
  findMyStatus: 'disabled',
  mdmEnrolled: false,
  carrierLockStatus: 'unlocked',
  imeiBlacklistStatus: 'unknown', // Can't verify via USB, requires external service
  verificationSources: {
    activationLock: 'usb',
    findMy: 'usb',
    mdm: 'usb',
    carrierLock: 'usb',
    imeiBlacklist: null
  },
  manualCheckLinks: {
    appleCoverage: 'https://checkcoverage.apple.com',
    imeiCheck: 'https://www.numuri.lv',
    lmtCheck: 'https://www.lmt.lv',
    tele2Check: 'https://www.tele2.lv',
    biteCheck: 'https://www.bite.lv'
  }
}

/** Demo marketplace listing for comprehensive demo */
export const DEMO_MARKETPLACE_LISTING: MarketplaceListing = {
  listingUrl: 'https://ss.lv/msg/electronics/phones/iphone/demo-12345.html',
  pastedDescription: 'Selling iPhone 17, 256GB, in excellent condition. Battery health 90%. Always kept in case. Original box included.',
  askingPrice: 700,
  advertisedBatteryHealth: 90,
  advertisedModel: 'iPhone 17',
  advertisedStorage: '256 GB',
  advertisedCondition: 'excellent',
  sellerLocation: 'Riga, Latvia',
  currency: 'EUR'
}

export function getDemoDiagnostics(): DiagnosticResult[] {
  const timestamp = Date.now()

  return [
    // Identity
    {
      id: 'device-model',
      name: 'Model',
      value: 'iPhone 17',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH',
      rawOutput: 'iPhone18,1'
    },
    {
      id: 'hardware-model',
      name: 'Hardware Model',
      value: 'iPhone18,1',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },
    {
      id: 'serial-number',
      name: 'Serial Number',
      value: 'DEMO-SERIAL-001',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },
    {
      id: 'imei',
      name: 'IMEI',
      value: '123456789012345',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },

    // System
    {
      id: 'os-version',
      name: 'iOS Version',
      value: '19.0',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },
    {
      id: 'activation-status',
      name: 'Activation Status',
      value: 'Activated',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },

    // Storage
    {
      id: 'storage-capacity',
      name: 'Storage Capacity',
      value: '256 GB',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },
    {
      id: 'storage-available',
      name: 'Available Storage',
      value: '240.0 GB',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },

    // Battery - USB Available
    {
      id: 'battery-level',
      name: 'Battery Level',
      value: '85%',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },
    {
      id: 'charging-status',
      name: 'Charging Status',
      value: 'Not Charging',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },
    {
      id: 'external-power',
      name: 'External Power',
      value: 'Connected',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },

    // Battery - Manual Check Required (with demo values to show analysis result)
    {
      id: 'battery-health',
      name: 'Battery Health',
      value: '90%',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH',
      rawOutput: 'Maximum capacity matches advertised 90%'
    },
    {
      id: 'battery-cycle-count',
      name: 'Cycle Count',
      value: 342,
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH',
      rawOutput: 'Cycle count within normal range (< 500)'
    },

    // Carrier
    {
      id: 'sim-status',
      name: 'SIM Status',
      value: 'kCTSIMSupportSIMStatusReady',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    },
    {
      id: 'carrier-lock',
      name: 'Carrier Lock',
      value: 'Unlocked',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH'
    }
  ]
}
