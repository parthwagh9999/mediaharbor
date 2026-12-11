# MediaHarbor — Bulk Webpage Image & SVG Asset Downloader

> Scans any webpage for high-res images, srcset photos, CSS backgrounds, and inline SVGs—filter and batch-download cleanly.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![MediaHarbor Preview](docs/preview.png)

## Overview
Scan any webpage for high-res images and inline SVGs, filter by size, and batch download. Built using `Chrome Side Panel, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Deep scanner for `<img>`, `<picture><source>`, `data-src`, `<video poster>`, favicons, full-DOM CSS `background-image` (including `::before`/`::after`), and inline `<svg>` (non-destructive cloning with `<use>` symbol resolution)
- Side Panel checkerboard visual gallery with format badges, pixel dimensions, and broken-preview fallback
- Filter by type (`All`, `Images`, `SVGs`, `CSS BG`) & minimum width + Reset Filters & Clear Scan
- Selection checkboxes (`Select All` / `Deselect`) + batch download of selected or all visible assets (images & SVGs) with accurate file extensions into `Downloads/MediaHarbor/`
- 1-click Copy Raw SVG Markup or individual Save

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Clear`
- `Reset`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `activeTab, scripting, downloads, sidePanel, clipboardWrite`

- **`activeTab`**: Grants temporary access to the currently active tab solely upon explicit toolbar or shortcut invocation.
- **`scripting`**: Injects local styles or reader/helper scripts into pages when requested.
- **`downloads`**: Inspects or routes local file download paths according to user-defined rules.
- **`sidePanel`**: Hosts the extension workspace inside Chrome's native Side Panel.
- **`clipboardWrite`**: Copies formatted text, citations, markdown, or images cleanly to the system clipboard.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/mediaharbor.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `mediaharbor` folder.

## Project Structure
```text
mediaharbor/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
docs/
  preview.png
icons/
  icon128.png
  icon16.png
  icon48.png
sidepanel/
  sidepanel.css
  sidepanel.html
  sidepanel.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
