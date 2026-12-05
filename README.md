# PhoneCheck AI

An AI-powered desktop application for inspecting used smartphones before purchase. PhoneCheck AI connects to devices via USB to automatically collect diagnostic information, identify potential defects, and detect purchase risks.

## Phase 1 — Foundation

This is Phase 1 of the PhoneCheck AI project, establishing the core architecture and delivering a working end-to-end iPhone inspection flow with demo mode.

### Features

- **iOS Device Detection** — Automatically detect connected iPhones using libimobiledevice
- **Device Trust Flow** — Guide users through "Trust This Computer" authorization
- **Basic Diagnostics** — Retrieve device model, serial number, IMEI, iOS version, storage, and battery level
- **Demo Mode** — Test the app with simulated iPhone 17 data
- **Dark/Light Themes** — Apple-inspired premium UI with theme support
- **Secure Architecture** — Context-isolated Electron with read-only diagnostics

### Screenshots

The app includes:
- Overview dashboard with device summary
- Device Information panel with detailed diagnostics
- Settings panel with dependency status and demo mode toggle

## Prerequisites

- **Node.js** 18 or later
- **macOS** (primary platform for libimobiledevice support)
- **libimobiledevice** (for iOS device communication)

## Installation

### 1. Clone and install dependencies

```bash
git clone https://github.com/your-repo/phonecheck-ai.git
cd phonecheck-ai
npm install
```

### 2. Install libimobiledevice (macOS)

PhoneCheck AI uses libimobiledevice to communicate with iOS devices. Install it via Homebrew:

```bash
# Install Homebrew if not already installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install libimobiledevice
brew install libimobiledevice
```

This installs the following tools:
- `idevice_id` — List connected iOS devices
- `ideviceinfo` — Get device information
- `idevicepair` — Manage device trust relationships

### 3. Run the app

```bash
npm run dev
```

## Usage

### Demo Mode

To try PhoneCheck AI without a physical device:

1. Open Settings (gear icon in sidebar)
2. Enable "Demo Mode"
3. The app will display a simulated iPhone 17 with example diagnostics

Demo mode data is clearly labeled as "Demo Simulated" and never presents simulated information as real.

### Inspecting a Real Device

1. Connect an iPhone via USB
2. If prompted on the iPhone, tap "Trust" and enter your passcode
3. PhoneCheck AI will automatically detect the device and retrieve diagnostics

## Development

### Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development mode |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run test` | Run tests |

### Project Structure

```
src/
├── main/           # Electron main process
│   ├── diagnostics/    # Diagnostic providers and tools
│   ├── database/       # SQLite database
│   └── ipc-handlers.ts # IPC handler registration
├── preload/        # Preload script (IPC bridge)
├── renderer/       # React frontend
│   ├── components/     # UI components
│   ├── contexts/       # React contexts
│   ├── hooks/          # Custom hooks
│   ├── pages/          # Page components
│   └── lib/            # Utilities
└── shared/         # Shared types and constants
```

### Technology Stack

- **Electron** — Cross-platform desktop app
- **React + TypeScript** — Frontend
- **Tailwind CSS + shadcn/ui** — Styling
- **libimobiledevice** — iOS device communication
- **SQLite (better-sqlite3)** — Local inspection history
- **Vitest** — Testing

## Security

PhoneCheck AI is designed with security in mind:

- **Context Isolation** — Renderer process cannot access Node.js directly
- **Allowlisted IPC** — Only specific functions are exposed to the frontend
- **Read-Only Diagnostics** — The app only reads device information; it never modifies the device
- **No Shell Injection** — Commands are executed via `execFile` with explicit arguments
- **No Personal Data** — The app does not access photos, messages, or other personal data

## Known Limitations

### Phase 1

- **iOS only** — Android support planned for future phases
- **macOS primary** — Windows/Linux support is limited
- **Basic diagnostics** — Advanced battery health, repair history, and security checks coming in future phases
- **No AI analysis** — AI-powered insights planned for Phase 2

### libimobiledevice

- Some iOS versions may have limited diagnostic access
- Battery health percentage is not always available via USB
- Certain information requires the device to be unlocked

## Roadmap

- **Phase 2** — AI-powered analysis, advanced battery diagnostics, photo-based inspection
- **Phase 3** — Android support via ADB
- **Phase 4** — Security and ownership verification

## License

MIT
