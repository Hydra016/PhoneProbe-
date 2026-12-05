import { describe, it, expect } from 'vitest'
import { 
  getAndroidMarketingName, 
  isSamsungDevice, 
  isKnownAndroidModel 
} from '../device-models'

describe('device-models (Android)', () => {
  describe('getAndroidMarketingName', () => {
    it('should return marketing name for Samsung Galaxy S24 Ultra', () => {
      const name = getAndroidMarketingName('Samsung', 'SM-S928B')
      expect(name).toBe('Samsung Galaxy S24 Ultra')
    })

    it('should return marketing name for Samsung Galaxy S24', () => {
      const name = getAndroidMarketingName('samsung', 'SM-S921B')
      expect(name).toBe('Samsung Galaxy S24')
    })

    it('should return marketing name for Samsung Galaxy A54', () => {
      const name = getAndroidMarketingName('Samsung', 'SM-A546B')
      expect(name).toBe('Samsung Galaxy A54')
    })

    it('should return marketing name for Google Pixel 8', () => {
      const name = getAndroidMarketingName('Google', 'Pixel 8')
      expect(name).toBe('Google Pixel 8')
    })

    it('should return marketing name for Google Pixel 8 Pro', () => {
      const name = getAndroidMarketingName('google', 'Pixel 8 Pro')
      expect(name).toBe('Google Pixel 8 Pro')
    })

    it('should return marketing name for OnePlus 12', () => {
      const name = getAndroidMarketingName('OnePlus', 'CPH2551')
      expect(name).toBe('OnePlus 12')
    })

    it('should return marketing name for Xiaomi 14', () => {
      const name = getAndroidMarketingName('Xiaomi', '2311DRK48G')
      expect(name).toBe('Xiaomi 14')
    })

    it('should use device-provided marketing name if available', () => {
      const name = getAndroidMarketingName('Samsung', 'SM-S928B', 'Galaxy S24 Ultra 5G')
      expect(name).toBe('Galaxy S24 Ultra 5G')
    })

    it('should fallback to manufacturer + model for unknown devices', () => {
      const name = getAndroidMarketingName('Huawei', 'P50-PRO')
      expect(name).toBe('Huawei P50-PRO')
    })

    it('should capitalize manufacturer name in fallback', () => {
      const name = getAndroidMarketingName('huawei', 'P50-PRO')
      expect(name).toBe('Huawei P50-PRO')
    })

    it('should handle Redmi devices via Xiaomi manufacturer', () => {
      const name = getAndroidMarketingName('Xiaomi', '23021RAAEG')
      expect(name).toBe('Redmi Note 12')
    })
  })

  describe('isSamsungDevice', () => {
    it('should return true for Samsung manufacturer', () => {
      expect(isSamsungDevice('Samsung')).toBe(true)
      expect(isSamsungDevice('samsung')).toBe(true)
      expect(isSamsungDevice('SAMSUNG')).toBe(true)
    })

    it('should return false for non-Samsung manufacturers', () => {
      expect(isSamsungDevice('Google')).toBe(false)
      expect(isSamsungDevice('OnePlus')).toBe(false)
      expect(isSamsungDevice('Xiaomi')).toBe(false)
      expect(isSamsungDevice('Apple')).toBe(false)
    })
  })

  describe('isKnownAndroidModel', () => {
    it('should return true for known Samsung models', () => {
      expect(isKnownAndroidModel('Samsung', 'SM-S928B')).toBe(true)
      expect(isKnownAndroidModel('Samsung', 'SM-A546B')).toBe(true)
    })

    it('should return false for unknown Samsung models', () => {
      expect(isKnownAndroidModel('Samsung', 'SM-XXXXX')).toBe(false)
    })

    it('should return true for known Pixel models', () => {
      expect(isKnownAndroidModel('Google', 'Pixel 8')).toBe(true)
      expect(isKnownAndroidModel('Google', 'Pixel 8 Pro')).toBe(true)
    })

    it('should return true for Pixel models starting with "Pixel"', () => {
      expect(isKnownAndroidModel('Google', 'Pixel 99')).toBe(true)
    })

    it('should return true for known OnePlus models', () => {
      expect(isKnownAndroidModel('OnePlus', 'CPH2551')).toBe(true)
    })

    it('should return true for known Xiaomi models', () => {
      expect(isKnownAndroidModel('Xiaomi', '2311DRK48G')).toBe(true)
    })

    it('should return false for unknown manufacturers', () => {
      expect(isKnownAndroidModel('Motorola', 'moto-g')).toBe(false)
    })
  })
})
