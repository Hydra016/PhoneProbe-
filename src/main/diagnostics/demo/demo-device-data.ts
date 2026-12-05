import type { Device, DiagnosticResult } from '../../../shared/types'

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

    // Battery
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
      id: 'battery-health',
      name: 'Battery Health',
      value: '90%',
      status: 'PASS',
      evidenceSource: 'DEMO_SIMULATED',
      timestamp,
      confidence: 'HIGH',
      rawOutput: 'Matches advertised 90%'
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
