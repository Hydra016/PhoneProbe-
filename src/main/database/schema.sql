-- PhoneCheck AI Database Schema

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

CREATE INDEX IF NOT EXISTS idx_inspections_device_serial
  ON inspections(device_serial);

CREATE INDEX IF NOT EXISTS idx_inspections_created_at
  ON inspections(created_at);
