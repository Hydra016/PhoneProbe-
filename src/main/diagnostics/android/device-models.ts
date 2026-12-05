/**
 * Map Android manufacturer and model combinations to marketing names.
 * Android devices don't have a single identifier like iOS, so we use
 * manufacturer + model combinations.
 */

interface AndroidModelInfo {
  marketingName: string
  series?: string
}

// Samsung Galaxy models
const SAMSUNG_MODELS: Record<string, AndroidModelInfo> = {
  // S24 series (2024)
  'SM-S921B': { marketingName: 'Samsung Galaxy S24', series: 'S24' },
  'SM-S926B': { marketingName: 'Samsung Galaxy S24+', series: 'S24' },
  'SM-S928B': { marketingName: 'Samsung Galaxy S24 Ultra', series: 'S24' },
  
  // S23 series (2023)
  'SM-S911B': { marketingName: 'Samsung Galaxy S23', series: 'S23' },
  'SM-S916B': { marketingName: 'Samsung Galaxy S23+', series: 'S23' },
  'SM-S918B': { marketingName: 'Samsung Galaxy S23 Ultra', series: 'S23' },
  
  // S22 series (2022)
  'SM-S901B': { marketingName: 'Samsung Galaxy S22', series: 'S22' },
  'SM-S906B': { marketingName: 'Samsung Galaxy S22+', series: 'S22' },
  'SM-S908B': { marketingName: 'Samsung Galaxy S22 Ultra', series: 'S22' },
  
  // S21 series (2021)
  'SM-G991B': { marketingName: 'Samsung Galaxy S21', series: 'S21' },
  'SM-G996B': { marketingName: 'Samsung Galaxy S21+', series: 'S21' },
  'SM-G998B': { marketingName: 'Samsung Galaxy S21 Ultra', series: 'S21' },
  
  // A series (mid-range)
  'SM-A556B': { marketingName: 'Samsung Galaxy A55', series: 'A' },
  'SM-A546B': { marketingName: 'Samsung Galaxy A54', series: 'A' },
  'SM-A536B': { marketingName: 'Samsung Galaxy A53', series: 'A' },
  'SM-A346B': { marketingName: 'Samsung Galaxy A34', series: 'A' },
  'SM-A256B': { marketingName: 'Samsung Galaxy A25', series: 'A' },
  
  // Z Fold series
  'SM-F956B': { marketingName: 'Samsung Galaxy Z Fold 6', series: 'Fold' },
  'SM-F946B': { marketingName: 'Samsung Galaxy Z Fold 5', series: 'Fold' },
  'SM-F936B': { marketingName: 'Samsung Galaxy Z Fold 4', series: 'Fold' },
  
  // Z Flip series
  'SM-F741B': { marketingName: 'Samsung Galaxy Z Flip 6', series: 'Flip' },
  'SM-F731B': { marketingName: 'Samsung Galaxy Z Flip 5', series: 'Flip' },
  'SM-F721B': { marketingName: 'Samsung Galaxy Z Flip 4', series: 'Flip' },
}

// Google Pixel models
const PIXEL_MODELS: Record<string, AndroidModelInfo> = {
  // Pixel 9 series (2024)
  'Pixel 9': { marketingName: 'Google Pixel 9', series: 'Pixel 9' },
  'Pixel 9 Pro': { marketingName: 'Google Pixel 9 Pro', series: 'Pixel 9' },
  'Pixel 9 Pro XL': { marketingName: 'Google Pixel 9 Pro XL', series: 'Pixel 9' },
  'Pixel 9 Pro Fold': { marketingName: 'Google Pixel 9 Pro Fold', series: 'Pixel 9' },
  
  // Pixel 8 series (2023)
  'Pixel 8': { marketingName: 'Google Pixel 8', series: 'Pixel 8' },
  'Pixel 8 Pro': { marketingName: 'Google Pixel 8 Pro', series: 'Pixel 8' },
  'Pixel 8a': { marketingName: 'Google Pixel 8a', series: 'Pixel 8' },
  
  // Pixel 7 series (2022)
  'Pixel 7': { marketingName: 'Google Pixel 7', series: 'Pixel 7' },
  'Pixel 7 Pro': { marketingName: 'Google Pixel 7 Pro', series: 'Pixel 7' },
  'Pixel 7a': { marketingName: 'Google Pixel 7a', series: 'Pixel 7' },
  
  // Pixel 6 series (2021)
  'Pixel 6': { marketingName: 'Google Pixel 6', series: 'Pixel 6' },
  'Pixel 6 Pro': { marketingName: 'Google Pixel 6 Pro', series: 'Pixel 6' },
  'Pixel 6a': { marketingName: 'Google Pixel 6a', series: 'Pixel 6' },
}

// OnePlus models
const ONEPLUS_MODELS: Record<string, AndroidModelInfo> = {
  'LE2111': { marketingName: 'OnePlus 9', series: '9' },
  'LE2115': { marketingName: 'OnePlus 9 Pro', series: '9' },
  'NE2211': { marketingName: 'OnePlus 10 Pro', series: '10' },
  'PHB110': { marketingName: 'OnePlus 11', series: '11' },
  'CPH2551': { marketingName: 'OnePlus 12', series: '12' },
}

// Xiaomi models
const XIAOMI_MODELS: Record<string, AndroidModelInfo> = {
  '2201123G': { marketingName: 'Xiaomi 12', series: '12' },
  '2203121C': { marketingName: 'Xiaomi 12 Pro', series: '12' },
  '2304FPN6DC': { marketingName: 'Xiaomi 13', series: '13' },
  '2210132C': { marketingName: 'Xiaomi 13 Pro', series: '13' },
  '2311DRK48G': { marketingName: 'Xiaomi 14', series: '14' },
  '23116PN5BC': { marketingName: 'Xiaomi 14 Pro', series: '14' },
  
  // Redmi Note series
  '23021RAAEG': { marketingName: 'Redmi Note 12', series: 'Note' },
  '23049RAD8X': { marketingName: 'Redmi Note 12 Pro', series: 'Note' },
  '23076RN4BI': { marketingName: 'Redmi Note 13', series: 'Note' },
  '23090RA98G': { marketingName: 'Redmi Note 13 Pro', series: 'Note' },
}

/**
 * Get the marketing name for an Android device.
 * @param manufacturer - The device manufacturer (ro.product.manufacturer)
 * @param model - The device model (ro.product.model)
 * @param marketName - Optional marketing name from device (ro.product.marketname)
 */
export function getAndroidMarketingName(
  manufacturer: string,
  model: string,
  marketName?: string
): string {
  const normalizedManufacturer = manufacturer.toLowerCase()
  
  // If the device reports a marketing name, use it
  if (marketName && marketName.trim()) {
    return marketName.trim()
  }
  
  // Try manufacturer-specific lookups
  if (normalizedManufacturer.includes('samsung')) {
    const info = SAMSUNG_MODELS[model]
    if (info) {
      return info.marketingName
    }
  }
  
  if (normalizedManufacturer.includes('google')) {
    const info = PIXEL_MODELS[model]
    if (info) {
      return info.marketingName
    }
    // Pixel models often use the marketing name as the model
    if (model.startsWith('Pixel')) {
      return `Google ${model}`
    }
  }
  
  if (normalizedManufacturer.includes('oneplus')) {
    const info = ONEPLUS_MODELS[model]
    if (info) {
      return info.marketingName
    }
  }
  
  if (normalizedManufacturer.includes('xiaomi') || normalizedManufacturer.includes('redmi')) {
    const info = XIAOMI_MODELS[model]
    if (info) {
      return info.marketingName
    }
  }
  
  // Fallback: Capitalize manufacturer + model
  const capitalizedManufacturer = manufacturer.charAt(0).toUpperCase() + manufacturer.slice(1).toLowerCase()
  return `${capitalizedManufacturer} ${model}`
}

/**
 * Check if a manufacturer is Samsung (for FRP/Samsung account checks).
 */
export function isSamsungDevice(manufacturer: string): boolean {
  return manufacturer.toLowerCase().includes('samsung')
}

/**
 * Check if a device is a known model.
 */
export function isKnownAndroidModel(manufacturer: string, model: string): boolean {
  const normalizedManufacturer = manufacturer.toLowerCase()
  
  if (normalizedManufacturer.includes('samsung')) {
    return model in SAMSUNG_MODELS
  }
  if (normalizedManufacturer.includes('google')) {
    return model in PIXEL_MODELS || model.startsWith('Pixel')
  }
  if (normalizedManufacturer.includes('oneplus')) {
    return model in ONEPLUS_MODELS
  }
  if (normalizedManufacturer.includes('xiaomi') || normalizedManufacturer.includes('redmi')) {
    return model in XIAOMI_MODELS
  }
  
  return false
}
