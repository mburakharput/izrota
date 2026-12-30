<p align="center">
  <img src="icons/logo.svg" alt="İzrota Logo" width="96" height="96" />
</p>

<h1 align="center">İzrota</h1>

<p align="center">
  <strong>From episode to link. — A Microsoft Edge extension that reads release names on movie and TV series pages to search for alternative files, season parts, and torrent links.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="docs/readme-assets/edge.svg" alt="Microsoft Edge" />
  <img src="https://img.shields.io/badge/License-MIT-indigo" alt="MIT License" />
</p>

<p align="center">
  <a href="README.md"><img src="docs/readme-assets/tr.svg" width="24" height="16" alt="" />&nbsp; Türkçe</a> · <a href="README.en.md"><img src="docs/readme-assets/gb.svg" width="24" height="16" alt="" />&nbsp; English</a>
</p>

---

## Key Features

- **Movie & TV Series Matching:** Smart search by movie title, year, quality/release, or series title, season, and episode number.
- **Season Packs & Missing Part Tracking:** Groups `Part 1 / Part 2` and numbered archive parts, displaying missing part numbers separately.
- **Source-Based Grouping:** Lists magnet, `.torrent`, and file links from ReleaseBB and Knaben indexes in collapsible groups by source site.
- **Quick Filters & Controls:** All, File, Torrent, and Intermediary filters; optionally disable automatic scanning and search manually with a single button.
- **Adaptive Interface:** Light/dark themes, compact layouts, keyboard shortcuts, and controls to show or hide results.

---

## Installation (Microsoft Edge)

1. Download this repository (`Code → Download ZIP`) and extract it to a folder.
2. Enter `edge://extensions` in the Edge address bar.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Refresh any open tabs.

---

## Project Structure

```text
izrota/
├── manifest.json              # Manifest V3 configuration
├── src/
│   ├── background.js          # Background service worker
│   ├── finder-core.js         # Search, matching, and part parsing core
│   ├── finder-background.js   # Multi-source query manager
│   ├── finder.js / ui.js      # In-page results panel and interface
│   ├── assistant.js           # Redirect assistant
│   ├── catalog-links.js       # Catalog and external link matching
│   ├── page-bridge.js         # In-page bridge script
│   └── popup.html / popup.js  # Extension popup and settings
├── docs/                      # Documentation and README assets
└── icons/                     # Logo and icon files
```

---

## License

This project is licensed under the [MIT License](LICENSE).
