/**
 * Parse the output of idevice_id -l to get device UDIDs
 */
export function parseDeviceList(output: string): string[] {
  if (!output || !output.trim()) {
    return []
  }

  return output
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
}

/**
 * Check if a device list output indicates an error
 */
export function isDeviceListError(stderr: string): boolean {
  if (!stderr) return false
  
  const errorIndicators = [
    'no device found',
    'error',
    'failed',
    'could not connect'
  ]
  
  const lowerStderr = stderr.toLowerCase()
  return errorIndicators.some(indicator => lowerStderr.includes(indicator))
}
