# Valofy+

Unofficial browser edition of the Valofy Desktop mod for Chrome and Edge.

[Download Valofy+ (.zip)](https://github.com/dawidkandziora6-hash/valofy-plus/releases/latest/download/valofy-plus.zip)

Extract the ZIP, enable Developer mode in your browser’s extensions screen, choose **Load unpacked**, and select the folder with manifest.json. Refresh https://app.valofy.win/.

- **F3** opens the crosshair editor with live preview, profiles, and code import/export.
- **F9** toggles the frame-rate overlay.
- The extension toolbar popup provides both controls.

The browser edition currently includes the crosshair and FPS modules. Desktop-only game patches, local knife models and Electron settings are outside this release.

## Packaging

From the repository root in PowerShell, run:

    Compress-Archive -Path extension/* -DestinationPath docs/valofy-plus.zip -Force

Publish GitHub Pages from main, folder /docs.

