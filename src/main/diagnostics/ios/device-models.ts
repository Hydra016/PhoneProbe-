/**
 * Map iOS ProductType identifiers to marketing names
 */
const DEVICE_MODELS: Record<string, string> = {
  // iPhone 15 series
  'iPhone16,1': 'iPhone 15 Pro',
  'iPhone16,2': 'iPhone 15 Pro Max',
  'iPhone15,4': 'iPhone 15',
  'iPhone15,5': 'iPhone 15 Plus',

  // iPhone 14 series
  'iPhone15,2': 'iPhone 14 Pro',
  'iPhone15,3': 'iPhone 14 Pro Max',
  'iPhone14,7': 'iPhone 14',
  'iPhone14,8': 'iPhone 14 Plus',

  // iPhone 13 series
  'iPhone14,2': 'iPhone 13 Pro',
  'iPhone14,3': 'iPhone 13 Pro Max',
  'iPhone14,5': 'iPhone 13',
  'iPhone14,4': 'iPhone 13 mini',

  // iPhone 12 series
  'iPhone13,1': 'iPhone 12 mini',
  'iPhone13,2': 'iPhone 12',
  'iPhone13,3': 'iPhone 12 Pro',
  'iPhone13,4': 'iPhone 12 Pro Max',

  // iPhone 11 series
  'iPhone12,1': 'iPhone 11',
  'iPhone12,3': 'iPhone 11 Pro',
  'iPhone12,5': 'iPhone 11 Pro Max',

  // iPhone XS/XR series
  'iPhone11,2': 'iPhone XS',
  'iPhone11,4': 'iPhone XS Max',
  'iPhone11,6': 'iPhone XS Max',
  'iPhone11,8': 'iPhone XR',

  // iPhone X series
  'iPhone10,3': 'iPhone X',
  'iPhone10,6': 'iPhone X',

  // iPhone 8 series
  'iPhone10,1': 'iPhone 8',
  'iPhone10,4': 'iPhone 8',
  'iPhone10,2': 'iPhone 8 Plus',
  'iPhone10,5': 'iPhone 8 Plus',

  // iPhone SE
  'iPhone14,6': 'iPhone SE (3rd generation)',
  'iPhone12,8': 'iPhone SE (2nd generation)',
  'iPhone8,4': 'iPhone SE (1st generation)',

  // Simulated future model
  'iPhone18,1': 'iPhone 17'
}

/**
 * Get the marketing name for a device model identifier
 */
export function getMarketingName(productType: string): string {
  return DEVICE_MODELS[productType] || productType
}

/**
 * Check if a product type is a known iPhone model
 */
export function isKnownModel(productType: string): boolean {
  return productType in DEVICE_MODELS
}
