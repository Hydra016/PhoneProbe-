import type { UserLocation } from '../../shared/types'

const CACHE_TTL_MS = 60 * 60 * 1000
const REQUEST_TIMEOUT_MS = 5000

let cachedLocation: UserLocation | null = null
let manualLocation: UserLocation | null = null

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  LV: 'EUR', LT: 'EUR', EE: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR',
  FI: 'EUR', IE: 'EUR', AT: 'EUR', BE: 'EUR', PT: 'EUR', GR: 'EUR', SK: 'EUR', SI: 'EUR',
  PL: 'PLN', SE: 'SEK', NO: 'NOK', DK: 'DKK', GB: 'GBP', US: 'USD', CA: 'CAD', AU: 'AUD',
  CH: 'CHF', CZ: 'CZK', HU: 'HUF', RO: 'RON', UA: 'UAH', PK: 'PKR', IN: 'INR', AE: 'AED'
}

export function currencyForCountry(countryCode: string | null): string {
  return (countryCode && CURRENCY_BY_COUNTRY[countryCode.toUpperCase()]) || 'EUR'
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`${url} responded ${res.status}`)
  return res.json() as Promise<T>
}

interface IpApiResponse {
  status: string
  city?: string
  country?: string
  countryCode?: string
  currency?: string
  lat?: number
  lon?: number
}

interface IpWhoIsResponse {
  success: boolean
  city?: string
  country?: string
  country_code?: string
  latitude?: number
  longitude?: number
  currency?: { code?: string }
}

/**
 * Approximate (city-level) location from the public IP address. No OS permission prompt needed;
 * city precision is enough to pick local marketplaces and currency.
 */
async function detectFromIp(): Promise<UserLocation | null> {
  try {
    const data = await fetchJson<IpApiResponse>(
      'http://ip-api.com/json/?fields=status,country,countryCode,city,lat,lon,currency'
    )
    if (data.status === 'success') {
      return {
        city: data.city ?? null,
        country: data.country ?? null,
        countryCode: data.countryCode ?? null,
        currency: data.currency || currencyForCountry(data.countryCode ?? null),
        latitude: data.lat ?? null,
        longitude: data.lon ?? null,
        source: 'ip',
        detectedAt: Date.now()
      }
    }
  } catch (error) {
    console.warn('[Location] ip-api.com lookup failed:', error instanceof Error ? error.message : error)
  }

  try {
    const data = await fetchJson<IpWhoIsResponse>('https://ipwho.is/')
    if (data.success) {
      return {
        city: data.city ?? null,
        country: data.country ?? null,
        countryCode: data.country_code ?? null,
        currency: data.currency?.code || currencyForCountry(data.country_code ?? null),
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        source: 'ip',
        detectedAt: Date.now()
      }
    }
  } catch (error) {
    console.warn('[Location] ipwho.is lookup failed:', error instanceof Error ? error.message : error)
  }

  return null
}

export async function getUserLocation(forceRefresh = false): Promise<UserLocation> {
  if (manualLocation) return manualLocation
  if (!forceRefresh && cachedLocation && Date.now() - cachedLocation.detectedAt < CACHE_TTL_MS) {
    return cachedLocation
  }

  const detected = await detectFromIp()
  if (detected) {
    cachedLocation = detected
    return detected
  }

  return cachedLocation ?? {
    city: null,
    country: null,
    countryCode: null,
    currency: 'EUR',
    latitude: null,
    longitude: null,
    source: 'default',
    detectedAt: Date.now()
  }
}

/**
 * Override the detected location (e.g. the user says "I'm buying in Tallinn"). Pass null to clear.
 */
export function setManualLocation(location: { city?: string | null; country?: string | null; countryCode: string } | null): UserLocation | null {
  if (!location) {
    manualLocation = null
    return null
  }
  const countryCode = location.countryCode.toUpperCase()
  manualLocation = {
    city: location.city ?? null,
    country: location.country ?? null,
    countryCode,
    currency: currencyForCountry(countryCode),
    latitude: null,
    longitude: null,
    source: 'manual',
    detectedAt: Date.now()
  }
  return manualLocation
}
