import { useState } from 'react'
import { ThemeProvider } from './contexts/ThemeContext'
import { DeviceProvider } from './contexts/DeviceContext'
import { DemoProvider } from './contexts/DemoContext'
import { AppLayout } from './components/layout/AppLayout'
import { Overview } from './pages/Overview'
import { DeviceInfo } from './pages/DeviceInfo'
import { Settings } from './pages/Settings'

export type Page = 'overview' | 'device-info' | 'settings'

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('overview')

  const renderPage = () => {
    switch (currentPage) {
      case 'overview':
        return <Overview onNavigate={setCurrentPage} />
      case 'device-info':
        return <DeviceInfo />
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
        </DeviceProvider>
      </DemoProvider>
    </ThemeProvider>
  )
}

export default App
