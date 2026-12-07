import type { MarketListing } from '../../../shared/types'

export interface MarketplaceSource {
  id: string
  name: string
  /** ISO country codes this marketplace covers */
  countries: string[]
  /** Whether this source lists the given model at all (e.g. a category that only has iPhones) */
  supportsModel?(model: string): boolean
  searchUrl(model: string): string
  fetchListings(model: string): Promise<MarketListing[]>
  /** Caveat about how this source categorizes the model, if any */
  modelNote?(model: string): string | null
}
