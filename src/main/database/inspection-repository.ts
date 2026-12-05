import { getDatabase } from './database'
import type { Inspection, InspectionSummary } from '../../shared/types/inspection'
import type { DiagnosticResult } from '../../shared/types/diagnostic'

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`
}

export function createInspection(
  deviceSerial: string,
  deviceModel: string,
  deviceName: string,
  isDemo: boolean = false
): string {
  const db = getDatabase()
  const id = generateId()
  const now = Date.now()

  db.prepare(`
    INSERT INTO inspections (id, device_serial, device_model, device_name, created_at, updated_at, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, deviceSerial, deviceModel, deviceName, now, now, isDemo ? 1 : 0)

  return id
}

export function addDiagnosticResult(
  inspectionId: string,
  result: DiagnosticResult
): void {
  const db = getDatabase()
  const id = generateId()

  db.prepare(`
    INSERT INTO diagnostic_results 
    (id, inspection_id, check_id, name, value, status, evidence_source, confidence, timestamp, raw_output)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    inspectionId,
    result.id,
    result.name,
    JSON.stringify(result.value),
    result.status,
    result.evidenceSource,
    result.confidence,
    result.timestamp,
    result.rawOutput || null
  )

  // Update inspection updated_at
  db.prepare(`UPDATE inspections SET updated_at = ? WHERE id = ?`)
    .run(Date.now(), inspectionId)
}

export function getInspection(id: string): Inspection | null {
  const db = getDatabase()

  const inspection = db.prepare(`
    SELECT id, device_serial, device_model, device_name, created_at, updated_at, is_demo
    FROM inspections WHERE id = ?
  `).get(id) as {
    id: string
    device_serial: string
    device_model: string
    device_name: string
    created_at: number
    updated_at: number
    is_demo: number
  } | undefined

  if (!inspection) return null

  const results = db.prepare(`
    SELECT check_id, name, value, status, evidence_source, confidence, timestamp, raw_output
    FROM diagnostic_results WHERE inspection_id = ?
  `).all(id) as Array<{
    check_id: string
    name: string
    value: string
    status: string
    evidence_source: string
    confidence: string
    timestamp: number
    raw_output: string | null
  }>

  return {
    id: inspection.id,
    deviceSerial: inspection.device_serial,
    deviceModel: inspection.device_model,
    deviceName: inspection.device_name,
    createdAt: inspection.created_at,
    updatedAt: inspection.updated_at,
    isDemo: inspection.is_demo === 1,
    results: results.map(r => ({
      id: r.check_id,
      name: r.name,
      value: JSON.parse(r.value),
      status: r.status as DiagnosticResult['status'],
      evidenceSource: r.evidence_source as DiagnosticResult['evidenceSource'],
      confidence: r.confidence as DiagnosticResult['confidence'],
      timestamp: r.timestamp,
      rawOutput: r.raw_output || undefined
    }))
  }
}

export function getRecentInspections(limit: number = 10): InspectionSummary[] {
  const db = getDatabase()

  const inspections = db.prepare(`
    SELECT 
      i.id, 
      i.device_model, 
      i.device_name, 
      i.created_at,
      SUM(CASE WHEN dr.status = 'PASS' THEN 1 ELSE 0 END) as pass_count,
      SUM(CASE WHEN dr.status = 'WARNING' THEN 1 ELSE 0 END) as warn_count,
      SUM(CASE WHEN dr.status = 'FAIL' THEN 1 ELSE 0 END) as fail_count,
      SUM(CASE WHEN dr.status IN ('UNKNOWN', 'UNSUPPORTED') THEN 1 ELSE 0 END) as unknown_count
    FROM inspections i
    LEFT JOIN diagnostic_results dr ON i.id = dr.inspection_id
    GROUP BY i.id
    ORDER BY i.created_at DESC
    LIMIT ?
  `).all(limit) as Array<{
    id: string
    device_model: string
    device_name: string
    created_at: number
    pass_count: number
    warn_count: number
    fail_count: number
    unknown_count: number
  }>

  return inspections.map(i => ({
    id: i.id,
    deviceModel: i.device_model,
    deviceName: i.device_name,
    createdAt: i.created_at,
    passCount: i.pass_count || 0,
    warnCount: i.warn_count || 0,
    failCount: i.fail_count || 0,
    unknownCount: i.unknown_count || 0
  }))
}

export function deleteInspection(id: string): void {
  const db = getDatabase()

  db.prepare(`DELETE FROM diagnostic_results WHERE inspection_id = ?`).run(id)
  db.prepare(`DELETE FROM inspections WHERE id = ?`).run(id)
}
