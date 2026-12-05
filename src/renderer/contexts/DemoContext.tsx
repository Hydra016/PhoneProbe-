import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getElectronAPI } from '../lib/electron-api'

interface DemoContextType {
  isDemo: boolean
  setIsDemo: (enabled: boolean) => Promise<void>
}

const DemoContext = createContext<DemoContextType | null>(null)

export function DemoProvider({ children }: { children: ReactNode }) {
  const [isDemo, setIsDemoState] = useState(false)

  useEffect(() => {
    // Load demo state from main process
    const api = getElectronAPI()
    if (api) {
      api.getDemoState().then(state => {
        setIsDemoState(state.enabled)
      })
    }
  }, [])

  const setIsDemo = async (enabled: boolean) => {
    const api = getElectronAPI()
    if (api) {
      await api.setDemoEnabled(enabled)
      setIsDemoState(enabled)
    }
  }

  return (
    <DemoContext.Provider value={{ isDemo, setIsDemo }}>
      {children}
    </DemoContext.Provider>
  )
}

export function useDemo() {
  const context = useContext(DemoContext)
  if (!context) {
    throw new Error('useDemo must be used within a DemoProvider')
  }
  return context
}
