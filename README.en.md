<p align="center">
  <img src="icons/logo.svg" alt="İzrota Logo" width="96" height="96" />
</p>

<h1 align="center">İzrota</h1>

<p align="center">
  <strong>From episode to link. — A Microsoft Edge extension that reads release names on movie and TV show pages to find alternative file, season part, and torrent links.</strong>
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

- **Movie & TV Release Matching:** Smart search by title, year, quality/edition or show, season, and episode; clear diff badges on alternative matches (resolution, codec, language, edition, etc.).
- **Season Pack & Missing Part Tracking:** Groups `Part 1 / Part 2` and numbered archive volumes, renders a visual part map (`1 ✓`, `2 ✓`, `3 ✗`), and includes a one-click **Copy all part links** button.
- **Source Grouping & Sorting:** Collapsible groups for magnet, `.torrent`, and file host links from ReleaseBB and Knaben, with sorting by seeders, size, and preferred file hosts.
- **Safe Redirect Assistant:** Extracts explicit `https://` redirect targets already present in query parameters (*Skip Redirect* style) and suggests newly encountered intermediary domains for one-click opt-in in the popup.
- **Options Page & Bilingual UI (`chrome.i18n`):** System/Light/Dark theme, source toggles, preferred hosts, optional diagnostics mode, added-site management, and local cache controls in both Turkish and English.

> Note: İzrota does not solve or bypass CAPTCHAs, Turnstile, or other human verification checks; it pauses and leaves those steps to the user.

---

## Installation (Microsoft Edge)

1. Download this repository (`Code → Download ZIP`) and extract it to a folder.
2. Open `edge://extensions` in Microsoft Edge.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Reload any open tabs.

---

## Development & Tests

Run the unit tests using Node.js's built-in test runner:

```bash
node --test tests/finder-core.test.js tests/redirect-extract.test.js
```

---

## Project Structure

```text
izrota/
├── manifest.json          # Manifest V3 config (TR/EN i18n, options_page)
├── config.js              # Shared constants, theme, version & i18n helpers
├── redirect-extract.js    # Safe redirect target extractor (Skip Redirect)
├── background.js          # Background service worker & chain tracker
├── finder-core.js         # Parsing, matching & part-summary core
├── finder-background.js   # Multi-source fetcher & session cache
├── finder.js / ui.js      # In-page results card, part map & UI
├── assistant.js           # Redirect helper (HOST_RULES table)
├── catalog-links.js       # Catalog & external IMDb/TMDb links
├── popup.html / popup.js  # Extension popup & quick controls
├── options.html / .js     # Full settings page
├── _locales/{tr,en}/      # Localization message catalogs
├── tests/                 # Unit tests (node:test)
└── icons/                 # Logo and icon assets
```

---

## License

Licensed under the [MIT License](LICENSE).
