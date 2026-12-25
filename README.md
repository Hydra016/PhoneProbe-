# PhoneProbe

An AI-powered desktop application for inspecting used smartphones before purchase. PhoneProbe connects to devices via USB to automatically collect diagnostic information, identify potential defects, detect purchase risks, and calculate fair market value.

![PhoneProbe](https://img.shields.io/badge/version-1.0.0-blue.svg)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)

## Features

### Device Detection & Diagnostics
- **iOS Support** — Automatic detection via libimobiledevice
- **Android Support** — Automatic detection via ADB
- **Trust Flow** — Guided "Trust This Computer" authorization
- **Comprehensive Diagnostics** — Model, serial, IMEI, OS version, storage, battery level

### Battery & Parts Analysis
- **Battery Health** — Maximum capacity and cycle count (via screenshot)
- **Parts History** — Genuine vs replaced parts detection
- **Repair Detection** — Previous service history identification

### Security Verification
- **Activation Lock** — Check if device is locked to another account
- **Find My iPhone** — Verify Find My is disabled for safe purchase
- **MDM Enrollment** — Detect corporate device management
- **Carrier Lock** — Check if device is network locked
- **IMEI Verification** — Validate IMEI format and check blacklist status

### AI-Powered Analysis
- **OpenAI Integration** — GPT-4 powered inspection analysis
- **Screenshot Analysis** — Extract battery health from Settings screenshots
- **Photo Analysis** — Assess physical condition from photos
- **Conversational Assistant** — Chat with AI about connected device

### Market Valuation
- **Fair Market Value** — Calculate based on condition and local market
- **Price Comparison** — Compare asking price vs estimated value
- **Repair Cost Estimates** — Factor in needed repairs
- **Negotiation Tips** — Suggested offer and maximum price
- **Local Market Data** — In Latvia, PhoneProbe reads ss.lv listings for supported iPhones. KurPirkt.lv and Salidzini.lv appear under **Check Prices Manually**. Their prices do not enter the estimate.

### Checking a used phone against shop prices

Check the model suffix, storage and condition before comparing prices. For example, a Latvian [shop search for iPhone 14 128GB](https://priceinfo.lv/search?q=iPhone+14+128GB) can also return the 14 Pro. Exclude other models, check the offer date and confirm the seller's condition grade. A refurbished phone with a warranty can cost more than a private sale.

With fewer than five matching storage listings, the estimator can mix capacities. If fewer than three usable listings remain after filtering, it tries the built-in reference table. Check the valuation notes before relying on the result.

### Purchase Decision Engine
- **Buy/Don't Buy Recommendation** — Clear verdict with reasoning
- **Risk Assessment** — Ownership, hardware, and condition risks
- **Issue Detection** — Critical issues and warnings highlighted
- **Confidence Level** — How certain is the recommendation

### Professional Reports
- **PDF Reports** — Downloadable inspection reports with branding
- **JSON Export** — Raw data for integration
- **Masked Sensitive Data** — Serial/IMEI partially hidden for privacy
- **Evidence Tracking** — Source of each data point (USB, screenshot, AI)

## Installation

### Download Pre-built App

Download the latest release for your platform:

- **macOS**: `PhoneProbe-1.0.0.dmg`
- **Windows**: `PhoneProbe-Setup-1.0.0.exe`
- **Linux**: `PhoneProbe-1.0.0.AppImage` or `.deb`

### Build from Source

#### Prerequisites

- Node.js 18 or later
- macOS, Windows, or Linux
- For iOS: libimobiledevice
- For Android: ADB (Android Debug Bridge)

#### Clone and Install

```bash
git clone https://github.com/phoneprobe/phoneprobe.git
cd phoneprobe
npm install
```

#### Install libimobiledevice (macOS)

```bash
brew install libimobiledevice
```

#### Install ADB (for Android support)

```bash
# macOS
brew install android-platform-tools

# Ubuntu/Debian
sudo apt install adb

# Windows
# Download from https://developer.android.com/studio/releases/platform-tools
```

#### Run Development

```bash
npm run dev
```

#### Build for Distribution

```bash
# Package for current platform
npm run package

# Package for specific platform
npm run package:mac
npm run package:win
npm run package:linux
```

## Usage

### Demo Mode

Try PhoneProbe without a physical device:

1. Open Settings (gear icon)
2. Enable "Demo Mode"
3. Explore all features with simulated iPhone 17 data

### Inspecting a Device

1. **Connect** — Plug in iPhone via USB or enable USB debugging on Android
2. **Trust** — Tap "Trust" on the device when prompted
3. **Inspect** — PhoneProbe automatically retrieves diagnostics
4. **Analyze** — Use AI Analysis for detailed findings
5. **Value** — Calculate market value in Valuation tab
6. **Report** — Download PDF report for your records

### AI Assistant

Click the floating chat bubble to ask questions about the connected device:

- "What's the battery health?"
- "Is this phone safe to buy?"
- "What's wrong with this device?"
- "Should I negotiate the price?"

### Setting Up AI

1. Go to Settings → AI Settings
2. Enter your OpenAI API key
3. Select GPT-4 model (recommended)
4. AI analysis and chat become available

## Configuration

### Environment Variables

Create a `.env` file in the project root:

```env
# OpenAI API Key (for AI features)
OPENAI_API_KEY=sk-your-key-here

# Optional: Custom OpenAI endpoint
OPENAI_BASE_URL=https://api.openai.com/v1

# Optional: Ollama local LLM
OLLAMA_ENDPOINT=http://localhost:11434
```

### Code Signing (for Distribution)

#### macOS

Requires Apple Developer certificate:

```bash
export CSC_LINK=/path/to/certificate.p12
export CSC_KEY_PASSWORD=your-password
npm run package:mac
```

#### Windows

Requires EV code signing certificate:

```bash
set CSC_LINK=C:\path\to\certificate.pfx
set CSC_KEY_PASSWORD=your-password
npm run package:win
```

## Project Structure

```
phoneprobe/
├── src/
│   ├── main/           # Electron main process
│   │   ├── ai/         # AI analysis engine
│   │   ├── decision/   # Purchase decision rules
│   │   ├── diagnostics/# Device diagnostic providers
│   │   ├── imei/       # IMEI validation
│   │   ├── marketplace/# Listing analysis
│   │   ├── pricing/    # Price estimation
│   │   ├── report/     # Report generation (JSON, PDF)
│   │   └── valuation/  # Market valuation engine
│   ├── preload/        # Secure IPC bridge
│   ├── renderer/       # React frontend
│   │   ├── components/ # UI components
│   │   ├── contexts/   # React contexts
│   │   ├── hooks/      # Custom hooks
│   │   └── pages/      # Page components
│   └── shared/         # Shared types and constants
├── build/              # Build resources (icons, entitlements)
├── test/               # Test files
└── dist/               # Built distributables
```

## Technology Stack

- **Electron** — Cross-platform desktop framework
- **React + TypeScript** — Frontend
- **Tailwind CSS + shadcn/ui** — Styling
- **libimobiledevice** — iOS device communication
- **ADB** — Android device communication
- **OpenAI GPT-4** — AI analysis
- **pdfmake** — PDF report generation
- **SQLite** — Local data storage
- **Zod** — Runtime type validation
- **electron-builder** — App packaging

## Security

PhoneProbe is designed with security as a priority:

- **Context Isolation** — Renderer cannot access Node.js
- **Allowlisted IPC** — Only specific functions exposed
- **Read-Only Diagnostics** — Never modifies connected devices
- **No Personal Data Access** — Does not read photos, messages, etc.
- **Secure API Keys** — Stored encrypted, never exposed to renderer
- **Input Validation** — All inputs sanitized with Zod schemas
- **No Shell Injection** — Commands executed via execFile with explicit args

## Known Limitations

- Battery health percentage requires screenshot analysis on most devices
- Some iOS versions have limited diagnostic access
- Market price data quality varies by region
- PDF fonts load on first generation
- Windows USB permissions may require driver installation
- IMEI blacklist verification requires manual check (no free API)

## Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

## License

MIT License — see [LICENSE](LICENSE) for details.

## Acknowledgments

- [libimobiledevice](https://libimobiledevice.org/) — iOS communication
- [OpenAI](https://openai.com/) — AI capabilities
- [electron-builder](https://www.electron.build/) — App packaging
- [pdfmake](http://pdfmake.org/) — PDF generation
- [shadcn/ui](https://ui.shadcn.com/) — UI components
