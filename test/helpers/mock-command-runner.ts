import type { CommandResult } from '../../src/main/diagnostics/ios/command-runner'

type MockResponse = {
  stdout: string
  stderr: string
  exitCode: number
}

type MockHandler = (command: string, args: string[]) => MockResponse | null

export function createMockCommandRunner(handlers: MockHandler[]) {
  return async (
    command: string,
    args: string[] = []
  ): Promise<CommandResult> => {
    for (const handler of handlers) {
      const result = handler(command, args)
      if (result !== null) {
        return result
      }
    }

    // Default: command not found
    return {
      stdout: '',
      stderr: `Command not found: ${command}`,
      exitCode: 127
    }
  }
}

export function mockIdeviceIdHandler(deviceList: string): MockHandler {
  return (command) => {
    if (command === 'idevice_id') {
      return {
        stdout: deviceList,
        stderr: '',
        exitCode: 0
      }
    }
    return null
  }
}

export function mockIdeviceInfoHandler(output: string): MockHandler {
  return (command) => {
    if (command === 'ideviceinfo') {
      return {
        stdout: output,
        stderr: '',
        exitCode: 0
      }
    }
    return null
  }
}

export function mockIdevicePairHandler(success: boolean): MockHandler {
  return (command) => {
    if (command === 'idevicepair') {
      return {
        stdout: success ? 'SUCCESS: Validated pairing' : '',
        stderr: success ? '' : 'ERROR: Device is not paired',
        exitCode: success ? 0 : 1
      }
    }
    return null
  }
}
