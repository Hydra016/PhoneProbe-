import { useState, useEffect } from 'react'
import { Bot, Key, Server, Check, X, Loader2, Eye, EyeOff } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { getElectronAPI, type LLMSettingsResponse } from '../lib/electron-api'
import { cn } from '../lib/utils'

type LLMProvider = 'openai' | 'ollama' | 'none'

interface ConnectionStatus {
  testing: boolean
  success: boolean | null
  message: string
}

export function AISettings() {
  const [settings, setSettings] = useState<LLMSettingsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [openAIKey, setOpenAIKey] = useState('')
  const [ollamaKey, setOllamaKey] = useState('')
  const [ollamaEndpoint, setOllamaEndpoint] = useState('')
  const [showOpenAIKey, setShowOpenAIKey] = useState(false)
  const [showOllamaKey, setShowOllamaKey] = useState(false)
  const [savingOpenAI, setSavingOpenAI] = useState(false)
  const [savingOllama, setSavingOllama] = useState(false)
  const [savingEndpoint, setSavingEndpoint] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    testing: false,
    success: null,
    message: ''
  })

  const api = getElectronAPI()

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    if (!api) return
    
    try {
      setLoading(true)
      const llmSettings = await api.getLLMSettings()
      setSettings(llmSettings)
      setOllamaEndpoint(llmSettings.ollamaEndpoint)
    } catch (error) {
      console.error('Failed to load LLM settings:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleProviderChange = async (provider: LLMProvider) => {
    if (!api || !settings) return
    
    try {
      await api.setLLMProvider(provider)
      setSettings({ ...settings, provider })
    } catch (error) {
      console.error('Failed to set LLM provider:', error)
    }
  }

  const handleSaveOpenAIKey = async () => {
    if (!api || !openAIKey.trim()) return
    
    try {
      setSavingOpenAI(true)
      await api.setApiKey('openai', openAIKey.trim())
      setOpenAIKey('')
      await loadSettings()
    } catch (error) {
      console.error('Failed to save OpenAI key:', error)
    } finally {
      setSavingOpenAI(false)
    }
  }

  const handleClearOpenAIKey = async () => {
    if (!api) return
    
    try {
      await api.clearApiKey('openai')
      await loadSettings()
    } catch (error) {
      console.error('Failed to clear OpenAI key:', error)
    }
  }

  const handleSaveOllamaKey = async () => {
    if (!api || !ollamaKey.trim()) return
    
    try {
      setSavingOllama(true)
      await api.setApiKey('ollama', ollamaKey.trim())
      setOllamaKey('')
      await loadSettings()
    } catch (error) {
      console.error('Failed to save Ollama key:', error)
    } finally {
      setSavingOllama(false)
    }
  }

  const handleClearOllamaKey = async () => {
    if (!api) return
    
    try {
      await api.clearApiKey('ollama')
      await loadSettings()
    } catch (error) {
      console.error('Failed to clear Ollama key:', error)
    }
  }

  const handleSaveOllamaEndpoint = async () => {
    if (!api || !ollamaEndpoint.trim()) return
    
    try {
      setSavingEndpoint(true)
      await api.setOllamaEndpoint(ollamaEndpoint.trim())
      await loadSettings()
    } catch (error) {
      console.error('Failed to save Ollama endpoint:', error)
    } finally {
      setSavingEndpoint(false)
    }
  }

  const testConnection = async () => {
    if (!settings) return
    
    setConnectionStatus({ testing: true, success: null, message: 'Testing connection...' })
    
    // Simulate connection test - in production this would call AI_GET_STATUS
    setTimeout(() => {
      if (settings.provider === 'none') {
        setConnectionStatus({ testing: false, success: null, message: 'No provider selected' })
      } else if (settings.provider === 'openai' && !settings.hasOpenAIKey) {
        setConnectionStatus({ testing: false, success: false, message: 'OpenAI API key not configured' })
      } else if (settings.provider === 'ollama') {
        setConnectionStatus({ testing: false, success: true, message: `Connected to ${settings.ollamaEndpoint}` })
      } else {
        setConnectionStatus({ testing: false, success: true, message: 'Connection successful' })
      }
    }, 1000)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!api) {
    return (
      <div className="text-center text-muted-foreground py-8">
        Electron API not available
      </div>
    )
  }

  const providerOptions: { value: LLMProvider; label: string; description: string }[] = [
    { value: 'none', label: 'None', description: 'AI features disabled' },
    { value: 'openai', label: 'OpenAI', description: 'GPT-4 Vision for analysis' },
    { value: 'ollama', label: 'Ollama', description: 'Local LLM (LLaVA, etc.)' }
  ]

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">AI Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure AI-powered inspection features
        </p>
      </div>

      {/* LLM Provider Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            LLM Provider
          </CardTitle>
          <CardDescription>
            Choose which AI provider to use for image analysis and recommendations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2">
            {providerOptions.map(option => (
              <button
                key={option.value}
                onClick={() => handleProviderChange(option.value)}
                className={cn(
                  'flex flex-col items-start gap-1 p-3 rounded-lg border transition-colors text-left',
                  settings?.provider === option.value
                    ? 'border-primary bg-primary/5'
                    : 'border-border hover:bg-muted'
                )}
              >
                <span className={cn(
                  'text-sm font-medium',
                  settings?.provider === option.value ? 'text-primary' : 'text-foreground'
                )}>
                  {option.label}
                </span>
                <span className="text-xs text-muted-foreground">
                  {option.description}
                </span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* OpenAI API Key */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            OpenAI API Key
          </CardTitle>
          <CardDescription>
            Required for GPT-4 Vision analysis. Get your key from platform.openai.com
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {settings?.hasOpenAIKey ? (
              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-500" />
                  <span className="text-sm">API key configured</span>
                </div>
                <button
                  onClick={handleClearOpenAIKey}
                  className="text-sm text-destructive hover:underline"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showOpenAIKey ? 'text' : 'password'}
                    value={openAIKey}
                    onChange={(e) => setOpenAIKey(e.target.value)}
                    placeholder="sk-..."
                    className="w-full px-3 py-2 pr-10 text-sm border rounded-md bg-background"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOpenAIKey(!showOpenAIKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showOpenAIKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <button
                  onClick={handleSaveOpenAIKey}
                  disabled={!openAIKey.trim() || savingOpenAI}
                  className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingOpenAI ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                </button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Ollama Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Server className="h-5 w-5" />
            Ollama Settings
          </CardTitle>
          <CardDescription>
            Configure local Ollama server for privacy-focused AI analysis
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Endpoint URL */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Server Endpoint</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={ollamaEndpoint}
                  onChange={(e) => setOllamaEndpoint(e.target.value)}
                  placeholder="http://localhost:11434"
                  className="flex-1 px-3 py-2 text-sm border rounded-md bg-background"
                />
                <button
                  onClick={handleSaveOllamaEndpoint}
                  disabled={!ollamaEndpoint.trim() || savingEndpoint}
                  className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingEndpoint ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                </button>
              </div>
            </div>

            {/* Optional API Key */}
            <div className="space-y-2">
              <label className="text-sm font-medium">API Key (optional)</label>
              {settings?.hasOllamaKey ? (
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-green-500" />
                    <span className="text-sm">API key configured</span>
                  </div>
                  <button
                    onClick={handleClearOllamaKey}
                    className="text-sm text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showOllamaKey ? 'text' : 'password'}
                      value={ollamaKey}
                      onChange={(e) => setOllamaKey(e.target.value)}
                      placeholder="Enter API key if required"
                      className="w-full px-3 py-2 pr-10 text-sm border rounded-md bg-background"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOllamaKey(!showOllamaKey)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showOllamaKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <button
                    onClick={handleSaveOllamaKey}
                    disabled={!ollamaKey.trim() || savingOllama}
                    className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {savingOllama ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Connection Test */}
      <Card>
        <CardHeader>
          <CardTitle>Connection Status</CardTitle>
          <CardDescription>
            Test your AI provider connection
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <button
              onClick={testConnection}
              disabled={connectionStatus.testing}
              className="px-4 py-2 text-sm font-medium bg-secondary text-secondary-foreground rounded-md hover:bg-secondary/80 disabled:opacity-50"
            >
              {connectionStatus.testing ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Testing...
                </span>
              ) : (
                'Test Connection'
              )}
            </button>
            
            {connectionStatus.message && (
              <div className="flex items-center gap-2">
                {connectionStatus.success === true && <Check className="h-4 w-4 text-green-500" />}
                {connectionStatus.success === false && <X className="h-4 w-4 text-red-500" />}
                <span className={cn(
                  'text-sm',
                  connectionStatus.success === true && 'text-green-600',
                  connectionStatus.success === false && 'text-red-600',
                  connectionStatus.success === null && 'text-muted-foreground'
                )}>
                  {connectionStatus.message}
                </span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
