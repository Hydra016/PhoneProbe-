import type { DiagnosticProvider } from './diagnostic-provider'
import type { Device } from '../../shared/types'

class DiagnosticRegistry {
  private providers: Map<string, DiagnosticProvider> = new Map()

  register(provider: DiagnosticProvider): void {
    this.providers.set(provider.name, provider)
  }

  unregister(name: string): void {
    this.providers.delete(name)
  }

  getProvider(name: string): DiagnosticProvider | undefined {
    return this.providers.get(name)
  }

  getProviderForDevice(device: Device): DiagnosticProvider | undefined {
    for (const provider of this.providers.values()) {
      if (provider.supports(device)) {
        return provider
      }
    }
    return undefined
  }

  getAllProviders(): DiagnosticProvider[] {
    return Array.from(this.providers.values())
  }
}

// Singleton instance
let registry: DiagnosticRegistry | null = null

export function getDiagnosticRegistry(): DiagnosticRegistry {
  if (!registry) {
    registry = new DiagnosticRegistry()
  }
  return registry
}
