# Implementation Plan: PhoneCheck AI Phase 2

This plan is decomposed into 5 features (FEAT-001 through FEAT-005) in the features/ directory. Each feature has detailed steps, acceptance criteria, and verification commands.

## Feature Overview

### FEAT-001: Core Infrastructure
Secure settings storage (electron-store), API key management, expanded Zod schemas for all Phase 2 data types, new IPC channels.

### FEAT-002: Advanced Battery Diagnostics & Parts/Service History  
Expanded battery inspection via USB (idevicediagnostics GasGauge), screenshot upload flow for manual verification, component inspection table, Battery and Parts/Repairs pages.

### FEAT-003: LLM Integration & AI Analysis Engine
OpenAI/Ollama integration, AI analysis engine behaving as experienced repair technician, screenshot/photo analysis, redaction of sensitive data, Physical Condition and AI Analysis pages.

### FEAT-004: Security Verification, Marketplace Analyzer & Decision Engine
Security checklist (Activation Lock, Find My, MDM, carrier lock, IMEI), marketplace listing comparison, deterministic rules engine with purchase recommendations, Security and Marketplace pages.

### FEAT-005: UI Navigation & Report Generation
Expanded sidebar with 8 sections, all page routing, JSON report generation with evidence sources and unverified checks tracking.

## Verification Commands

```bash
npm run typecheck   # TypeScript type checking
npm run test        # Vitest unit tests
npm run dev         # Manual UI verification
```

## Detailed Implementation

See individual FEAT-NNN.json files in features/ directory for step-by-step implementation details.

## Digest

### Files to Create

| File | Purpose |
|------|---------|
| src/main/settings/secure-store.ts | Encrypted API key storage via electron-store |
| src/main/ai/llm-client.ts | OpenAI/Ollama client wrapper |
| src/main/ai/analysis-engine.ts | AI analysis orchestration |
| src/main/ai/redaction.ts | Sensitive data redaction |
| src/main/ai/prompts/*.ts | System/task prompts for AI |
| src/main/diagnostics/ios/battery-diagnostics.ts | Extended battery data retrieval |
| src/main/diagnostics/ios/security-verification.ts | Security status checks |
| src/main/decision/rules-engine.ts | Deterministic purchase recommendations |
| src/main/decision/price-analyzer.ts | Price attractiveness analysis |
| src/main/marketplace/listing-analyzer.ts | Listing discrepancy detection |
| src/main/report/report-generator.ts | JSON report compilation |
| src/shared/types/battery.ts | Battery diagnostics types |
| src/shared/types/parts-service.ts | Parts history types |
| src/shared/types/security.ts | Security verification types |
| src/shared/types/marketplace.ts | Marketplace listing types |
| src/shared/types/decision.ts | Purchase decision types |
| src/shared/types/report.ts | Report structure types |
| src/renderer/pages/Battery.tsx | Battery diagnostics page |
| src/renderer/pages/PartsRepairs.tsx | Parts & service history page |
| src/renderer/pages/SecurityOwnership.tsx | Security verification page |
| src/renderer/pages/PhysicalCondition.tsx | Photo upload & analysis page |
| src/renderer/pages/Marketplace.tsx | Listing analyzer page |
| src/renderer/pages/AIAnalysis.tsx | Comprehensive AI report page |
| src/renderer/pages/AISettings.tsx | LLM configuration page |
| src/renderer/components/upload/ScreenshotUploader.tsx | Image upload component |
| src/renderer/components/decision/PurchaseRecommendation.tsx | Decision display |
| src/renderer/components/report/ReportSummary.tsx | Report overview |
| src/renderer/components/report/ReportDownloadButton.tsx | JSON export button |

### Files to Modify

| File | Changes |
|------|---------|
| src/shared/schemas.ts | Add ~15 new Zod schemas for Phase 2 types |
| src/shared/ipc-channels.ts | Add ~12 new IPC channels |
| src/main/ipc-handlers.ts | Add handlers for all new IPC channels |
| src/preload/index.ts | Expose all new IPC methods |
| src/main/diagnostics/ios/command-runner.ts | Add runIdeviceDiagnostics() |
| src/main/diagnostics/ios/ios-diagnostic-provider.ts | Integrate battery diagnostics |
| src/main/diagnostics/demo/demo-device-data.ts | Expand demo data for Phase 2 |
| src/renderer/App.tsx | Add new page types and routing |
| src/renderer/components/layout/Sidebar.tsx | Expand navigation to 8 items |
| src/renderer/pages/Overview.tsx | Add report summary and download |
| src/renderer/pages/Settings.tsx | Update version, add AI settings link |
| package.json | Bump version to 0.2.0, add electron-store and openai deps |

### Tests to Add

| Test File | Coverage |
|-----------|----------|
| src/shared/__tests__/phase2-schemas.test.ts | All new Zod schemas |
| src/main/ai/__tests__/redaction.test.ts | IMEI/serial redaction |
| src/main/ai/__tests__/analysis-engine.test.ts | AI prompt construction, response parsing |
| src/main/diagnostics/ios/__tests__/battery-diagnostics.test.ts | GasGauge parsing |
| src/main/decision/__tests__/rules-engine.test.ts | Decision logic, hard blockers |
| src/main/marketplace/__tests__/listing-analyzer.test.ts | Discrepancy detection |
| src/main/report/__tests__/report-generator.test.ts | Report compilation |

### Current Test Status

All existing tests pass:
- src/shared/__tests__/schemas.test.ts (23 tests)
- src/main/diagnostics/demo/__tests__/demo-provider.test.ts (10 tests)
- src/main/diagnostics/ios/__tests__/ideviceinfo-parser.test.ts (10 tests)

### Build/Test Commands

```bash
npm run typecheck  # TypeScript check (tsc --noEmit for 3 configs)
npm run test       # vitest run
npm run build      # electron-vite build
npm run dev        # electron-vite dev
```
