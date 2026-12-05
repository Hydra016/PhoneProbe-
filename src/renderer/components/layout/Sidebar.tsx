import { Home, Smartphone, Battery, Wrench, Settings, Camera, Sparkles, Shield, ShoppingCart, DollarSign } from 'lucide-react'
import type { Page } from '../../App'
import { cn } from '../../lib/utils'

interface SidebarProps {
  currentPage: Page
  onNavigate: (page: Page) => void
}

// Navigation items organized into logical groups
const navGroups = [
  {
    label: 'Device',
    items: [
      { id: 'overview' as const, label: 'Overview', icon: Home },
      { id: 'device-info' as const, label: 'Device Info', icon: Smartphone },
      { id: 'battery' as const, label: 'Battery', icon: Battery },
      { id: 'parts-repairs' as const, label: 'Parts & Repairs', icon: Wrench }
    ]
  },
  {
    label: 'Verification',
    items: [
      { id: 'security-ownership' as const, label: 'Security & Ownership', icon: Shield },
      { id: 'physical-condition' as const, label: 'Physical Condition', icon: Camera }
    ]
  },
  {
    label: 'Analysis',
    items: [
      { id: 'marketplace' as const, label: 'Marketplace', icon: ShoppingCart },
      { id: 'valuation' as const, label: 'Valuation', icon: DollarSign },
      { id: 'ai-analysis' as const, label: 'AI Analysis', icon: Sparkles }
    ]
  }
]

const settingsItem = { id: 'settings' as const, label: 'Settings', icon: Settings }

export function Sidebar({ currentPage, onNavigate }: SidebarProps) {
  return (
    <aside className="w-56 bg-card border-r border-border flex flex-col">
      <div className="p-4 drag-region">
        <h1 className="text-lg font-semibold tracking-tight no-drag">
          PhoneCheck AI
        </h1>
        <p className="text-xs text-muted-foreground">Used phone inspector</p>
      </div>

      <nav className="flex-1 px-3 py-2 overflow-y-auto">
        {navGroups.map((group, groupIndex) => (
          <div key={group.label} className={cn(groupIndex > 0 && 'mt-4')}>
            <p className="text-xs font-medium text-muted-foreground px-3 mb-1">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map(item => {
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
          </div>
        ))}

        {/* Settings at the bottom of nav */}
        <div className="mt-4 pt-4 border-t border-border">
          <ul className="space-y-1">
            <li>
              <button
                onClick={() => onNavigate(settingsItem.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
                  currentPage === settingsItem.id
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                )}
              >
                <settingsItem.icon className="h-4 w-4" />
                {settingsItem.label}
              </button>
            </li>
          </ul>
        </div>
      </nav>

      <div className="p-4 border-t border-border">
        <p className="text-xs text-muted-foreground">v1.0.0 — Release</p>
      </div>
    </aside>
  )
}
