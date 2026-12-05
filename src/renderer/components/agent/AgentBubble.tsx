import { useState, useEffect, useRef } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import { MessageCircle, X, Send, Trash2, Stethoscope } from 'lucide-react'
import { Button } from '../ui/button'
import { getElectronAPI } from '../../lib/electron-api'
import { useDevice } from '../../contexts/DeviceContext'
import { cn } from '../../lib/utils'
import type { AgentChatMessage } from '../../../shared/ipc-channels'

const FULL_CHECK_PROMPT = 'Run a full inspection on this phone and tell me every issue you find.'

const markdownComponents: Components = {
  h1: ({ children }) => <h3 className="font-semibold text-sm mt-3 mb-1 first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="font-semibold text-sm mt-3 mb-1 first:mt-0">{children}</h3>,
  h3: ({ children }) => <h3 className="font-semibold text-sm mt-3 mb-1 first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="underline">{children}</a>
  ),
  code: ({ children }) => <code className="rounded bg-background/60 px-1 text-xs">{children}</code>
}

export function AgentBubble() {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<AgentChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [progressLabel, setProgressLabel] = useState<string | null>(null)
  const [locationLabel, setLocationLabel] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aiConfigured, setAiConfigured] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const { device, diagnostics } = useDevice()

  // Check AI status and load history on mount
  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return

    api.getAIStatus().then(status => {
      setAiConfigured(status.configured)
    })

    api.agentGetHistory().then(history => {
      setMessages(history)
    })
  }, [])

  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return
    return api.onAgentProgress(setProgressLabel)
  }, [])

  useEffect(() => {
    getElectronAPI()?.getLocation().then(location => {
      const label = [location.city, location.countryCode].filter(Boolean).join(', ')
      setLocationLabel(label || null)
    }).catch(() => setLocationLabel(null))
  }, [])

  // Update device context when device changes
  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return

    api.agentUpdateContext({
      device,
      diagnostics
    })
  }, [device, diagnostics])

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isOpen])

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return

    const api = getElectronAPI()
    if (!api) return

    const userMessage = text.trim()
    setIsLoading(true)
    setProgressLabel(null)
    setError(null)

    const tempUserMsg: AgentChatMessage = {
      id: `temp-user-${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: Date.now()
    }
    setMessages(prev => [...prev, tempUserMsg])

    try {
      const result = await api.agentSendMessage(userMessage)
      
      if (result.success && result.message) {
        const history = await api.agentGetHistory()
        setMessages(history)
      } else {
        setError(result.error || 'Failed to get response')
        setMessages(prev => prev.filter(m => m.id !== tempUserMsg.id))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setMessages(prev => prev.filter(m => m.id !== tempUserMsg.id))
    } finally {
      setIsLoading(false)
      setProgressLabel(null)
    }
  }

  const handleSend = () => {
    const text = inputValue
    setInputValue('')
    sendMessage(text)
  }

  const runFullCheck = () => {
    setIsOpen(true)
    sendMessage(FULL_CHECK_PROMPT)
  }

  const handleClear = async () => {
    const api = getElectronAPI()
    if (!api) return

    await api.agentClearHistory()
    setMessages([])
    setError(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    })
  }

  return (
    <>
      {/* Chat Panel */}
      <div
        className={cn(
          'fixed bottom-20 right-4 w-[440px] max-w-[calc(100vw-2rem)] bg-card border border-border rounded-lg shadow-2xl transition-all duration-200 ease-out z-50',
          isOpen 
            ? 'opacity-100 translate-y-0 pointer-events-auto' 
            : 'opacity-0 translate-y-4 pointer-events-none'
        )}
        style={{ height: '600px', maxHeight: 'calc(100vh - 120px)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50 rounded-t-lg">
          <div className="flex items-center gap-2">
            <span className="text-lg">🤖</span>
            <div>
              <h3 className="font-semibold text-sm">AI Assistant</h3>
              {(device || locationLabel) && (
                <p className="text-xs text-muted-foreground">
                  {[device && (device.marketingName || device.model), locationLabel && `📍 ${locationLabel}`]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={runFullCheck}
              disabled={isLoading || !aiConfigured}
              title="Run full check"
            >
              <Stethoscope className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={handleClear}
              disabled={messages.length === 0}
              title="Clear chat"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ height: 'calc(100% - 120px)' }}>
          {!aiConfigured ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-sm mb-2">AI is not configured.</p>
              <p className="text-xs">Set up your OpenAI API key in Settings.</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <p className="text-sm mb-2">👋 Hi! I can inspect this phone for you.</p>
              <p className="text-xs mb-4">
                {device 
                  ? `I'll check the battery, ownership locks, and crash logs of this ${device.marketingName || 'phone'} and tell you what's wrong.`
                  : 'Connect the phone with a USB cable and unlock it to get started.'}
              </p>
              <Button onClick={runFullCheck} disabled={isLoading} className="mb-4">
                <Stethoscope className="h-4 w-4 mr-2" />
                Run full check
              </Button>
              <div className="text-xs space-y-1 text-left bg-muted/50 rounded-lg p-3">
                <p className="font-medium mb-1">Or ask:</p>
                <p className="text-muted-foreground">"How healthy is the battery?"</p>
                <p className="text-muted-foreground">"Has it had any hardware crashes?"</p>
                <p className="text-muted-foreground">"Is it safe to buy, is it locked?"</p>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex',
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[85%] rounded-lg px-3 py-2 text-sm',
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted'
                  )}
                >
                  {msg.role === 'assistant' ? (
                    <div className="break-words">
                      <ReactMarkdown components={markdownComponents}>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                  )}
                  <div 
                    className={cn(
                      'text-[10px] mt-1',
                      msg.role === 'user' 
                        ? 'text-primary-foreground/70' 
                        : 'text-muted-foreground'
                    )}
                  >
                    {formatTime(msg.timestamp)}
                  </div>
                </div>
              </div>
            ))
          )}
          
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-lg px-3 py-2">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <span className="animate-bounce">●</span>
                  <span className="animate-bounce" style={{ animationDelay: '0.1s' }}>●</span>
                  <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>●</span>
                  {progressLabel && <span className="ml-2 text-xs">{progressLabel}</span>}
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Error */}
        {error && (
          <div className="px-4 pb-2">
            <div className="text-xs text-destructive bg-destructive/10 rounded px-2 py-1">
              {error}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="p-3 border-t border-border">
          <div className="flex gap-2">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={aiConfigured ? "Ask something..." : "AI not configured"}
              className="flex-1 min-h-[40px] max-h-[80px] resize-none rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
              disabled={isLoading || !aiConfigured}
              rows={1}
            />
            <Button 
              onClick={handleSend} 
              disabled={!inputValue.trim() || isLoading || !aiConfigured}
              size="icon"
              className="h-10 w-10 shrink-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Floating Bubble Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'fixed bottom-4 right-4 w-14 h-14 rounded-full shadow-lg transition-all duration-200 flex items-center justify-center z-50',
          'bg-primary text-primary-foreground hover:scale-105 active:scale-95',
          isOpen && 'rotate-0'
        )}
        title="AI Assistant"
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <MessageCircle className="h-6 w-6" />
        )}
      </button>
    </>
  )
}
