import { useState, useEffect, useCallback } from 'react'
import { getElectronAPI, type SettingsData } from '../lib/electron-api'

const DEFAULT_SETTINGS: SettingsData = {
  theme: 'system',
  demoMode: false
}

export function useSettings() {
  const [settings, setSettingsState] = useState<SettingsData>(DEFAULT_SETTINGS)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const api = getElectronAPI()
    if (api) {
      api.getSettings()
        .then(setSettingsState)
        .finally(() => setIsLoading(false))
    } else {
      setIsLoading(false)
    }
  }, [])

  const updateSettings = useCallback(async (newSettings: Partial<SettingsData>) => {
    const api = getElectronAPI()
    if (api) {
      await api.setSettings(newSettings)
      setSettingsState(prev => ({ ...prev, ...newSettings }))
    }
  }, [])

  return { settings, updateSettings, isLoading }
}
