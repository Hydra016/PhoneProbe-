import { bundledToolsDir } from './tool-paths'
import type { InstallInstructions } from '../../shared/ipc-channels'

export function getInstallInstructions(): InstallInstructions {
  const bundled = !!bundledToolsDir()
  const platform = process.platform

  if (bundled) {
    return {
      platform: platform === 'darwin' ? 'macOS' : platform === 'win32' ? 'Windows' : 'Linux',
      steps: [
        'Phone tools are already included with PhoneCheck AI.',
        '',
        'iPhone:',
        '• Unlock the phone and tap Trust / Allow when prompted',
        '• On iOS 17+, the first connection can take a moment while a local tunnel starts',
        '',
        'Android:',
        '1. Settings → About phone → tap Build number 7 times',
        '2. Settings → Developer options → enable USB debugging',
        '3. Connect USB and tap Allow on the authorization prompt',
        '',
        'No Homebrew or Android SDK install is required.'
      ]
    }
  }

  if (platform === 'darwin') {
    return {
      platform: 'macOS',
      steps: [
        'Development build: phone tools are not bundled yet.',
        '',
        'From the project folder run:',
        'npm run bundle:tools',
        '',
        'That downloads go-ios and Google adb into resources/phone-tools.',
        'Optionally keep Homebrew libimobiledevice installed for the battery fallback:',
        'brew install libimobiledevice'
      ],
      command: 'npm run bundle:tools'
    }
  }

  if (platform === 'win32') {
    return {
      platform: 'Windows',
      steps: [
        'Development build: run npm run bundle:tools to download go-ios and adb.',
        '',
        'For iPhone USB on Windows, also install Apple\'s driver (Apple Devices app or iTunes).',
        'Then restart PhoneCheck AI.'
      ],
      command: 'npm run bundle:tools'
    }
  }

  return {
    platform: 'Linux',
    steps: [
      'Development build: run npm run bundle:tools to download go-ios and adb.',
      '',
      'iPhone USB on Linux also needs usbmuxd:',
      'sudo apt-get install usbmuxd'
    ],
    command: 'npm run bundle:tools'
  }
}
