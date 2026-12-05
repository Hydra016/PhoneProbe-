import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import {
  analyzeCrashLogDirectory,
  classifyPanic,
  crashLogAnalysisToResults,
  dominantPanicComponent
} from '../crash-log-analysis'

const header = (bugType: string, timestamp: string) =>
  JSON.stringify({ bug_type: bugType, timestamp, os_version: 'iPhone OS 18.7.8 (22H352)' })

const panicLog = (timestamp: string, panicString: string) =>
  `${header('210', timestamp)}\n${JSON.stringify({ product: 'iPhone13,2', panicString })}`

describe('classifyPanic', () => {
  it('maps missing microphone sensor to the charging port flex', () => {
    expect(classifyPanic('userspace watchdog timeout: no successful checkins from thermalmonitord\nmissing sensor(s): mic1'))
      .toBe('Charging port flex / microphone (sensor not detected)')
  })

  it('maps missing battery temperature sensor to the battery', () => {
    expect(classifyPanic('missing sensor(s): TG0B')).toContain('Battery')
  })

  it('maps NAND errors to storage', () => {
    expect(classifyPanic('panic(cpu 1): AppleANS2Controller: command timeout')).toBe('Storage (NAND flash)')
  })

  it('falls back to Unidentified', () => {
    expect(classifyPanic('something unusual')).toBe('Unidentified')
  })
})

describe('analyzeCrashLogDirectory', () => {
  let dir: string

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'crashlog-test-'))
  })

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('counts panics, resets, low battery shutdowns, jetsam, and app crashes', async () => {
    await fs.writeFile(path.join(dir, 'panic-full-2026-09-01-101010.ips'),
      panicLog('2026-09-01 10:10:10.00 +0300', 'watchdog timeout\nmissing sensor(s): mic1'))
    await fs.writeFile(path.join(dir, 'panic-full-2026-09-05-101010.ips'),
      panicLog('2026-09-05 10:10:10.00 +0300', 'missing sensor(s): mic1'))
    await fs.writeFile(path.join(dir, 'SystemMemoryReset-2026-09-01-021737.ips'), `${header('301', '2026-09-01 02:17:37.00 +0300')}\n{}`)
    await fs.writeFile(path.join(dir, 'LowBatteryLog-2026-06-20-231038.ips'), `${header('120', '2026-06-20 23:10:38.00 +0300')}\nIncident Identifier: X`)
    await fs.writeFile(path.join(dir, 'JetsamEvent-2026-06-14-154050.ips'), `${header('298', '2026-06-14 15:40:50.00 +0300')}\n{}`)
    await fs.writeFile(path.join(dir, 'WhatsApp-2026-06-16-153203.ips'), `${header('309', '2026-06-16 15:32:03.00 +0300')}\n{}`)
    await fs.mkdir(path.join(dir, 'Baseband'))
    await fs.writeFile(path.join(dir, 'Baseband', 'log-bb-2026-07-10-stats.plist'), '<plist/>')

    const analysis = await analyzeCrashLogDirectory(dir)

    expect(analysis.totalLogs).toBe(6)
    expect(analysis.kernelPanics).toHaveLength(2)
    expect(analysis.kernelPanics[0].timestamp).toBe('2026-09-05 10:10:10.00 +0300')
    expect(analysis.kernelPanics[0].suspectedComponent).toContain('Charging port')
    expect(analysis.unexpectedResets).toBe(1)
    expect(analysis.lowBatteryShutdowns).toBe(1)
    expect(analysis.jetsamEvents).toBe(1)
    expect(analysis.appCrashes).toBe(1)
    expect(analysis.oldestLog).toBe('2026-06-14 15:40:50.00 +0300')

    const panics = crashLogAnalysisToResults(analysis, 0).find(r => r.id === 'kernel-panics')
    // Two panics with the same identified cause = recurring hardware fault
    expect(panics?.status).toBe('FAIL')
    expect(dominantPanicComponent(analysis.kernelPanics)?.count).toBe(2)
  })

  it('reports a clean phone as passing', async () => {
    await fs.writeFile(path.join(dir, 'WhatsApp-2026-06-16-153203.ips'), `${header('309', '2026-06-16 15:32:03.00 +0300')}\n{}`)

    const analysis = await analyzeCrashLogDirectory(dir)
    const results = crashLogAnalysisToResults(analysis, 0)

    expect(analysis.kernelPanics).toHaveLength(0)
    expect(results.find(r => r.id === 'kernel-panics')?.status).toBe('PASS')
  })
})
