import type { InstallInstructions } from '../../shared/ipc-channels'

export function getInstallInstructions(): InstallInstructions {
  const platform = process.platform

  if (platform === 'darwin') {
    return {
      platform: 'macOS',
      steps: [
        'Install Homebrew (if not already installed):',
        '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"',
        '',
        'Install libimobiledevice (for iOS devices):',
        'brew install libimobiledevice',
        '',
        'The following iOS tools will be installed:',
        '• idevice_id - List connected iOS devices',
        '• ideviceinfo - Get device information',
        '• idevicepair - Manage device trust relationships',
        '',
        'Install Android platform tools (for Android devices):',
        'brew install android-platform-tools',
        '',
        'This installs ADB (Android Debug Bridge) for Android device support.',
        '',
        'Note: Android support requires enabling USB debugging on the device:',
        '1. Settings → About Phone → Tap "Build Number" 7 times',
        '2. Settings → Developer Options → Enable "USB Debugging"',
        '3. Connect USB and tap "Allow" on the authorization prompt'
      ],
      command: 'brew install libimobiledevice android-platform-tools'
    }
  }

  if (platform === 'win32') {
    return {
      platform: 'Windows',
      steps: [
        'For iOS devices - Install libimobiledevice for Windows:',
        '',
        '1. Download the latest release from:',
        '   https://github.com/libimobiledevice-win32/imobiledevice-net/releases',
        '',
        '2. Extract the archive and add the bin folder to your PATH',
        '',
        'For Android devices - Install Android platform tools:',
        '',
        '1. Download from: https://developer.android.com/studio/releases/platform-tools',
        '2. Extract and add to your PATH',
        '',
        '3. Restart PhoneCheck AI',
        '',
        'Note: Windows support is limited. For best results, use macOS.'
      ]
    }
  }

  if (platform === 'linux') {
    return {
      platform: 'Linux',
      steps: [
        'For iOS devices - Install libimobiledevice using your package manager:',
        '',
        'Ubuntu/Debian:',
        'sudo apt-get install libimobiledevice-utils',
        '',
        'Fedora:',
        'sudo dnf install libimobiledevice-utils',
        '',
        'Arch Linux:',
        'sudo pacman -S libimobiledevice',
        '',
        'For Android devices - Install Android platform tools:',
        '',
        'Ubuntu/Debian:',
        'sudo apt-get install adb',
        '',
        'Fedora:',
        'sudo dnf install android-tools',
        '',
        'Arch Linux:',
        'sudo pacman -S android-tools'
      ],
      command: 'sudo apt-get install libimobiledevice-utils adb'
    }
  }

  return {
    platform: 'Unknown',
    steps: ['Your platform is not supported. Please use macOS for best results.']
  }
}

