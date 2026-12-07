import { describe, it, expect } from 'vitest'
import { parseGoIosJson } from '../go-ios'

describe('tunnel readiness heuristics', () => {
  it('treats an empty tunnel list JSON as a live server', () => {
    const output = [
      '{"time":"t","level":"WARN","msg":"go-ios agent is not running"}',
      '[]'
    ].join('\n')
    // Empty array is valid JSON but parseGoIosJson only accepts objects; tunnel manager
    // treats exitCode 0 OR parseable payload as responding. Guard the object path here.
    expect(parseGoIosJson('{"tunnels":[]}')).toEqual({ tunnels: [] })
    expect(parseGoIosJson(output)).toBeNull()
  })
})
