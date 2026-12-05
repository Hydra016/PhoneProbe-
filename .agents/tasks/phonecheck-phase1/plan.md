# PhoneCheck AI Phase 1 — Implementation Plan

This plan builds the foundational Electron desktop app with iPhone inspection capabilities and demo mode.

## Project Overview

**Stack:** Electron + React + TypeScript + Tailwind CSS + shadcn/ui + SQLite + libimobiledevice  
**Platform:** macOS first (libimobiledevice via Homebrew)  
**Architecture:** Main process (Node.js diagnostics) ↔ IPC bridge ↔ Renderer process (React UI)

---

## Implementation Steps

- [ ] 1. **Initialize Electron + React + TypeScript project structure**
      
      Create the project scaffold using electron-vite (modern Electron build tooling with Vite for React).
      
      Files to create:
      - `package.json` — project manifest with Electron, React, TypeScript, Vite dependencies
      - `electron.vite.config.ts` — build configuration for main/preload/renderer
      - `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json` — TypeScript configs
      - `src/main/index.ts` — Electron main process entry
      - `src/preload/index.ts` — context-isolated preload script with IPC bridge
      - `src/renderer/index.html` — renderer HTML entry
      - `src/renderer/main.tsx` — React entry point
      - `src/renderer/App.tsx` — root React component
      - `.gitignore` — standard Electron/Node ignores
      
      Verify: `npm install && npm run dev` launches an Electron window with React content.

- [ ] 2. **Configure Tailwind CSS and shadcn/ui**
      
      Set up Tailwind with the shadcn/ui component system for the premium Apple-inspired UI.
      
      Files to create/modify:
      - `tailwind.config.js` — Tailwind configuration with shadcn preset
      - `postcss.config.js` — PostCSS with Tailwind
      - `src/renderer/index.css` — Tailwind directives and CSS variables for theming
      - `src/renderer/lib/utils.ts` — shadcn utility (cn function)
      - `components.json` — shadcn/ui configuration
      - `src/renderer/components/ui/button.tsx` — first shadcn component (verify setup works)
      
      Verify: App renders with Tailwind styling; Button component works.

- [ ] 3. **Implement secure IPC bridge with context isolation**
      
      Create the typed, allowlisted IPC bridge between main and renderer. All diagnostic calls go through this bridge.
      
      Files to create/modify:
      - `src/shared/ipc-channels.ts` — typed channel definitions and payload types
      - `src/preload/index.ts` — expose only allowlisted functions via contextBridge
      - `src/main/ipc-handlers.ts` — register IPC handlers in main process
      - `src/main/index.ts` — enable context isolation, disable nodeIntegration
      - `src/renderer/lib/electron-api.ts` — typed wrapper for renderer-side API calls
      
      IPC channels to define:
      - `diagnostics:check-dependencies` — check if libimobiledevice tools exist
      - `diagnostics:get-install-instructions` — return installation steps
      - `diagnostics:list-devices` — list connected iOS devices
      - `diagnostics:get-device-info` — get full device diagnostics
      - `settings:get` / `settings:set` — settings persistence
      - `app:get-platform` — return OS info
      
      Verify: Calling IPC from renderer reaches main process; direct Node access blocked from renderer.

- [ ] 4. **Create diagnostic provider architecture**
      
      Build the modular diagnostic system with evidence tracking. Each diagnostic result includes provenance.
      
      Files to create:
      - `src/shared/types/diagnostic.ts` — DiagnosticResult, DiagnosticStatus, EvidenceSource types
      - `src/shared/types/device.ts` — Device, DeviceType, ConnectionStatus types
      - `src/main/diagnostics/diagnostic-provider.ts` — abstract DiagnosticProvider interface
      - `src/main/diagnostics/diagnostic-registry.ts` — registry to manage providers
      - `src/main/diagnostics/index.ts` — exports
      
      DiagnosticResult shape:
      ```typescript
      interface DiagnosticResult {
        id: string;
        name: string;
        value: string | number | boolean | null;
        status: 'PASS' | 'FAIL' | 'WARNING' | 'UNKNOWN' | 'UNSUPPORTED' | 'MANUAL_CHECK_REQUIRED';
        evidenceSource: 'USB_DIAGNOSTIC' | 'SYSTEM_QUERY' | 'USER_INPUT' | 'DEMO_SIMULATED';
        timestamp: number;
        confidence: 'HIGH' | 'MEDIUM' | 'LOW';
        rawOutput?: string;
      }
      ```
      
      Verify: Types compile; provider interface is importable from main process.

- [ ] 5. **Implement libimobiledevice dependency detection**
      
      Detect Homebrew and libimobiledevice tools availability.
      
      Files to create:
      - `src/main/diagnostics/dependency-checker.ts` — check for idevice_id, ideviceinfo, idevicepair
      - `src/main/diagnostics/install-instructions.ts` — platform-specific install guidance
      
      Detection logic:
      - Check if `idevice_id`, `ideviceinfo`, `idevicepair` are in PATH using `which`
      - Check if Homebrew is installed (`which brew`)
      - Return structured status: { tool: string, installed: boolean, path?: string }
      
      Install instructions for macOS:
      1. Install Homebrew if missing
      2. `brew install libimobiledevice`
      
      Verify: Running check on a system without libimobiledevice returns correct "not installed" status.

- [ ] 6. **Implement iOS device detection and USB monitoring**
      
      Use libimobiledevice to detect connected iPhones and monitor connections.
      
      Files to create:
      - `src/main/diagnostics/ios/ios-device-monitor.ts` — poll for device connections using `idevice_id -l`
      - `src/main/diagnostics/ios/ios-device-detector.ts` — parse device connection output
      - `src/main/diagnostics/ios/command-runner.ts` — secure command execution (no shell injection)
      
      Functionality:
      - Poll `idevice_id -l` every 2 seconds for device list
      - Emit events: `device-connected`, `device-disconnected`
      - Detect authorization status via `idevicepair validate`
      - Return connection status: 'connected' | 'connected-untrusted' | 'disconnected'
      
      Security: Use `execFile` (not `exec`) with explicit arguments array to prevent injection.
      
      Verify: Connecting an iPhone triggers the device-connected event (or simulated in test).

- [ ] 7. **Implement iOS diagnostic provider using libimobiledevice**
      
      Retrieve actual device information via ideviceinfo.
      
      Files to create:
      - `src/main/diagnostics/ios/ios-diagnostic-provider.ts` — implements DiagnosticProvider
      - `src/main/diagnostics/ios/ideviceinfo-parser.ts` — parse ideviceinfo plist output
      - `src/main/diagnostics/ios/device-models.ts` — map hardware identifiers to marketing names
      
      Diagnostics to retrieve (all read-only):
      - `ideviceinfo` → DeviceName, ProductType, ProductVersion, SerialNumber, UniqueDeviceID
      - `ideviceinfo -q com.apple.disk_usage` → storage info
      - `ideviceinfo -q com.apple.mobile.battery` → battery level (may require trust)
      - `ideviceinfo -q com.apple.mobile.lockdown` → activation status
      
      Map ProductType (e.g., "iPhone16,1") to marketing name (e.g., "iPhone 15 Pro").
      
      If a command fails or returns no data, mark that diagnostic as UNKNOWN or UNSUPPORTED — never fabricate.
      
      Verify: Unit tests for parser correctly extract fields from sample ideviceinfo output.

- [ ] 8. **Implement SQLite inspection history**
      
      Store inspection results locally for history and comparison.
      
      Files to create:
      - `src/main/database/database.ts` — SQLite connection using better-sqlite3
      - `src/main/database/schema.sql` — tables for inspections, diagnostic_results
      - `src/main/database/inspection-repository.ts` — CRUD operations
      - `src/shared/types/inspection.ts` — Inspection type definitions
      
      Schema:
      ```sql
      CREATE TABLE inspections (
        id TEXT PRIMARY KEY,
        device_serial TEXT,
        device_model TEXT,
        device_name TEXT,
        created_at INTEGER,
        updated_at INTEGER,
        is_demo INTEGER DEFAULT 0
      );
      
      CREATE TABLE diagnostic_results (
        id TEXT PRIMARY KEY,
        inspection_id TEXT REFERENCES inspections(id),
        check_id TEXT,
        name TEXT,
        value TEXT,
        status TEXT,
        evidence_source TEXT,
        confidence TEXT,
        timestamp INTEGER,
        raw_output TEXT
      );
      ```
      
      Verify: Can insert and retrieve an inspection record.

- [ ] 9. **Implement demo mode with simulated iPhone 17 data**
      
      Create a demo diagnostic provider that returns realistic simulated data, clearly marked.
      
      Files to create:
      - `src/main/diagnostics/demo/demo-diagnostic-provider.ts` — returns simulated diagnostics
      - `src/main/diagnostics/demo/demo-device-data.ts` — iPhone 17 sample data
      - `src/shared/types/demo.ts` — demo mode types
      
      Demo device:
      - Model: iPhone 17 (simulated ProductType: "iPhone18,1")
      - Storage: 256GB (240GB available)
      - iOS: 19.0
      - Serial: DEMO-SERIAL-001
      - IMEI: 123456789012345
      - Battery: 90% (matches advertised)
      - Activation: Activated
      - Carrier: Unlocked
      - Location context: Riga, Latvia
      - Asking price: €700
      
      All demo results have `evidenceSource: 'DEMO_SIMULATED'`.
      
      Verify: Enabling demo mode returns simulated data with correct evidence source.

- [ ] 10. **Build React UI shell with routing and layout**
      
      Create the app shell with navigation and theme support.
      
      Files to create:
      - `src/renderer/components/layout/AppLayout.tsx` — main layout with sidebar/header
      - `src/renderer/components/layout/Sidebar.tsx` — navigation sidebar
      - `src/renderer/components/layout/Header.tsx` — top bar with connection status
      - `src/renderer/contexts/ThemeContext.tsx` — dark/light mode context
      - `src/renderer/contexts/DeviceContext.tsx` — connected device state
      - `src/renderer/contexts/DemoContext.tsx` — demo mode state
      - `src/renderer/hooks/useDevice.ts` — hook for device connection state
      - `src/renderer/hooks/useSettings.ts` — hook for settings
      
      Routing (use React state, not react-router for simplicity):
      - Overview (default)
      - Device Information
      - Settings
      
      Verify: App renders with sidebar navigation; clicking nav items switches views.

- [ ] 11. **Build Overview dashboard screen**
      
      Main screen showing device summary and diagnostic overview.
      
      Files to create:
      - `src/renderer/pages/Overview.tsx` — dashboard page
      - `src/renderer/components/device/DeviceSummaryCard.tsx` — device at-a-glance
      - `src/renderer/components/device/ConnectionStatus.tsx` — real-time connection indicator
      - `src/renderer/components/diagnostics/DiagnosticSummary.tsx` — pass/warn/fail counts
      - `src/renderer/components/demo/DemoBanner.tsx` — prominent demo mode indicator
      
      UI elements:
      - Connection status indicator (green dot = connected, amber = needs trust, grey = disconnected)
      - Device image placeholder with model name
      - Quick stats: model, iOS version, storage, battery
      - Diagnostic summary: X passed, Y warnings, Z failed, N unknown
      - "Connect a device to begin" prompt when no device
      - Demo mode banner: "DEMO MODE — Simulated Data"
      
      Verify: Overview displays device summary when device connected (or demo enabled).

- [ ] 12. **Build Device Information panel**
      
      Detailed view of all retrieved diagnostics with evidence tracking.
      
      Files to create:
      - `src/renderer/pages/DeviceInfo.tsx` — device info page
      - `src/renderer/components/diagnostics/DiagnosticCard.tsx` — single diagnostic item
      - `src/renderer/components/diagnostics/DiagnosticSection.tsx` — grouped diagnostics
      - `src/renderer/components/diagnostics/StatusBadge.tsx` — colored status indicator
      - `src/renderer/components/diagnostics/EvidenceTag.tsx` — shows evidence source
      
      Sections:
      - Identity (model, serial, IMEI)
      - System (iOS version, activation)
      - Storage (capacity, available)
      - Battery (level, health if available)
      - Carrier (SIM info, lock status)
      
      Status colors:
      - PASS: green
      - WARNING: amber
      - FAIL: red
      - UNKNOWN/UNSUPPORTED: grey
      
      Each item shows the evidence source tag (e.g., "USB Diagnostic" or "Demo Simulated").
      
      Verify: Device info page renders all diagnostic sections with correct status colors.

- [ ] 13. **Build Settings panel**
      
      Settings page with dependency status and demo toggle.
      
      Files to create:
      - `src/renderer/pages/Settings.tsx` — settings page
      - `src/renderer/components/settings/DependencyStatus.tsx` — shows libimobiledevice status
      - `src/renderer/components/settings/InstallGuide.tsx` — installation instructions
      - `src/renderer/components/settings/DemoToggle.tsx` — toggle demo mode
      - `src/renderer/components/settings/ThemeToggle.tsx` — dark/light switch
      - `src/renderer/components/ui/switch.tsx` — shadcn switch component
      - `src/renderer/components/ui/card.tsx` — shadcn card component
      
      Settings sections:
      - Dependencies: show status of each libimobiledevice tool with install button/instructions
      - Demo Mode: toggle with explanation
      - Appearance: theme toggle
      - About: version info
      
      Verify: Settings page shows dependency status; demo toggle changes app state.

- [ ] 14. **Implement device trust flow UI**
      
      Guide users through "Trust This Computer" when device is connected but not authorized.
      
      Files to create:
      - `src/renderer/components/device/TrustPrompt.tsx` — trust guidance modal/card
      - `src/renderer/components/device/TrustInstructions.tsx` — step-by-step instructions
      
      Flow:
      1. Device connects but `idevicepair validate` fails
      2. Show "Trust This Computer" guidance:
         - "On your iPhone, tap 'Trust' when prompted"
         - "Enter your passcode if asked"
         - "If no prompt appears, disconnect and reconnect the device"
      3. Poll for trust status change
      4. Once trusted, automatically fetch diagnostics
      
      Verify: Connecting an untrusted device shows trust instructions.

- [ ] 15. **Add unit tests for diagnostic parsing and core logic**
      
      Test the diagnostic parsers and dependency checker.
      
      Files to create:
      - `vitest.config.ts` — Vitest configuration
      - `src/main/diagnostics/ios/__tests__/ideviceinfo-parser.test.ts` — parser tests
      - `src/main/diagnostics/__tests__/dependency-checker.test.ts` — dependency check tests
      - `src/main/diagnostics/demo/__tests__/demo-provider.test.ts` — demo data tests
      - `test/fixtures/ideviceinfo-sample.txt` — sample ideviceinfo output
      
      Test cases:
      - Parse valid ideviceinfo output extracts all fields
      - Parse incomplete output marks missing fields as UNKNOWN
      - Dependency checker correctly identifies missing tools
      - Demo provider returns all expected fields with DEMO_SIMULATED source
      
      Verify: `npm run test` passes all unit tests.

- [ ] 16. **Add integration tests with mocked device responses**
      
      Test the full diagnostic flow with mocked libimobiledevice output.
      
      Files to create:
      - `src/main/diagnostics/ios/__tests__/ios-diagnostic-provider.integration.test.ts`
      - `test/fixtures/mock-idevice-responses.ts` — canned responses
      - `test/helpers/mock-command-runner.ts` — mock execFile
      
      Test scenarios:
      - Full diagnostic run with mocked connected device
      - Handle missing dependencies gracefully
      - Handle unauthorized device (trust required)
      - Handle mid-inspection disconnection
      
      Verify: `npm run test` passes integration tests.

- [ ] 17. **Create README with setup instructions**
      
      Document installation and usage.
      
      Files to create:
      - `README.md` — project documentation
      
      Content:
      - Project overview and Phase 1 scope
      - Prerequisites (Node.js 18+, macOS for libimobiledevice)
      - Installation steps
      - libimobiledevice setup: `brew install libimobiledevice`
      - Running the app: `npm run dev`
      - Demo mode usage
      - Known limitations (iOS only in Phase 1, read-only diagnostics)
      - Security notes (context isolation, no personal data access)
      
      Verify: README exists and covers all setup steps.

- [ ] 18. **Final verification and polish**
      
      Ensure all acceptance criteria are met.
      
      Files to modify (as needed):
      - Any files requiring fixes from testing
      
      Verification checklist:
      1. `npm run dev` launches Electron app with React UI
      2. Settings shows dependency status (installed or not)
      3. Demo mode toggle works; shows iPhone 17 simulated data with clear labeling
      4. If libimobiledevice installed: connecting iPhone triggers detection
      5. If device needs trust: guidance is shown
      6. All unit and integration tests pass: `npm run test`
      7. No TypeScript errors: `npm run typecheck`
      8. Build succeeds: `npm run build`
      
      Verify: All 8 checklist items pass.

---

## Digest

### Files to Create

| File | Purpose | Verification |
|------|---------|--------------|
| `package.json` | Project manifest, scripts, dependencies | `npm install` succeeds |
| `electron.vite.config.ts` | Electron-vite build config | `npm run dev` launches app |
| `tsconfig.json` + variants | TypeScript configuration | `npm run typecheck` passes |
| `tailwind.config.js` | Tailwind CSS config | Styles apply correctly |
| `postcss.config.js` | PostCSS config | Tailwind builds |
| `components.json` | shadcn/ui config | Components install |
| `src/main/index.ts` | Electron main entry | App window opens |
| `src/main/ipc-handlers.ts` | IPC handler registration | IPC calls work |
| `src/preload/index.ts` | Secure IPC bridge | Context isolation enforced |
| `src/shared/ipc-channels.ts` | Typed IPC definitions | Types compile |
| `src/shared/types/diagnostic.ts` | Diagnostic types | Types compile |
| `src/shared/types/device.ts` | Device types | Types compile |
| `src/shared/types/inspection.ts` | Inspection types | Types compile |
| `src/main/diagnostics/diagnostic-provider.ts` | Provider interface | Interface importable |
| `src/main/diagnostics/diagnostic-registry.ts` | Provider registry | Registry works |
| `src/main/diagnostics/dependency-checker.ts` | Check libimobiledevice | Tests pass |
| `src/main/diagnostics/install-instructions.ts` | Install guidance | Returns correct steps |
| `src/main/diagnostics/ios/ios-device-monitor.ts` | USB device monitoring | Events fire on connect |
| `src/main/diagnostics/ios/ios-device-detector.ts` | Device list parsing | Tests pass |
| `src/main/diagnostics/ios/ios-diagnostic-provider.ts` | iOS diagnostics | Gets device info |
| `src/main/diagnostics/ios/ideviceinfo-parser.ts` | Parse ideviceinfo | Tests pass |
| `src/main/diagnostics/ios/device-models.ts` | Model name mapping | Correct names returned |
| `src/main/diagnostics/ios/command-runner.ts` | Secure command exec | No injection possible |
| `src/main/diagnostics/demo/demo-diagnostic-provider.ts` | Demo mode provider | Returns simulated data |
| `src/main/diagnostics/demo/demo-device-data.ts` | Demo iPhone 17 data | Correct values |
| `src/main/database/database.ts` | SQLite connection | DB opens |
| `src/main/database/schema.sql` | DB schema | Tables created |
| `src/main/database/inspection-repository.ts` | Inspection CRUD | Insert/select works |
| `src/renderer/index.html` | Renderer HTML | Page loads |
| `src/renderer/main.tsx` | React entry | React mounts |
| `src/renderer/App.tsx` | Root component | App renders |
| `src/renderer/index.css` | Tailwind + theming | Styles work |
| `src/renderer/lib/utils.ts` | Utility functions | cn() works |
| `src/renderer/lib/electron-api.ts` | Typed IPC wrapper | API calls work |
| `src/renderer/contexts/ThemeContext.tsx` | Theme state | Dark/light toggles |
| `src/renderer/contexts/DeviceContext.tsx` | Device state | State updates |
| `src/renderer/contexts/DemoContext.tsx` | Demo mode state | Toggle works |
| `src/renderer/hooks/useDevice.ts` | Device hook | Returns device |
| `src/renderer/hooks/useSettings.ts` | Settings hook | Returns settings |
| `src/renderer/components/layout/AppLayout.tsx` | Main layout | Layout renders |
| `src/renderer/components/layout/Sidebar.tsx` | Navigation | Nav works |
| `src/renderer/components/layout/Header.tsx` | Top bar | Header renders |
| `src/renderer/pages/Overview.tsx` | Dashboard | Shows summary |
| `src/renderer/pages/DeviceInfo.tsx` | Device details | Shows diagnostics |
| `src/renderer/pages/Settings.tsx` | Settings | Shows settings |
| `src/renderer/components/device/DeviceSummaryCard.tsx` | Device summary | Shows device |
| `src/renderer/components/device/ConnectionStatus.tsx` | Connection indicator | Correct colors |
| `src/renderer/components/device/TrustPrompt.tsx` | Trust guidance | Shows instructions |
| `src/renderer/components/device/TrustInstructions.tsx` | Trust steps | Clear instructions |
| `src/renderer/components/diagnostics/DiagnosticSummary.tsx` | Stat counts | Correct counts |
| `src/renderer/components/diagnostics/DiagnosticCard.tsx` | Single result | Shows data |
| `src/renderer/components/diagnostics/DiagnosticSection.tsx` | Grouped results | Groups correctly |
| `src/renderer/components/diagnostics/StatusBadge.tsx` | Status color | Correct colors |
| `src/renderer/components/diagnostics/EvidenceTag.tsx` | Evidence source | Shows source |
| `src/renderer/components/demo/DemoBanner.tsx` | Demo indicator | Prominent label |
| `src/renderer/components/settings/DependencyStatus.tsx` | Tool status | Shows status |
| `src/renderer/components/settings/InstallGuide.tsx` | Install steps | Shows steps |
| `src/renderer/components/settings/DemoToggle.tsx` | Demo switch | Toggles mode |
| `src/renderer/components/settings/ThemeToggle.tsx` | Theme switch | Toggles theme |
| `src/renderer/components/ui/button.tsx` | shadcn button | Component works |
| `src/renderer/components/ui/switch.tsx` | shadcn switch | Component works |
| `src/renderer/components/ui/card.tsx` | shadcn card | Component works |
| `vitest.config.ts` | Test config | Tests run |
| `test/fixtures/*` | Test fixtures | Tests use fixtures |
| `test/helpers/*` | Test helpers | Mocks work |
| `README.md` | Documentation | Docs exist |
| `.gitignore` | Git ignores | Ignores correct |

### Key Dependencies

```json
{
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "better-sqlite3": "^11.0.0",
    "zod": "^3.23.0",
    "clsx": "^2.1.0",
    "tailwind-merge": "^2.3.0",
    "class-variance-authority": "^0.7.0",
    "lucide-react": "^0.400.0"
  },
  "devDependencies": {
    "electron": "^31.0.0",
    "electron-vite": "^2.3.0",
    "vite": "^5.3.0",
    "@vitejs/plugin-react": "^4.3.0",
    "typescript": "^5.5.0",
    "tailwindcss": "^3.4.0",
    "postcss": "^8.4.0",
    "autoprefixer": "^10.4.0",
    "vitest": "^1.6.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@types/better-sqlite3": "^7.6.0"
  }
}
```

### Commands

| Command | Purpose |
|---------|---------|
| `npm install` | Install dependencies |
| `npm run dev` | Launch dev mode |
| `npm run build` | Production build |
| `npm run typecheck` | Type check |
| `npm run test` | Run tests |
| `npm run lint` | Lint code |

### Security Checklist

- [x] Context isolation enabled in BrowserWindow
- [x] nodeIntegration disabled
- [x] Preload script uses contextBridge with allowlist
- [x] Commands executed via execFile (not exec) with explicit args
- [x] No shell: true in spawn options
- [x] Read-only diagnostics only (no write operations to device)
- [x] No access to personal data (photos, messages, etc.)
