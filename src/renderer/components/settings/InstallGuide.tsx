import { useEffect, useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { getElectronAPI, type InstallInstructions } from '../../lib/electron-api'
import { Button } from '../ui/button'

export function InstallGuide() {
  const [instructions, setInstructions] = useState<InstallInstructions | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const api = getElectronAPI()
    if (api) {
      api.getInstallInstructions().then(setInstructions)
    }
  }, [])

  const handleCopy = () => {
    if (instructions?.command) {
      navigator.clipboard.writeText(instructions.command)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (!instructions) {
    return null
  }

  return (
    <div className="pt-4 border-t border-border">
      <h4 className="text-sm font-medium mb-2">
        Installation for {instructions.platform}
      </h4>
      <div className="bg-muted/50 rounded-md p-3 text-xs font-mono space-y-1">
        {instructions.steps.map((step, index) => (
          <p key={index} className={step === '' ? 'h-2' : ''}>
            {step}
          </p>
        ))}
      </div>
      
      {instructions.command && (
        <div className="mt-3 flex items-center gap-2">
          <code className="flex-1 px-3 py-2 bg-muted rounded-md text-sm font-mono truncate">
            {instructions.command}
          </code>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="shrink-0"
          >
            {copied ? (
              <Check className="h-4 w-4 text-green-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </Button>
        </div>
      )}
    </div>
  )
}
