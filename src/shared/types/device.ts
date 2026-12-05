export type DeviceType = 'ios' | 'android' | 'unknown'

export type ConnectionStatus =
  | 'disconnected'
  | 'connected'
  | 'connected-untrusted'

export interface Device {
  id: string
  type: DeviceType
  name: string
  model: string
  marketingName: string
  connectionStatus: ConnectionStatus
  serialNumber?: string
  osVersion?: string
}

export interface DeviceConnectionEvent {
  type: 'connected' | 'disconnected' | 'trust-changed'
  device?: Device
  deviceId?: string
}
