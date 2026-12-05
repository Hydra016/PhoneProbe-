export interface DemoDeviceData {
  model: string
  marketingName: string
  productType: string
  serialNumber: string
  imei: string
  osVersion: string
  storageCapacity: string
  storageAvailable: string
  batteryLevel: number
  batteryHealth: number
  activationStatus: string
  carrierInfo: string
  simLock: string
  region: string
  askingPrice: number
  currency: string
  location: string
}

export interface DemoModeState {
  enabled: boolean
  deviceData: DemoDeviceData | null
}
