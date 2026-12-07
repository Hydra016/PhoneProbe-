/**
 * Keep a go-ios userspace tunnel alive for iOS 17+ devices.
 * Without it, list/info often fail silently until the user runs `ios tunnel start` by hand.
 */

import { spawn, type ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import { findGoIosPath, parseGoIosJson, runGoIos } from './go-ios'

export type TunnelPhase = 'idle' | 'starting' | 'ready' | 'unavailable' | 'error'

export interface TunnelStatus {
  phase: TunnelPhase
  message: string
  /** go-ios is not installed; tunnel not applicable */
  required: boolean
}

class TunnelManager extends EventEmitter {
  private process: ChildProcess | null = null
  private status: TunnelStatus = {
    phase: 'idle',
    message: 'Tunnel not started',
    required: false
  }
  private startPromise: Promise<TunnelStatus> | null = null

  getStatus(): TunnelStatus {
    return { ...this.status }
  }

  private setStatus(phase: TunnelPhase, message: string, required = true): void {
    this.status = { phase, message, required }
    this.emit('status', this.getStatus())
  }

  /**
   * Start the userspace tunnel if go-ios is available.
   * Safe to call multiple times; concurrent callers share one start attempt.
   */
  async ensureStarted(): Promise<TunnelStatus> {
    const iosPath = findGoIosPath()
    if (!iosPath) {
      this.setStatus('unavailable', 'go-ios is not bundled; using system tools if present', false)
      return this.getStatus()
    }

    if (this.status.phase === 'ready' && this.process && !this.process.killed) {
      return this.getStatus()
    }

    if (this.startPromise) return this.startPromise

    this.startPromise = this.start(iosPath).finally(() => {
      this.startPromise = null
    })
    return this.startPromise
  }

  private async start(iosPath: string): Promise<TunnelStatus> {
    this.setStatus('starting', 'Setting up iPhone connection (iOS 17+ tunnel)…')

    // If a tunnel server is already answering, reuse it
    if (await this.isTunnelResponding()) {
      this.setStatus('ready', 'iPhone connection ready')
      return this.getStatus()
    }

    try {
      this.process = spawn(iosPath, ['tunnel', 'start', '--userspace'], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          ENABLE_GO_IOS_AGENT: process.env.ENABLE_GO_IOS_AGENT ?? 'user'
        },
        detached: false
      })

      let sawServer = false
      const onChunk = (chunk: Buffer) => {
        const text = chunk.toString()
        if (/Tunnel server started|Using userspace networking/i.test(text)) {
          sawServer = true
        }
        if (/ERROR|failed/i.test(text) && !sawServer) {
          console.warn('[Tunnel]', text.trim())
        }
      }
      this.process.stdout?.on('data', onChunk)
      this.process.stderr?.on('data', onChunk)

      this.process.on('exit', (code, signal) => {
        console.warn('[Tunnel] process exited', { code, signal })
        this.process = null
        if (this.status.phase === 'ready' || this.status.phase === 'starting') {
          this.setStatus('error', 'iPhone tunnel stopped unexpectedly. Reconnect the cable or restart the app.')
        }
      })

      // Give the server a moment to bind, then confirm
      const ready = await this.waitUntilReady(8000)
      if (ready || sawServer) {
        this.setStatus('ready', 'iPhone connection ready')
      } else {
        // Still useful to keep the process; devices may attach later
        this.setStatus('ready', 'iPhone tunnel started (waiting for a device)')
      }
    } catch (error) {
      this.setStatus(
        'error',
        error instanceof Error ? error.message : 'Failed to start iPhone tunnel'
      )
    }

    return this.getStatus()
  }

  private async isTunnelResponding(): Promise<boolean> {
    const result = await runGoIos(['tunnel', 'ls'], 3000)
    const combined = `${result.stdout}\n${result.stderr}`
    // A live server returns JSON (often an empty list `[]`). Connection errors mean it is down.
    if (/ECONNREFUSED|failed to get tunnel|unexpected status 403/i.test(combined) && result.exitCode !== 0) {
      return false
    }
    const lastLine = result.stdout.trim().split('\n').filter(Boolean).pop() ?? ''
    if (lastLine === '[]' || lastLine.startsWith('[')) return true
    return result.exitCode === 0 || parseGoIosJson(result.stdout) !== null
  }

  private async waitUntilReady(timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      if (await this.isTunnelResponding()) return true
      await new Promise(resolve => setTimeout(resolve, 400))
    }
    return false
  }

  stop(): void {
    if (this.process && !this.process.killed) {
      this.process.kill('SIGTERM')
      this.process = null
    }
    if (this.status.required) {
      this.setStatus('idle', 'Tunnel stopped')
    }
  }
}

let manager: TunnelManager | null = null

export function getTunnelManager(): TunnelManager {
  if (!manager) manager = new TunnelManager()
  return manager
}
