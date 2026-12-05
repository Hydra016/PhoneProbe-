import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Device, DiagnosticResult } from '../../shared/types'
import { getElectronAPI } from '../lib/electron-api'
import { useDemo } from './DemoContext'

interface DeviceContextType {
  device: Device | null
  diagnostics: DiagnosticResult[]
  isLoading: boolean
  error: string | null
  refreshDevice: () => Promise<void>
}

const DeviceContext = createContext<DeviceContextType | null>(null)

export function DeviceProvider({ children }: { children: ReactNode }) {
  const [device, setDevice] = useState<Device | null>(null)
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { isDemo } = useDemo()

  const refreshDevice = async () => {
    const api = getElectronAPI()
    console.log('[DeviceContext] refreshDevice called, api:', !!api)
    if (!api) return

    setIsLoading(true)
    setError(null)

    try {
      console.log('[DeviceContext] Calling listDevices...')
      const devices = await api.listDevices()
      console.log('[DeviceContext] listDevices returned:', devices)
      
      if (devices.length > 0) {
        const selectedDevice = devices[0]
        setDevice(selectedDevice)

        // Fetch diagnostics for the device
        console.log('[DeviceContext] Fetching device info for:', selectedDevice.id)
        const info = await api.getDeviceInfo(selectedDevice.id)
        if (info) {
          setDevice(info.device)
          setDiagnostics(info.diagnostics)
          console.log('[DeviceContext] Got device info:', info.device.marketingName)
        }
      } else {
        console.log('[DeviceContext] No devices found')
        setDevice(null)
        setDiagnostics([])
      }
    } catch (err) {
      console.error('[DeviceContext] Error:', err)
      setError(err instanceof Error ? err.message : 'Failed to get device info')
    } finally {
      setIsLoading(false)
    }
  }

  // Load devices on mount and when demo mode changes
  useEffect(() => {
    refreshDevice()
  }, [isDemo])

  // Listen for device events
  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return

    const unsubConnect = api.onDeviceConnected((newDevice) => {
      setDevice(newDevice)
      // Fetch full diagnostics
      api.getDeviceInfo(newDevice.id).then(info => {
        if (info) {
          setDevice(info.device)
          setDiagnostics(info.diagnostics)
        }
      })
    })

    const unsubDisconnect = api.onDeviceDisconnected(() => {
      setDevice(null)
      setDiagnostics([])
    })

    const unsubTrustChanged = api.onDeviceTrustChanged((updatedDevice) => {
      setDevice(updatedDevice)
      // Refetch diagnostics if now trusted
      if (updatedDevice.connectionStatus === 'connected') {
        api.getDeviceInfo(updatedDevice.id).then(info => {
          if (info) {
            setDiagnostics(info.diagnostics)
          }
        })
      }
    })

    return () => {
      unsubConnect()
      unsubDisconnect()
      unsubTrustChanged()
    }
  }, [])

  return (
    <DeviceContext.Provider value={{ device, diagnostics, isLoading, error, refreshDevice }}>
      {children}
    </DeviceContext.Provider>
  )
}

export function useDevice() {
  const context = useContext(DeviceContext)
  if (!context) {
    throw new Error('useDevice must be used within a DeviceProvider')
  }
  return context
}
