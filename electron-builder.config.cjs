/**
 * electron-builder configuration
 * See: https://www.electron.build/configuration/configuration
 */

module.exports = {
  appId: 'com.phonecheck.ai',
  productName: 'PhoneCheck AI',
  copyright: 'Copyright © 2024 PhoneCheck AI',
  
  directories: {
    output: 'dist',
    buildResources: 'build'
  },
  
  files: [
    'out/**/*',
    'node_modules/**/*',
    '!node_modules/**/*.{md,markdown,txt}',
    '!node_modules/**/test/**',
    '!node_modules/**/*.map'
  ],
  
  extraResources: [
    {
      from: '.env',
      to: '.env',
      filter: ['**/*']
    },
    // Phone tools for the current host (run `npm run bundle:tools` before packaging)
    {
      from: `resources/phone-tools/${process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux'}-${process.arch}`,
      to: 'phone-tools',
      filter: ['**/*']
    }
  ],
  
  // macOS configuration
  mac: {
    target: [
      {
        target: 'dmg',
        arch: ['x64', 'arm64']
      }
    ],
    category: 'public.app-category.utilities',
    icon: 'build/icon.icns',
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
    // Code signing - requires Apple Developer certificate
    // Set CSC_LINK and CSC_KEY_PASSWORD environment variables for signing
    // identity: null // Set to null for unsigned builds during development
  },
  
  dmg: {
    contents: [
      {
        x: 130,
        y: 220
      },
      {
        x: 410,
        y: 220,
        type: 'link',
        path: '/Applications'
      }
    ],
    window: {
      width: 540,
      height: 380
    }
  },
  
  // Windows configuration
  win: {
    target: [
      {
        target: 'nsis',
        arch: ['x64']
      }
    ],
    icon: 'build/icon.ico',
    // Code signing for Windows requires EV certificate
    // Set CSC_LINK and CSC_KEY_PASSWORD environment variables for signing
  },
  
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: 'PhoneCheck AI'
  },
  
  // Linux configuration
  linux: {
    target: [
      {
        target: 'AppImage',
        arch: ['x64']
      },
      {
        target: 'deb',
        arch: ['x64']
      }
    ],
    category: 'Utility',
    icon: 'build/icons'
  },
  
  // Auto-update configuration (GitHub releases)
  publish: {
    provider: 'github',
    owner: 'phonecheck-ai',
    repo: 'phonecheck-ai',
    releaseType: 'release'
  },
  
  // Rebuild native modules for Electron
  npmRebuild: true,
  
  // asar configuration
  asar: true,
  asarUnpack: [
    '**/node_modules/better-sqlite3/**/*',
    '**/*.node'
  ]
}
