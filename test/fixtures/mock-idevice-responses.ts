export const MOCK_IDEVICE_ID_OUTPUT = `
00008030-001A2D840E44802E
00008110-000A18C60221401E
`.trim()

export const MOCK_IDEVICE_ID_EMPTY = ''

export const MOCK_IDEVICEINFO_OUTPUT = `
ActivationState: Activated
BasebandVersion: 2.60.00
BluetoothAddress: 00:11:22:33:44:55
BuildVersion: 21A340
DeviceClass: iPhone
DeviceColor: 1
DeviceName: John's iPhone
HardwareModel: D47AP
InternationalMobileEquipmentIdentity: 353456789012345
InternationalMobileEquipmentIdentity2: 353456789012346
ModelNumber: MU793
PhoneNumber: +1 555-0123
ProductType: iPhone15,2
ProductVersion: 17.0
SerialNumber: DNWJC1234567
SIMStatus: kCTSIMSupportSIMStatusReady
TelephonyCapability: true
TimeZone: America/New_York
UniqueDeviceID: 00008030-001A2D840E44802E
WiFiAddress: 66:77:88:99:AA:BB
`.trim()

export const MOCK_IDEVICEINFO_BATTERY = `
BatteryCurrentCapacity: 85
BatteryIsCharging: false
ExternalPowerConnected: true
FullyCharged: false
GasGaugeCapability: true
`.trim()

export const MOCK_IDEVICEINFO_STORAGE = `
AmountDataAvailable: 128789012480
AmountDataReserved: 2147483648
CalculateDiskUsage: 7
MobileApplicationUsage: 15032385536
TotalDataAvailable: 128789012480
TotalDataCapacity: 256060514304
TotalDiskCapacity: 256060514304
TotalSystemAvailable: 982638592
TotalSystemCapacity: 7634685952
`.trim()

export const MOCK_IDEVICEINFO_PARTIAL = `
DeviceName: Partial iPhone
ProductVersion: 16.5
`.trim()

export const MOCK_IDEVICEPAIR_SUCCESS = `SUCCESS: Validated pairing with device 00008030-001A2D840E44802E`

export const MOCK_IDEVICEPAIR_FAILURE = `ERROR: Device 00008030-001A2D840E44802E is not paired with this host`

export const MOCK_IDEVICEDIAGNOSTICS_GASGAUGE = `
GasGauge:
  CycleCount: 456
  DesignCapacity: 3274
  NominalChargeCapacity: 2947
  FullChargeCapacity: 2947
  Temperature: 2850
  Voltage: 4150
  BootVoltage: 3900
  Capacity: 2500
`.trim()

export const MOCK_IDEVICEDIAGNOSTICS_GASGAUGE_EMPTY = `
GasGauge:
  Error: Not available
`.trim()
