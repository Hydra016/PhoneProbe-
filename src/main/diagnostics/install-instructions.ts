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
        'Install libimobiledevice:',
        'brew install libimobiledevice',
        '',
        'The following tools will be installed:',
        '• idevice_id - List connected iOS devices',
        '• ideviceinfo - Get device information',
        '• idevicepair - Manage device trust relationships'
      ],
      command: 'brew install libimobiledevice'
    }
  }

  if (platform === 'win32') {
    return {
      platform: 'Windows',
      steps: [
        'Install libimobiledevice for Windows:',
        '',
        '1. Download the latest release from:',
        '   https://github.com/libimobiledevice-win32/imobiledevice-net/releases',
        '',
        '2. Extract the archive and add the bin folder to your PATH',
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
        'Install libimobiledevice using your package manager:',
        '',
        'Ubuntu/Debian:',
        'sudo apt-get install libimobiledevice-utils',
        '',
        'Fedora:',
        'sudo dnf install libimobiledevice-utils',
        '',
        'Arch Linux:',
        'sudo pacman -S libimobiledevice'
      ],
      command: 'sudo apt-get install libimobiledevice-utils'
    }
  }

  return {
    platform: 'Unknown',
    steps: ['Your platform is not supported. Please use macOS for best results.']
  }
}
