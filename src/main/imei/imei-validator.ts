import { isValid } from 'node-imei'

export interface IMEIValidationResult {
  imei: string
  isValid: boolean
  isFormatValid: boolean
  checksumValid: boolean
  tac: string | null
  manufacturer: string | null
  modelHint: string | null
  reportingBodyId: string | null
  reportingBody: string | null
}

export interface IMEIBlacklistResult {
  imei: string
  status: 'clean' | 'blacklisted' | 'unknown' | 'error'
  source: string
  checkedAt: number
  details?: string
}

// TAC (Type Allocation Code) database - first 8 digits identify manufacturer/model
// This is a subset of common TACs - a full database would be much larger
const TAC_DATABASE: Record<string, { manufacturer: string; model?: string }> = {
  // Apple iPhones
  '35332509': { manufacturer: 'Apple', model: 'iPhone 6' },
  '35391108': { manufacturer: 'Apple', model: 'iPhone 6 Plus' },
  '35397208': { manufacturer: 'Apple', model: 'iPhone 6s' },
  '35407508': { manufacturer: 'Apple', model: 'iPhone 6s Plus' },
  '35407608': { manufacturer: 'Apple', model: 'iPhone 7' },
  '35566608': { manufacturer: 'Apple', model: 'iPhone 7 Plus' },
  '35382709': { manufacturer: 'Apple', model: 'iPhone 8' },
  '35322908': { manufacturer: 'Apple', model: 'iPhone 8 Plus' },
  '35384109': { manufacturer: 'Apple', model: 'iPhone X' },
  '35325010': { manufacturer: 'Apple', model: 'iPhone XS' },
  '35388610': { manufacturer: 'Apple', model: 'iPhone XS Max' },
  '35310111': { manufacturer: 'Apple', model: 'iPhone XR' },
  '35316111': { manufacturer: 'Apple', model: 'iPhone 11' },
  '35395611': { manufacturer: 'Apple', model: 'iPhone 11 Pro' },
  '35396011': { manufacturer: 'Apple', model: 'iPhone 11 Pro Max' },
  '35320012': { manufacturer: 'Apple', model: 'iPhone 12 mini' },
  '35326012': { manufacturer: 'Apple', model: 'iPhone 12' },
  '35332012': { manufacturer: 'Apple', model: 'iPhone 12 Pro' },
  '35338012': { manufacturer: 'Apple', model: 'iPhone 12 Pro Max' },
  '35344013': { manufacturer: 'Apple', model: 'iPhone 13 mini' },
  '35350013': { manufacturer: 'Apple', model: 'iPhone 13' },
  '35356013': { manufacturer: 'Apple', model: 'iPhone 13 Pro' },
  '35362013': { manufacturer: 'Apple', model: 'iPhone 13 Pro Max' },
  '35368014': { manufacturer: 'Apple', model: 'iPhone 14' },
  '35374014': { manufacturer: 'Apple', model: 'iPhone 14 Plus' },
  '35380014': { manufacturer: 'Apple', model: 'iPhone 14 Pro' },
  '35386014': { manufacturer: 'Apple', model: 'iPhone 14 Pro Max' },
  '35392015': { manufacturer: 'Apple', model: 'iPhone 15' },
  '35398015': { manufacturer: 'Apple', model: 'iPhone 15 Plus' },
  '35404015': { manufacturer: 'Apple', model: 'iPhone 15 Pro' },
  '35410015': { manufacturer: 'Apple', model: 'iPhone 15 Pro Max' },
  
  // Samsung Galaxy
  '35291508': { manufacturer: 'Samsung', model: 'Galaxy S8' },
  '35463009': { manufacturer: 'Samsung', model: 'Galaxy S9' },
  '35472310': { manufacturer: 'Samsung', model: 'Galaxy S10' },
  '35381711': { manufacturer: 'Samsung', model: 'Galaxy S20' },
  '35429412': { manufacturer: 'Samsung', model: 'Galaxy S21' },
  '35458913': { manufacturer: 'Samsung', model: 'Galaxy S22' },
  '35477014': { manufacturer: 'Samsung', model: 'Galaxy S23' },
  '35496015': { manufacturer: 'Samsung', model: 'Galaxy S24' },
  '35894407': { manufacturer: 'Samsung', model: 'Galaxy Note 8' },
  '35238510': { manufacturer: 'Samsung', model: 'Galaxy Note 10' },
  '35291911': { manufacturer: 'Samsung', model: 'Galaxy Note 20' },
  '35456012': { manufacturer: 'Samsung', model: 'Galaxy Z Fold 3' },
  '35483713': { manufacturer: 'Samsung', model: 'Galaxy Z Fold 4' },
  '35510814': { manufacturer: 'Samsung', model: 'Galaxy Z Fold 5' },
  '35465012': { manufacturer: 'Samsung', model: 'Galaxy Z Flip 3' },
  '35492713': { manufacturer: 'Samsung', model: 'Galaxy Z Flip 4' },
  '35519814': { manufacturer: 'Samsung', model: 'Galaxy Z Flip 5' },
  
  // Google Pixel
  '35824807': { manufacturer: 'Google', model: 'Pixel 2' },
  '35847008': { manufacturer: 'Google', model: 'Pixel 3' },
  '35886009': { manufacturer: 'Google', model: 'Pixel 4' },
  '35912110': { manufacturer: 'Google', model: 'Pixel 5' },
  '35945611': { manufacturer: 'Google', model: 'Pixel 6' },
  '35968012': { manufacturer: 'Google', model: 'Pixel 7' },
  '35990413': { manufacturer: 'Google', model: 'Pixel 8' },
  
  // OnePlus
  '86806403': { manufacturer: 'OnePlus', model: 'OnePlus 7' },
  '86815804': { manufacturer: 'OnePlus', model: 'OnePlus 8' },
  '86825205': { manufacturer: 'OnePlus', model: 'OnePlus 9' },
  '86834606': { manufacturer: 'OnePlus', model: 'OnePlus 10' },
  
  // Xiaomi
  '86751802': { manufacturer: 'Xiaomi' },
  '86760403': { manufacturer: 'Xiaomi' },
  '86769004': { manufacturer: 'Xiaomi' },
}

// Reporting Body Identifiers (first 2 digits of TAC)
const REPORTING_BODIES: Record<string, string> = {
  '01': 'PTCRB (USA)',
  '10': 'DECT Forum',
  '30': 'IFAST (USA/Canada)',
  '33': 'DGPT (France)',
  '35': 'BABT (UK)',
  '44': 'BABT (UK)',
  '45': 'NTA (Denmark)',
  '49': 'BZT/CETECOM (Germany)',
  '50': 'BZT (Germany)',
  '51': 'BZT (Germany)',
  '52': 'BZT (Germany)',
  '53': 'BZT (Germany)',
  '54': 'BZT (Germany)',
  '86': 'TAF (China)',
  '91': 'MSAI (India)',
  '98': 'BABT (UK)',
  '99': 'GCF (Global)',
}

/**
 * Validate an IMEI number and extract information from it.
 */
export function validateIMEI(imei: string): IMEIValidationResult {
  // Clean the IMEI (remove spaces, dashes)
  const cleanIMEI = imei.replace(/[\s\-]/g, '')
  
  // Check format (should be 15 digits)
  const isFormatValid = /^\d{15}$/.test(cleanIMEI)
  
  // Check Luhn checksum
  let checksumValid = false
  try {
    checksumValid = isValid(cleanIMEI)
  } catch {
    checksumValid = false
  }
  
  // Extract TAC (first 8 digits)
  const tac = isFormatValid ? cleanIMEI.substring(0, 8) : null
  
  // Look up manufacturer/model from TAC
  let manufacturer: string | null = null
  let modelHint: string | null = null
  
  if (tac) {
    const tacInfo = TAC_DATABASE[tac]
    if (tacInfo) {
      manufacturer = tacInfo.manufacturer
      modelHint = tacInfo.model || null
    } else {
      // Try to identify by reporting body
      const rbId = tac.substring(0, 2)
      if (rbId === '35') {
        manufacturer = 'Apple/UK certified'
      } else if (rbId === '86') {
        manufacturer = 'Chinese manufacturer'
      } else if (rbId === '91') {
        manufacturer = 'Indian manufacturer'
      }
    }
  }
  
  // Get reporting body info
  const reportingBodyId = tac ? tac.substring(0, 2) : null
  const reportingBody = reportingBodyId ? REPORTING_BODIES[reportingBodyId] || null : null
  
  return {
    imei: cleanIMEI,
    isValid: isFormatValid && checksumValid,
    isFormatValid,
    checksumValid,
    tac,
    manufacturer,
    modelHint,
    reportingBodyId,
    reportingBody
  }
}

/**
 * Free IMEI blacklist check services (manual verification required)
 */
export const FREE_BLACKLIST_SERVICES = [
  {
    name: 'GSMA Device Check',
    url: 'https://www.gsma.com/services/device-check/',
    description: 'Official GSMA service (may require account)',
    region: 'Global'
  },
  {
    name: 'Swappa ESN Check',
    url: 'https://swappa.com/esn',
    description: 'Free check for US carriers',
    region: 'USA'
  },
  {
    name: 'CTIA Stolen Phone Checker',
    url: 'https://stolenphonechecker.org/',
    description: 'US carrier blacklist check',
    region: 'USA'
  },
  {
    name: 'Numuri.lv',
    url: 'https://www.numuri.lv/',
    description: 'Latvia IMEI database',
    region: 'Latvia'
  },
  {
    name: 'IMEI.info',
    url: 'https://www.imei.info/',
    description: 'Device info lookup (blacklist check requires payment)',
    region: 'Global'
  },
  {
    name: 'Apple Check Coverage',
    url: 'https://checkcoverage.apple.com/',
    description: 'Verify Apple device warranty and coverage',
    region: 'Global'
  }
]

/**
 * Carrier-specific IMEI check services for Latvia/Baltic region
 */
export const CARRIER_CHECK_SERVICES = [
  {
    name: 'LMT',
    url: 'https://www.lmt.lv/',
    description: 'Latvia mobile carrier',
    region: 'Latvia'
  },
  {
    name: 'Tele2 Latvia',
    url: 'https://www.tele2.lv/',
    description: 'Latvia mobile carrier',
    region: 'Latvia'
  },
  {
    name: 'Bite Latvia',
    url: 'https://www.bite.lv/',
    description: 'Latvia mobile carrier',
    region: 'Latvia'
  }
]

export interface BlacklistCheckService {
  name: string
  url: string
  description: string
  region: string
}

/**
 * Get all available blacklist check services.
 */
export function getBlacklistServices(): BlacklistCheckService[] {
  return [...FREE_BLACKLIST_SERVICES, ...CARRIER_CHECK_SERVICES]
}

/**
 * Get blacklist services filtered by region.
 */
export function getBlacklistServicesByRegion(region: string): BlacklistCheckService[] {
  const lowerRegion = region.toLowerCase()
  return getBlacklistServices().filter(
    service => service.region.toLowerCase() === 'global' || 
               service.region.toLowerCase().includes(lowerRegion)
  )
}

/**
 * Generate a URL for IMEI lookup on a specific service.
 */
export function getIMEICheckUrl(service: BlacklistCheckService, imei: string): string {
  // Some services support direct IMEI lookup URLs
  switch (service.name) {
    case 'Swappa ESN Check':
      return `https://swappa.com/esn?esn=${imei}`
    case 'IMEI.info':
      return `https://www.imei.info/check/?imei=${imei}`
    case 'Apple Check Coverage':
      return `https://checkcoverage.apple.com/`
    default:
      return service.url
  }
}
