import type { MarketListing } from '../../../shared/types'

export interface MarketplaceSource {
  id: string
  name: string
  /** ISO country codes this marketplace covers */
  countries: string[]
  searchUrl(model: string): string
  fetchListings(model: string): Promise<MarketListing[]>
  /** Caveat about how this source categorizes the model, if any */
  modelNote?(model: string): string | null
}
