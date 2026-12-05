import { EventEmitter } from 'events'
import type { Device, ConnectionStatus } from '../../../shared/types'
import { runAdbDevices, runAdbGetProps } from './command-runner'
import { getAndroidMarketingName } from './device-models'

const POLL_INTERVAL = 2000 // 2 seconds

/** ADB device states */
type AdbDeviceState = 'device' | 'unauthorized' | 'offline' | 'no permissions' | 'unknown'

interface ParsedAdbDevice {
  id: string
  state: AdbDeviceState
  product?: string
  model?: string
  device?: string
  transportId?: string
}

interface DeviceState {
  device: Device
  lastSeen: number
}

/**
 * Parse `adb devices -l` output to extract device information.
 * Example output:
 * List of devices attached
 * R58M23XXXXX          device usb:1-7 product:a52sxq model:SM_A528B device:a52sxq transport_id:1
 * EMULATOR30X15X2X0    device product:sdk_gphone64_x86_64 model:sdk_gphone64_x86_64 device:emu64xa transport_id:3
 * ABC123DEF456         unauthorized usb:1-5 transport_id:2
 */
export function parseAdbDevices(output: string): ParsedAdbDevice[] {
  const devices: ParsedAdbDevice[] = []
  const lines = output.split('\n')
  
  for (const line of lines) {
    // Skip header and empty lines
    if (line.startsWith('List of devices') || !line.trim()) {
      continue
    }
    
    // Parse device line: <serial> <state> [properties...]
    const parts = line.trim().split(/\s+/)
    if (parts.length < 2) continue
    
    const id = parts[0]
    const stateStr = parts[1]
    
    // Map ADB state to our type
    let state: AdbDeviceState
    switch (stateStr) {
      case 'device':
        state = 'device'
        break
      case 'unauthorized':
        state = 'unauthorized'
        break
      case 'offline':
        state = 'offline'
        break
      case 'no':
        // "no permissions" is two words
        state = parts[2] === 'permissions' ? 'no permissions' : 'unknown'
        break
      default:
        state = 'unknown'
    }
    
    // Parse additional properties (product, model, device, transport_id)
    const device: ParsedAdbDevice = { id, state }
    
    for (const part of parts.slice(2)) {
      const [key, value] = part.split(':')
      if (key && value) {
        switch (key) {
          case 'product':
            device.product = value
            break
          case 'model':
            // Model may have underscores instead of spaces
            device.model = value.replace(/_/g, ' ')
            break
          case 'device':
            device.device = value
            break
          case 'transport_id':
            device.transportId = value
            break
        }
      }
    }
    
    devices.push(device)
  }
  
  return devices
}

/**
 * Map ADB device state to ConnectionStatus.
 */
function mapStateToConnectionStatus(state: AdbDeviceState): ConnectionStatus {
  switch (state) {
    case 'device':
      return 'connected'
    case 'unauthorized':
    case 'no permissions':
      return 'connected-untrusted'
    case 'offline':
    default:
      return 'disconnected'
  }
}

class AndroidDeviceMonitor extends EventEmitter {
  private polling: boolean = false
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private devices: Map<string, DeviceState> = new Map()
  private initialPollComplete: boolean = false
  private initialPollPromise: Promise<void> | null = null

  async start(): Promise<void> {
    if (this.polling) return
    this.polling = true
    console.log('[AndroidDeviceMonitor] Starting device monitoring')
    // Run first poll immediately and wait for it
    this.initialPollPromise = this.poll()
    await this.initialPollPromise
    this.initialPollComplete = true
    console.log('[AndroidDeviceMonitor] Initial poll complete, found', this.devices.size, 'devices')
    this.pollTimer = setInterval(() => this.poll(), POLL_INTERVAL)
  }

  stop(): void {
    this.polling = false
    if (this.pollTimer) {
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }

  getDevices(): Device[] {
    const devices = Array.from(this.devices.values()).map(state => state.device)
    console.log('[AndroidDeviceMonitor] getDevices called, returning:', devices.length, 'devices')
    return devices
  }

  private async poll(): Promise<void> {
    try {
      const result = await runAdbDevices()
      console.log('[AndroidDeviceMonitor] adb devices result:', { 
        stdout: result.stdout, 
        stderr: result.stderr, 
        exitCode: result.exitCode 
      })
      
      if (result.exitCode !== 0) {
        // ADB might not be installed or running
        return
      }
      
      const parsedDevices = parseAdbDevices(result.stdout)
      console.log('[AndroidDeviceMonitor] Parsed devices:', parsedDevices)
      const now = Date.now()

      // Check for new or changed devices
      for (const parsed of parsedDevices) {
        // Skip offline devices
        if (parsed.state === 'offline') {
          continue
        }
        
        const existingState = this.devices.get(parsed.id)
        const device = await this.getDeviceDetails(parsed)

        if (!existingState) {
          // New device connected
          this.devices.set(parsed.id, { device, lastSeen: now })
          this.emit('device-connected', device)
        } else if (existingState.device.connectionStatus !== device.connectionStatus) {
          // Trust status changed
          this.devices.set(parsed.id, { device, lastSeen: now })
          this.emit('device-trust-changed', device)
        } else {
          // Update last seen
          existingState.lastSeen = now
        }
      }

      // Check for disconnected devices
      const currentIds = parsedDevices
        .filter(d => d.state !== 'offline')
        .map(d => d.id)
      
      for (const [deviceId] of this.devices.entries()) {
        if (!currentIds.includes(deviceId)) {
          this.devices.delete(deviceId)
          this.emit('device-disconnected', deviceId)
        }
      }
    } catch (error) {
      // ADB might not be installed; log the error
      console.error('[AndroidDeviceMonitor] Poll error:', error)
    }
  }

  private async getDeviceDetails(parsed: ParsedAdbDevice): Promise<Device> {
    const connectionStatus = mapStateToConnectionStatus(parsed.state)
    
    let name = parsed.model || 'Android Device'
    let model = parsed.model || ''
    let marketingName = parsed.model || 'Android Device'
    let osVersion: string | undefined
    let serialNumber: string | undefined
    let manufacturer = ''

    // Only query device properties if authorized
    if (connectionStatus === 'connected') {
      try {
        const props = await runAdbGetProps(parsed.id, [
          'ro.product.manufacturer',
          'ro.product.model',
          'ro.product.marketname',
          'ro.product.name',
          'ro.build.version.release',
          'ro.serialno'
        ])
        
        manufacturer = props['ro.product.manufacturer'] || ''
        model = props['ro.product.model'] || model
        const marketName = props['ro.product.marketname'] || props['ro.product.name']
        marketingName = getAndroidMarketingName(manufacturer, model, marketName)
        name = marketingName
        osVersion = props['ro.build.version.release']
        serialNumber = props['ro.serialno']
      } catch (error) {
        console.log('[AndroidDeviceMonitor] Could not get device properties:', error)
      }
    }

    return {
      id: parsed.id,
      type: 'android',
      name,
      model,
      marketingName,
      connectionStatus,
      serialNumber,
      osVersion
    }
  }
}

// Singleton instance
let monitor: AndroidDeviceMonitor | null = null

export function getAndroidDeviceMonitor(): AndroidDeviceMonitor {
  if (!monitor) {
    monitor = new AndroidDeviceMonitor()
  }
  return monitor
}
