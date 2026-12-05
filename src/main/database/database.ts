import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { readFileSync } from 'fs'

let db: Database.Database | null = null

export async function initDatabase(): Promise<void> {
  const userDataPath = app.getPath('userData')
  const dbPath = join(userDataPath, 'phonecheck.db')

  db = new Database(dbPath)

  // Enable WAL mode for better concurrency
  db.pragma('journal_mode = WAL')

  // Run schema
  const schemaPath = join(__dirname, 'schema.sql')
  try {
    const schema = readFileSync(schemaPath, 'utf-8')
    db.exec(schema)
  } catch {
    // Schema file might not exist in dev mode, create tables inline
    db.exec(`
      CREATE TABLE IF NOT EXISTS inspections (
        id TEXT PRIMARY KEY,
        device_serial TEXT,
        device_model TEXT,
        device_name TEXT,
        created_at INTEGER,
        updated_at INTEGER,
        is_demo INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS diagnostic_results (
        id TEXT PRIMARY KEY,
        inspection_id TEXT REFERENCES inspections(id),
        check_id TEXT,
        name TEXT,
        value TEXT,
        status TEXT,
        evidence_source TEXT,
        confidence TEXT,
        timestamp INTEGER,
        raw_output TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_diagnostic_results_inspection 
        ON diagnostic_results(inspection_id);
    `)
  }
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
  }
}
