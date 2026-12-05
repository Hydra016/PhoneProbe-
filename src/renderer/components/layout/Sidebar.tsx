import { Home, Smartphone, Battery, Wrench, Settings, Camera, Brain, Shield, ShoppingCart } from 'lucide-react'
import type { Page } from '../../App'
import { cn } from '../../lib/utils'

interface SidebarProps {
  currentPage: Page
  onNavigate: (page: Page) => void
}

const navItems = [
  { id: 'overview' as const, label: 'Overview', icon: Home },
  { id: 'device-info' as const, label: 'Device Info', icon: Smartphone },
  { id: 'battery' as const, label: 'Battery', icon: Battery },
  { id: 'parts-repairs' as const, label: 'Parts & Repairs', icon: Wrench },
  { id: 'physical-condition' as const, label: 'Physical', icon: Camera },
  { id: 'security-ownership' as const, label: 'Security', icon: Shield },
  { id: 'marketplace' as const, label: 'Marketplace', icon: ShoppingCart },
  { id: 'ai-analysis' as const, label: 'AI Analysis', icon: Brain },
  { id: 'settings' as const, label: 'Settings', icon: Settings }
]

export function Sidebar({ currentPage, onNavigate }: SidebarProps) {
  return (
    <aside className="w-56 bg-card border-r border-border flex flex-col">
      <div className="p-4 drag-region">
        <h1 className="text-lg font-semibold tracking-tight no-drag">
          PhoneCheck AI
        </h1>
        <p className="text-xs text-muted-foreground">Used phone inspector</p>
      </div>

      <nav className="flex-1 px-3 py-2">
        <ul className="space-y-1">
          {navItems.map(item => {
            const Icon = item.icon
            const isActive = currentPage === item.id

            return (
              <li key={item.id}>
                <button
                  onClick={() => onNavigate(item.id)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-border">
        <p className="text-xs text-muted-foreground">v0.2.0 — Phase 2</p>
      </div>
    </aside>
  )
}
