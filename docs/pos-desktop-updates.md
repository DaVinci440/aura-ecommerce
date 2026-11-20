# Aura POS desktop updates

Aura POS checks for a signed update when the installed desktop app starts. Staff can also use **Check for updates** from the sign-in screen or register sidebar. An available update is downloaded only after the user chooses **Install update**.

## One-time release setup

The Tauri updater verifies each package with the public key stored in `apps/pos/src-tauri/tauri.conf.json`. Keep the matching private key out of Git. The local key generated for this project is ignored at `apps/pos/src-tauri/updater.key`.

Add the key contents as a GitHub Actions repository secret named `TAURI_SIGNING_PRIVATE_KEY`. For example, with GitHub CLI on PowerShell:

```powershell
Get-Content .\apps\pos\src-tauri\updater.key -Raw | gh secret set TAURI_SIGNING_PRIVATE_KEY
```

The checked-in updater public key matches the local private key, which signs successfully with an empty password. If Actions reports `incorrect updater private key password` or `Missing comment in secret key`, overwrite the `TAURI_SIGNING_PRIVATE_KEY` secret with the command above and remove any `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` repository secret. Never use `updater.key.pub` or the public key from `tauri.conf.json` as the signing secret.

The release workflow also asks for the public API URL and Supabase publishable key when it runs. Before building, it requests `<API URL>/api/health`, verifies the Aura API identity, and prints the verified base URL in the Actions log. To build a signed installer locally, set `$env:TAURI_SIGNING_PRIVATE_KEY` to the path of `apps/pos/src-tauri/updater.key` before running `npm run build:pos:desktop`; use the deployed API URL instead of the local `.env` example. The workflow builds signed Windows packages and a universal macOS app for Apple Silicon and Intel, then publishes them with `latest.json` to a GitHub Release named `aura-pos-v<version>`.

The updater endpoint is the public GitHub Releases URL in the Tauri config. Installed apps must be able to download the release anonymously; if this repository is private, configure a publicly accessible update host before publishing.

## Publishing future updates

1. Increase the matching versions in `apps/pos/src-tauri/tauri.conf.json` and `apps/pos/src-tauri/Cargo.toml` (for example, `1.0.1` to `1.0.2`).
2. Push the code, then run **Build and publish Aura POS desktop updates** in GitHub Actions with `publish_release` enabled.
3. The workflow publishes the release artifacts and update manifest. Installed updater-enabled POS apps will detect it on startup or when staff checks manually.

The already-installed `1.0.0` app has no updater code, so it needs a one-time manual installation of the first updater-enabled release. Later releases can be installed from inside Aura POS.
