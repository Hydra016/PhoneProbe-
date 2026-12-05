import { ConnectionStatus } from '../device/ConnectionStatus'
import { DemoBanner } from '../demo/DemoBanner'
import { useDemo } from '../../contexts/DemoContext'

export function Header() {
  const { isDemo } = useDemo()

  return (
    <header className="h-12 border-b border-border flex items-center justify-between px-4 bg-card/50 backdrop-blur drag-region">
      <div className="no-drag">
        {isDemo && <DemoBanner />}
      </div>
      <div className="no-drag">
        <ConnectionStatus />
      </div>
    </header>
  )
}
