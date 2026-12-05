import { useState, useEffect } from 'react'
import { DependencyStatus } from '../components/settings/DependencyStatus'
import { DemoToggle } from '../components/settings/DemoToggle'
import { ThemeToggle } from '../components/settings/ThemeToggle'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { getElectronAPI } from '../lib/electron-api'
import { Brain, Key, ExternalLink, FileJson } from 'lucide-react'
import { cn } from '../lib/utils'

export function Settings() {
  const [aiStatus, setAIStatus] = useState<{ configured: boolean; provider: string } | null>(null)
  const [showAISettings, setShowAISettings] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [isSettingKey, setIsSettingKey] = useState(false)
  const [llmProvider, setLlmProvider] = useState<'openai' | 'ollama' | 'none'>('none')

  // Fetch AI status on mount
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const api = getElectronAPI()
        if (api) {
          const status = await api.getAIStatus()
          setAIStatus(status)
          
          const settings = await api.getLLMSettings()
          setLlmProvider(settings.provider)
        }
      } catch (err) {
        console.error('[Settings] Failed to fetch AI status:', err)
      }
    }
    fetchStatus()
  }, [])

  const handleSetApiKey = async () => {
    if (!apiKey.trim()) return
    setIsSettingKey(true)
    try {
      const api = getElectronAPI()
      if (api) {
        await api.setApiKey('openai', apiKey.trim())
        await api.setLLMProvider('openai')
        setApiKey('')
        setLlmProvider('openai')
        const status = await api.getAIStatus()
        setAIStatus(status)
      }
    } catch (err) {
      console.error('[Settings] Failed to set API key:', err)
    } finally {
      setIsSettingKey(false)
    }
  }

  const handleClearApiKey = async () => {
    try {
      const api = getElectronAPI()
      if (api) {
        await api.clearApiKey('openai')
        await api.setLLMProvider('none')
        setLlmProvider('none')
        const status = await api.getAIStatus()
        setAIStatus(status)
      }
    } catch (err) {
      console.error('[Settings] Failed to clear API key:', err)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure PhoneCheck AI preferences
        </p>
      </div>

      <DependencyStatus />
      <DemoToggle />
      <ThemeToggle />

      {/* AI Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            AI Analysis Settings
          </CardTitle>
          <CardDescription>
            Configure AI provider for image analysis and inspection insights
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Status</p>
              <p className="text-sm text-muted-foreground">
                {aiStatus?.configured 
                  ? `Configured with ${aiStatus.provider === 'openai' ? 'OpenAI' : 'Ollama'}`
                  : 'Not configured'
                }
              </p>
            </div>
            <div className={cn(
              'px-3 py-1 rounded-full text-xs font-medium',
              aiStatus?.configured 
                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
            )}>
              {aiStatus?.configured ? 'Active' : 'Inactive'}
            </div>
          </div>

          <Button
            variant="outline"
            onClick={() => setShowAISettings(!showAISettings)}
            className="w-full"
          >
            <Key className="mr-2 h-4 w-4" />
            {showAISettings ? 'Hide AI Settings' : 'Configure AI Settings'}
          </Button>

          {showAISettings && (
            <div className="space-y-4 pt-4 border-t">
              <div>
                <label className="text-sm font-medium">OpenAI API Key</label>
                <p className="text-xs text-muted-foreground mb-2">
                  Required for AI image analysis and inspection insights
                </p>
                {llmProvider === 'openai' && aiStatus?.configured ? (
                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <span className="text-sm">API Key configured</span>
                    <Button variant="outline" size="sm" onClick={handleClearApiKey}>
                      Clear Key
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="sk-..."
                      className="flex-1 px-3 py-2 text-sm border rounded-md bg-background"
                    />
                    <Button 
                      onClick={handleSetApiKey} 
                      disabled={!apiKey.trim() || isSettingKey}
                    >
                      {isSettingKey ? 'Setting...' : 'Set Key'}
                    </Button>
                  </div>
                )}
              </div>

              <div className="text-xs text-muted-foreground">
                <p>Get your API key from:</p>
                <a 
                  href="https://platform.openai.com/api-keys" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  OpenAI Platform <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Report Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5" />
            Report Settings
          </CardTitle>
          <CardDescription>
            Configure inspection report options
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm font-medium mb-1">Export Format</p>
            <p className="text-sm text-muted-foreground">
              Reports are currently exported as JSON files. PDF export coming in a future update.
            </p>
          </div>
          <div className="text-xs text-muted-foreground">
            Export reports from the Overview or AI Analysis pages using the "Download Report" button.
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About</CardTitle>
          <CardDescription>
            PhoneCheck AI — Used smartphone inspection tool
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Version</dt>
              <dd className="font-medium">0.2.0</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Phase</dt>
              <dd className="font-medium">2 — AI & Analysis</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Platform Support</dt>
              <dd className="font-medium">iOS (via libimobiledevice)</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}
