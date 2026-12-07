# Bundled phone tools

Run from the project root:

```bash
npm run bundle:tools
```

That downloads:

- **go-ios** (`ios`) — primary iPhone USB backend (Mac / Windows / Linux)
- **Google platform-tools adb** — Android USB backend
- On macOS, copies **libimobiledevice** from Homebrew when present (battery diagnostics fallback)

Packaged apps copy `resources/phone-tools/<os>-<arch>/` into the app’s `Resources/phone-tools/` folder. End users do not need Homebrew or the Android SDK.
