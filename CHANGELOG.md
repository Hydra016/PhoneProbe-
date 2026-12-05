# Changelog

All notable changes to PhoneCheck AI will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2024-12-05

### Added

#### Phase 4 - Market Valuation & Distribution
- **Market Valuation Module**: Calculate fair market value based on device condition
  - Comprehensive valuation based on battery health, physical condition, parts status
  - Price adjustments for accessories, warranty, carrier lock status
  - Repair cost estimates for identified issues
  - Confidence indicators (high/medium/low) based on market data availability
  - Links to SS.com, KurPirkt.lv, Salidzini.lv, eBay, and Facebook Marketplace for manual price checking
  - Asking price comparison with verdict (great deal / fair / overpriced)
  
- **Professional PDF Reports**: Generate downloadable inspection reports
  - Executive summary with purchase recommendation
  - Device identification with masked serial/IMEI
  - Diagnostic results table with pass/fail/warning indicators
  - Battery health visualization
  - Security & ownership verification status
  - Market valuation summary (when available)
  - Issues & warnings section
  - Legal disclaimer
  
- **App Packaging**: Ready for distribution
  - macOS .dmg installer support
  - Windows .exe installer support (NSIS)
  - Linux AppImage and .deb support
  - Code signing configuration (requires certificates)
  - Auto-update infrastructure via electron-updater

#### Phase 3 - Marketplace & Decision Engine
- Marketplace comparison page for comparing seller claims vs inspection
- Purchase decision engine with BUY/DON'T BUY recommendations
- Listing discrepancy detection
- Price analysis against local market
- JSON report export

#### Phase 2 - AI Analysis & Advanced Diagnostics
- OpenAI integration for AI-powered analysis
- Floating AI chat bubble for conversational inspection assistance
- Battery screenshot analysis
- Parts & service history screenshot analysis
- Physical condition photo analysis
- Security & ownership verification
- Full inspection analysis with findings and risk factors

#### Phase 1 - Foundation
- iOS device detection via libimobiledevice
- Android device detection via ADB
- Device trust flow with on-screen instructions
- Basic diagnostics: model, serial, IMEI, iOS/Android version, storage, battery level
- Demo mode with simulated iPhone 17 data
- Dark/light theme support
- Secure Electron architecture with context isolation

### Security
- Context-isolated renderer process
- Allowlisted IPC channels
- Read-only device diagnostics
- No shell injection vulnerabilities
- API keys stored securely (never exposed to renderer)
- Sensitive data masking in reports

### Known Limitations
- Battery health percentage requires screenshot on most devices
- Some iOS versions have limited diagnostic access
- Market price data availability varies by region
- PDF generation requires internet for first load

## [0.2.0] - 2024-12-05

### Added
- Phase 2 & 3 features (AI analysis, marketplace comparison, decision engine)

## [0.1.0] - 2024-12-05

### Added
- Initial Phase 1 release with basic device detection and diagnostics
