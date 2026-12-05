import { useState, useEffect } from 'react'
import { ThemeProvider } from './contexts/ThemeContext'
import { DeviceProvider } from './contexts/DeviceContext'
import { DemoProvider } from './contexts/DemoContext'
import { AppLayout } from './components/layout/AppLayout'
import { AgentBubble } from './components/agent/AgentBubble'
import { Overview } from './pages/Overview'
import { DeviceInfo } from './pages/DeviceInfo'
import { Battery } from './pages/Battery'
import { PartsRepairs } from './pages/PartsRepairs'
import { PhysicalCondition } from './pages/PhysicalCondition'
import { SecurityOwnership } from './pages/SecurityOwnership'
import { Marketplace } from './pages/Marketplace'
import { Valuation } from './pages/Valuation'
import { AIAnalysis } from './pages/AIAnalysis'
import { Settings } from './pages/Settings'

export type Page = 'overview' | 'device-info' | 'battery' | 'parts-repairs' | 'physical-condition' | 'security-ownership' | 'marketplace' | 'valuation' | 'ai-analysis' | 'settings'

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('overview')

  useEffect(() => {
    console.log('[App] React app mounted')
    console.log('[App] window.electronAPI:', !!(window as any).electronAPI)
  }, [])

  const renderPage = () => {
    switch (currentPage) {
      case 'overview':
        return <Overview onNavigate={setCurrentPage} />
      case 'device-info':
        return <DeviceInfo />
      case 'battery':
        return <Battery />
      case 'parts-repairs':
        return <PartsRepairs />
      case 'physical-condition':
        return <PhysicalCondition />
      case 'security-ownership':
        return <SecurityOwnership />
      case 'marketplace':
        return <Marketplace />
      case 'valuation':
        return <Valuation />
      case 'ai-analysis':
        return <AIAnalysis />
      case 'settings':
        return <Settings />
      default:
        return <Overview onNavigate={setCurrentPage} />
    }
  }

  return (
    <ThemeProvider>
      <DemoProvider>
        <DeviceProvider>
          <AppLayout currentPage={currentPage} onNavigate={setCurrentPage}>
            {renderPage()}
          </AppLayout>
          <AgentBubble />
        </DeviceProvider>
      </DemoProvider>
    </ThemeProvider>
  )
}

export default App
