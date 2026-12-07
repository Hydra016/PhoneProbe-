import { EventEmitter } from 'events'
import type { Device, ConnectionStatus } from '../../../shared/types'
import { runIdeviceId, runIdevicePair, runIdeviceInfo } from './command-runner'
import { parseDeviceList } from './ios-device-detector'
import { parseIdeviceInfo } from './ideviceinfo-parser'
import { getMarketingName } from './device-models'

const POLL_INTERVAL = 2000 // 2 seconds

interface DeviceState {
  device: Device
  lastSeen: number
}

class IosDeviceMonitor extends EventEmitter {
  private polling: boolean = false
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private devices: Map<string, DeviceState> = new Map()
  private initialPollComplete: boolean = false
  private initialPollPromise: Promise<void> | null = null

  async start(): Promise<void> {
    if (this.polling) return
    this.polling = true
    console.log('[DeviceMonitor] Starting device monitoring')
    // Prefer go-ios tunnel readiness before the first poll (iOS 17+)
    try {
      const { getTunnelManager } = await import('./tunnel-manager')
      await getTunnelManager().ensureStarted()
    } catch (error) {
      console.warn('[DeviceMonitor] Tunnel setup skipped:', error)
    }
    // Run first poll immediately and wait for it
    this.initialPollPromise = this.poll()
    await this.initialPollPromise
    this.initialPollComplete = true
    console.log('[DeviceMonitor] Initial poll complete, found', this.devices.size, 'devices')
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
    console.log('[DeviceMonitor] getDevices called, returning:', devices.length, 'devices')
    return devices
  }

  private async poll(): Promise<void> {
    try {
      const result = await runIdeviceId()
      console.log('[DeviceMonitor] idevice_id result:', { 
        stdout: result.stdout, 
        stderr: result.stderr, 
        exitCode: result.exitCode 
      })
      const udids = parseDeviceList(result.stdout)
      console.log('[DeviceMonitor] Parsed UDIDs:', udids)
      const now = Date.now()

      // Check for new or changed devices
      for (const udid of udids) {
        const existingState = this.devices.get(udid)
        const device = await this.getDeviceDetails(udid)

        if (!existingState) {
          // New device connected
          this.devices.set(udid, { device, lastSeen: now })
          this.emit('device-connected', device)
        } else if (existingState.device.connectionStatus !== device.connectionStatus) {
          // Trust status changed
          this.devices.set(udid, { device, lastSeen: now })
          this.emit('device-trust-changed', device)
        } else {
          // Update last seen
          existingState.lastSeen = now
        }
      }

      // Check for disconnected devices
      for (const [udid, state] of this.devices.entries()) {
        if (!udids.includes(udid)) {
          this.devices.delete(udid)
          this.emit('device-disconnected', udid)
        }
      }
    } catch (error) {
      // libimobiledevice might not be installed; log the error
      console.error('[DeviceMonitor] Poll error:', error)
    }
  }

  private async getDeviceDetails(udid: string): Promise<Device> {
    // Check trust status
    const pairResult = await runIdevicePair('validate', udid)
    const isTrusted = pairResult.exitCode === 0

    let connectionStatus: ConnectionStatus = isTrusted ? 'connected' : 'connected-untrusted'
    let name = 'iPhone'
    let model = ''
    let marketingName = 'iPhone'
    let osVersion: string | undefined
    let serialNumber: string | undefined

    if (isTrusted) {
      // Get device info
      const infoResult = await runIdeviceInfo(udid)
      if (infoResult.exitCode === 0) {
        const info = parseIdeviceInfo(infoResult.stdout)
        name = info.DeviceName || name
        model = info.ProductType || model
        marketingName = getMarketingName(model) || marketingName
        osVersion = info.ProductVersion
        serialNumber = info.SerialNumber
      }
    }

    return {
      id: udid,
      type: 'ios',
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
let monitor: IosDeviceMonitor | null = null

export function getDeviceMonitor(): IosDeviceMonitor {
  if (!monitor) {
    monitor = new IosDeviceMonitor()
  }
  return monitor
}
