import { describe, it, expect } from 'vitest'
import { parseAdbDevices } from '../android-device-monitor'

describe('android-device-monitor', () => {
  describe('parseAdbDevices', () => {
    it('should parse single authorized device', () => {
      const output = `List of devices attached
R58M23XXXXX          device usb:1-7 product:a52sxq model:SM_A528B device:a52sxq transport_id:1`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(1)
      expect(devices[0]).toEqual({
        id: 'R58M23XXXXX',
        state: 'device',
        product: 'a52sxq',
        model: 'SM A528B', // underscores converted to spaces
        device: 'a52sxq',
        transportId: '1'
      })
    })

    it('should parse unauthorized device', () => {
      const output = `List of devices attached
ABC123DEF456         unauthorized usb:1-5 transport_id:2`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(1)
      expect(devices[0]).toEqual({
        id: 'ABC123DEF456',
        state: 'unauthorized',
        transportId: '2'
      })
    })

    it('should parse offline device', () => {
      const output = `List of devices attached
XYZ789               offline transport_id:3`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(1)
      expect(devices[0].state).toBe('offline')
    })

    it('should parse multiple devices', () => {
      const output = `List of devices attached
R58M23XXXXX          device usb:1-7 product:a52sxq model:SM_A528B device:a52sxq transport_id:1
EMULATOR30X15X2X0    device product:sdk_gphone64_x86_64 model:sdk_gphone64_x86_64 device:emu64xa transport_id:3
ABC123DEF456         unauthorized usb:1-5 transport_id:2`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(3)
      expect(devices[0].state).toBe('device')
      expect(devices[1].state).toBe('device')
      expect(devices[2].state).toBe('unauthorized')
    })

    it('should handle empty device list', () => {
      const output = `List of devices attached

`
      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(0)
    })

    it('should handle emulator devices', () => {
      const output = `List of devices attached
emulator-5554        device product:sdk_gphone64_x86_64 model:sdk_gphone64_x86_64 device:emu64xa transport_id:1`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(1)
      expect(devices[0].id).toBe('emulator-5554')
      expect(devices[0].state).toBe('device')
    })

    it('should handle device without properties', () => {
      const output = `List of devices attached
ABC123               device`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(1)
      expect(devices[0]).toEqual({
        id: 'ABC123',
        state: 'device'
      })
    })

    it('should handle no permissions state', () => {
      const output = `List of devices attached
ABC123               no permissions usb:1-7`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(1)
      expect(devices[0].state).toBe('no permissions')
    })

    it('should parse Pixel device correctly', () => {
      const output = `List of devices attached
98261FFAZ004XW       device usb:1-1 product:oriole model:Pixel_6 device:oriole transport_id:1`

      const devices = parseAdbDevices(output)

      expect(devices).toHaveLength(1)
      expect(devices[0].model).toBe('Pixel 6') // underscores converted
      expect(devices[0].product).toBe('oriole')
    })
  })
})
