# Watch Wallpaper Studio

A desktop app (macOS and Windows) that generates wallpapers for the **Photos** face on Apple Watch.
You design on your computer, export a PNG, send it to your iPhone with AirDrop and make it a watch face in Photos.
Everything you make stays on your device; an optional account lets you publish wallpapers to the community gallery.

**What it cannot do:** Apple gives no way for an app to install a watch face. The app ends with the exported file and a
short guide ("Set it as your watch face"); the last step happens on the iPhone in Photos (Share, Create Watch Face,
Photos Watch Face).

## Download

| System | Installer |
| --- | --- |
| macOS, Apple Silicon (M1 and newer) | [Watch-Wallpaper-Studio-mac-arm64.dmg](https://github.com/KubaCh7/watch-paper/releases/latest/download/Watch-Wallpaper-Studio-mac-arm64.dmg) |
| macOS, Intel | [Watch-Wallpaper-Studio-mac-x64.dmg](https://github.com/KubaCh7/watch-paper/releases/latest/download/Watch-Wallpaper-Studio-mac-x64.dmg) |
| Windows 10 / 11, 64-bit | [Watch-Wallpaper-Studio-Windows-Setup.exe](https://github.com/KubaCh7/watch-paper/releases/latest/download/Watch-Wallpaper-Studio-Windows-Setup.exe) |

No install: the same studio runs in the browser at **https://watch-paper.vercel.app** (PNG and ZIP export, library kept in the browser; HEIC and the share menu need the Mac app).

All versions: [Releases](https://github.com/KubaCh7/watch-paper/releases). The builds are not signed by Apple or
Microsoft yet, so the first launch shows a warning; see [First launch](#first-launch).

### First launch

- **macOS**: drag the app from the .dmg into Applications and open it. macOS says it cannot check the app: open
  System Settings, Privacy & Security, scroll down and click **Open Anyway**. If it says the app is damaged instead,
  run `xattr -cr "/Applications/Watch Wallpaper Studio.app"` once in Terminal.
- **Windows**: SmartScreen shows "Windows protected your PC". Click **More info**, then **Run anyway**.

## Features

- 13 procedural patterns (Aurora, Dunes, Orbit, Eclipse, Contour, Prism, Abstraction, Silk, Bloom, Facets, Ripples, Ribbons,
  Starlight), each a WebGL2 shader, fully deterministic from its seed (1-99). Every pattern has two shape controls of
  its own (Silk: flow and fold width, Bloom: petals and petal width, Orbit: ring spacing and planet size, ...).
- Color: 9 palettes (Ultraviolet, Glacier, Rose, Ember, Moss, Graphite, Indigo, Desert, Mono) plus custom colours
  (shadow, optional middle, highlight) with hex fields, glow and contrast.
- Layout: position, scale, rotation, horizontal and vertical flip (drag the watch, Shift-drag to rotate, scroll to
  scale), layer count for the layered patterns, and four face layouts (time at top, time at bottom, four corners,
  minimal). The pattern goes darker and calmer where the time and complications sit.
- Light: a light source you drag on the preview, as a bloom, a spotlight or a rim light, with intensity, spread,
  colour and warmth; shading depth, direction and gloss.
- Finish: grain, paper texture, sharpness, matte fade, colour wash, a light leak from any side, vignette and an OLED
  black edge.
- Light and dark appearance, or match the system (button in the top bar, or View, Appearance).
- Import your own photo; it gets the same overlay, light and finish.
- 1:1 preview inside a watch case with a mock face, safe-zone outlines, and a strip that shows the same wallpaper on
  every watch size.
- Library of designs saved as parameters (not bitmaps) in `library.json` in the app's user-data folder; favourites.
- Export PNG (or HEIC on macOS) at 1x or 2x native resolution, or a ZIP with every size. macOS: Share menu for AirDrop.
- Undo/redo, Shuffle, keyboard shortcuts.

### Watch sizes

Native pixel sizes from Apple's HIG (watchOS screen sizes) and apple.com tech specs, checked December 2026:

| Preset | Models | Pixels | 2x export |
| --- | --- | --- | --- |
| 40 mm | Series 4-6, SE | 324 x 394 | 648 x 788 |
| 41 mm | Series 7-9 | 352 x 430 | 704 x 860 |
| 42 mm | Series 10-11 | 374 x 446 | 748 x 892 |
| 44 mm | Series 4-6, SE | 368 x 448 | 736 x 896 |
| 45 mm | Series 7-9 | 396 x 484 | 792 x 968 |
| 46 mm | Series 10-11 | 416 x 496 | 832 x 992 |
| Ultra 49 mm | Ultra, Ultra 2 | 410 x 502 | 820 x 1004 |
| Ultra 3 49 mm | Ultra 3 | 422 x 514 | 844 x 1028 |

The 2x export is larger than the display on purpose: the Photos face lets you zoom and reframe, and extra pixels keep
that sharp. Pick 1x if you want the exact native size. Older 38 mm and 42 mm (Series 1-3) watches are left out; they
cannot run a current watchOS.

### Shortcuts

| Action | macOS | Windows |
| --- | --- | --- |
| Undo / Redo | Cmd+Z / Cmd+Shift+Z | Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) |
| Export | Cmd+E | Ctrl+E |
| Export all sizes (ZIP) | Cmd+Shift+E | Ctrl+Shift+E |
| Import image | Cmd+I | Ctrl+I |
| New wallpaper | Cmd+N | Ctrl+N |
| Shuffle | Space (when no text field is focused) | Space |
| Move / rotate / scale pattern | Arrows / Shift+arrows / + and - on the focused preview | same |

## Development

Needs Node 22.

```bash
npm install
```

```bash
npm run dev
```

`npm run dev` starts Vite for the renderer, bundles the main and preload scripts with esbuild and opens Electron.

```bash
npm test
```

```bash
npm run typecheck
```

Smoke test (launches the real app hidden, checks WebGL2 draws a non-blank image and that the same settings render
the same pixels twice, then exits with 0 or 1):

```bash
npm run build && npx electron . --smoke-test
```

### Packages

```bash
npm run dist:mac
```

```bash
npm run dist:win
```

`dist:mac` builds two `.dmg` files (Apple Silicon `arm64` and Intel `x64`) and has to run on a Mac. `dist:win` builds an
NSIS installer `.exe` and is easiest on Windows. Output goes to `release/`.

GitHub Actions (`.github/workflows/build.yml`) runs typecheck and tests on Ubuntu, then on `macos-latest` and
`windows-latest` it builds, runs the WebGL smoke test against the real app, packages, and uploads the `.dmg` and
`.exe` as workflow artifacts.

To publish a release, bump `version` in `package.json`, then either open Actions, Build, **Run workflow** and tick
*Publish a GitHub release*, or push a tag with the same version:

```bash
git tag v0.1.1 && git push origin v0.1.1
```

The workflow's `release` job attaches both `.dmg` files and the `.exe` to a GitHub release for that tag, so the
download links above always point at the newest one.

## Architecture

```
electron/main.ts        window, app menu + shortcuts, file dialogs, library.json, image import, PNG/HEIC/ZIP export, ShareMenu
electron/preload.ts     the only bridge: window.studio (contextIsolation on, nodeIntegration off, sandbox on)
shared/state.ts         WallpaperState: the one serializable JSON object, validation, palettes, shuffle
shared/history.ts       undo/redo over WallpaperState, slider drags coalesce into one step
shared/devices.ts       watch presets, export sizes, file names
shared/library.ts       library file format
src/render/shader.ts    one GLSL fragment shader: 12 patterns, light, calm zones, finish
src/render/renderer.ts  one WebGL2 context renders preview, thumbnails and exports
src/render/scheduler.ts batches renders per animation frame, preview first
src/store.tsx           React state: history, library autosave, imported photos
src/ui/                 shell, library, preview + device strip, inspector, how-to dialog
tests/                  vitest: state serialization, history, devices and export sizes
```

Every setting lives in one `WallpaperState` JSON object. Undo/redo snapshots it, the library stores it, and the renderer
reads only from it. Randomness comes from the seed through sine-free hash functions, never from `Math.random` or time,
so the same state renders the same image (the smoke test checks this on every CI run). Imported photos are copied into
the user-data `images/` folder and the state keeps only their file id.

HEIC export uses macOS's built-in `sips`; on Windows the option is disabled. The ZIP always holds PNGs.

The app turns on Chromium's software WebGL fallback (`enable-unsafe-swiftshader`) so it still works in VMs and over
remote desktop. "Unsafe" refers to running untrusted web content on it; this app loads only its own bundled page.

## Signing and notarization (not done yet)

The Mac app carries only an ad-hoc signature (`identity: '-'`, enough for Apple Silicon to run it) and the Windows
installer is unsigned. That works, but users see warnings:

- **macOS**: Gatekeeper blocks apps without a Developer ID that were downloaded from the internet. Users click Open
  Anyway in System Settings, Privacy & Security.
- **Windows**: SmartScreen shows "Windows protected your PC". Testers click More info, then Run anyway.

To ship properly:

### macOS

1. Join the Apple Developer Program (99 USD a year).
2. Create a **Developer ID Application** certificate, export it as a `.p12` with a password.
3. Create an app-specific password for your Apple ID (appleid.apple.com), and note your Team ID.
4. In `electron-builder.yml`, under `mac`, remove `identity: '-'`, set `hardenedRuntime: true`, and add
   `notarize: true`. Add an `entitlements.mac.plist` with `com.apple.security.cs.allow-jit` (V8 needs it under
   the hardened runtime) and point `entitlements` and `entitlementsInherit` at it.
5. In GitHub, add secrets and pass them as env vars to the macOS job:
   `CSC_LINK` (the `.p12`, base64), `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`.
   Remove `CSC_IDENTITY_AUTO_DISCOVERY: false` from the workflow.

electron-builder then signs, submits to Apple's notary service and staples the ticket to the `.dmg`.

### Windows

1. Buy a code-signing certificate. Since 2023 new OV/EV certificates live on a hardware token or a cloud HSM, so the
   usual CI route is a cloud signing service (Azure Trusted Signing, DigiCert KeyLocker, SSL.com eSigner).
2. Configure electron-builder's `win.signtoolOptions` (or `win.azureSignOptions` for Azure Trusted Signing) and add
   the service's credentials as GitHub secrets.
3. SmartScreen reputation builds up over downloads; an EV certificate skips most of that wait.

## Community (accounts and publishing)

With an account you can publish wallpapers to **Gallery, From users**, delete your own again, and like other
people's. It runs on [Supabase](https://supabase.com) (free plan is enough). Only the settings of a wallpaper are
stored, never an image, and photos cannot be published. Without the two variables below the app builds fully
offline and the community parts are hidden.

Setup, once:

1. Create a project on supabase.com.
2. SQL Editor, New query: paste `supabase/schema.sql` and run it. It creates the tables, the like counts and the
   row-level security that lets people change only their own wallpapers.
3. Authentication, URL Configuration: set Site URL to `https://watch-paper.vercel.app` (the confirmation e-mail
   links there).
4. Project Settings, API: copy the Project URL and the `anon` public key into `.env.production`:

```bash
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon public key>
```

The anon key is public by design (it ships inside every web page); what protects the data is the row-level security
from step 2. Never put the `service_role` key here.

## Privacy

No telemetry. Without an account the app makes no network requests at all. Designs, imported photos and the library stay in the app's user-data folder
(`~/Library/Application Support/Watch Wallpaper Studio` on macOS, `%APPDATA%\Watch Wallpaper Studio` on Windows). Signing in talks to the Supabase project above; what you publish
(name, username, settings) and your likes are stored there.
