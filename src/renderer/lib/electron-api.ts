import type { ElectronAPI } from '../../shared/ipc-channels'

export function getElectronAPI(): ElectronAPI | null {
  if (typeof window !== 'undefined' && window.electronAPI) {
    return window.electronAPI
  }
  return null
}

// Re-export types
export type { 
  ElectronAPI, 
  DependencyCheckResult, 
  InstallInstructions,
  SettingsData,
  DeviceInfoResult,
  LLMSettingsResponse
} from '../../shared/ipc-channels'
