## Download

| System | File |
| --- | --- |
| macOS, Apple Silicon (M1 and newer) | `Watch-Wallpaper-Studio-mac-arm64.dmg` |
| macOS, Intel | `Watch-Wallpaper-Studio-mac-x64.dmg` |
| Windows 10 / 11 (64-bit) | `Watch-Wallpaper-Studio-Windows-Setup.exe` |

## First launch

The app is not signed with an Apple Developer ID or a Windows code-signing certificate yet, so both systems warn you once.

**macOS:** open the .dmg and drag the app into Applications. The first time you open it, macOS says it cannot check the app. Go to System Settings → Privacy & Security, scroll down and click **Open Anyway**, then confirm. If macOS instead says the app is damaged, run this once in Terminal:

```
xattr -cr "/Applications/Watch Wallpaper Studio.app"
```

**Windows:** SmartScreen shows "Windows protected your PC". Click **More info** → **Run anyway**.

## Setting a wallpaper on your watch

Export a PNG, AirDrop it to your iPhone, open it in Photos, tap Share → Create Watch Face → Photos → Add. The app cannot set the face for you; Apple allows no app to do that.
