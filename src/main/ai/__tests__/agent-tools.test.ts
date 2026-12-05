import { describe, it, expect, vi } from 'vitest'
import { createAgentToolExecutor, summarizeReportForAgent } from '../agent-tools'
import type { Device } from '../../../shared/types'

vi.mock('../../pricing/price-estimator', () => ({
  estimatePrice: vi.fn(async (input: { model: string; askingPrice?: number | null }) => ({
    model: input.model,
    storageGb: 128,
    currency: 'EUR',
    location: { city: 'Riga', country: 'Latvia', countryCode: 'LV', currency: 'EUR', latitude: null, longitude: null, source: 'ip', detectedAt: 0 },
    method: 'live',
    marketMedian: 600,
    marketRange: { low: 560, high: 650 },
    estimatedValue: 560,
    estimatedRange: { low: 520, high: 605 },
    adjustments: [{ reason: 'asking vs sale', factor: 0.93 }],
    sampleSize: 12,
    mixedStorage: false,
    comparables: [],
    sources: [{ name: 'ss.lv', url: 'https://www.ss.lv', listings: 12 }],
    manualSearchLinks: [],
    confidence: 'medium',
    notes: [],
    askingPriceAssessment: input.askingPrice
      ? { askingPrice: input.askingPrice, percentVsEstimate: 25, verdict: 'overpriced' }
      : undefined
  }))
}))

const demoDevice: Device = {
  id: 'demo-device-001',
  type: 'ios',
  name: 'Demo iPhone',
  model: 'iPhone15,2',
  marketingName: 'iPhone 14 Pro',
  connectionStatus: 'connected'
}

function makeDeps(device: Device | null, demo = true) {
  return {
    getDevice: vi.fn(async () => device),
    isDemoMode: () => demo,
    onProgress: vi.fn(),
    onInspectionComplete: vi.fn(),
    getLatestInspection: () => null
  }
}

describe('agent tool executor', () => {
  it('tells the agent when no phone is connected', async () => {
    const execute = createAgentToolExecutor(makeDeps(null))
    expect(await execute('get_connected_device', {})).toEqual({ connected: false })
    expect(await execute('run_full_inspection', {})).toHaveProperty('error')
  })

  it('asks for trust before running focused checks on an untrusted phone', async () => {
    const execute = createAgentToolExecutor(
      makeDeps({ ...demoDevice, connectionStatus: 'connected-untrusted' }, false)
    )
    const result = await execute('check_battery', {}) as { error: string }
    expect(result.error).toContain('Trust')
  })

  it('runs a full inspection, reports progress, and returns a redacted summary', async () => {
    const deps = makeDeps(demoDevice)
    const execute = createAgentToolExecutor(deps)

    const summary = await execute('run_full_inspection', {}) as ReturnType<typeof summarizeReportForAgent>

    expect(deps.onProgress).toHaveBeenCalled()
    expect(deps.onInspectionComplete).toHaveBeenCalledOnce()
    expect(summary).toHaveProperty('verdict.recommendation')
    expect(Array.isArray(summary.findings)).toBe(true)
    const diagnosticNames = (summary.diagnostics as { name: string }[]).map(d => d.name)
    expect(diagnosticNames).not.toContain('IMEI')
    expect(diagnosticNames).not.toContain('Serial Number')
    // Demo mode does not read crash logs, so the summary must not imply zero panics
    expect(summary.crashLogs).toEqual(expect.objectContaining({ available: false, notChecked: true }))
    expect(summary.crashLogs).not.toHaveProperty('kernelPanics')
  })

  it('includes a price estimate in the full inspection and judges an asking price', async () => {
    const execute = createAgentToolExecutor(makeDeps(demoDevice))

    const summary = await execute('run_full_inspection', {}) as { priceEstimate: { estimatedValue: number } }
    expect(summary.priceEstimate.estimatedValue).toBe(560)

    const price = await execute('estimate_price', { askingPrice: 700 }) as {
      model: string
      askingPriceAssessment: { verdict: string }
    }
    expect(price.model).toBe('iPhone 14 Pro')
    expect(price.askingPriceAssessment.verdict).toBe('overpriced')
  })

  it('validates set_location input', async () => {
    const execute = createAgentToolExecutor(makeDeps(demoDevice))
    expect(await execute('set_location', { countryCode: 'Latvia' })).toHaveProperty('error')
    const location = await execute('set_location', { countryCode: 'ee', city: 'Tallinn' }) as { countryCode: string; currency: string }
    expect(location).toMatchObject({ countryCode: 'EE', currency: 'EUR' })
    await execute('set_location', { countryCode: 'LV' })
  })

  it('rejects unknown tools', async () => {
    const execute = createAgentToolExecutor(makeDeps(demoDevice))
    expect(await execute('format_phone', {})).toEqual({ error: 'Unknown tool: format_phone' })
  })
})
