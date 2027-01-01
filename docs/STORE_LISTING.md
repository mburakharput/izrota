# Chrome Web Store Submission Pack — İzrota v2.4.0

Use this document when completing the Chrome Web Store Developer Dashboard form.

---

## 1. Store Listing Copy

### Title
`İzrota`

### Summary (max 132 chars)
- **TR:** PSA film ve dizi sayfalarında alternatif dosya, sezon parçası ve torrent bağlantılarını arayan yerel-öncelikli yardımcı.
- **EN:** Local-first assistant that finds alternative file, season part, and torrent links on PSA movie and TV show pages.

### Detailed Description (TR)
İzrota, desteklenen film ve dizi sayfalarında sürüm adını okuyarak alternatif dosya, sezon parçası ve torrent bağlantılarını düzenli kartlarda listeleyen hafif bir Manifest V3 eklentisidir.

Öne çıkan özellikler:
- Film ve dizi sürüm eşleştirme; alternatif eşleşmelerde net fark rozetleri (çözünürlük, codec, dil, sürüm vb.).
- Sezon paketlerinde görsel parça haritası (`1 ✓`, `2 ✓`, `3 ✗`) ve tek tıkla "Tüm parça linklerini kopyala".
- ReleaseBB ve Knaben sonuçlarını kaynak bazlı gruplama; paylaşan sayısı, boyut ve tercih edilen sunucuya göre sıralama.
- Ara sayfa URL parametrelerinde açıkça yer alan güvenli `https://` hedeflerini (*Skip Redirect*) doğrudan açma.
- Aktif zincirde görülen yeni ara siteleri popup'ta tek tıkla ekleme önerisi.
- Açık / Koyu / Sistem tema, kaynak açma/kapama, isteğe bağlı tanılama modu ve yerel önbellek yönetimi içeren Ayarlar sayfası.
- Türkçe ve İngilizce (`chrome.i18n`) arayüz desteği.

Gizlilik: Analitik, izleyici ve veri satışı yoktur. Tüm ayarlar ve önbellek yalnızca cihazınızda saklanır.  
Güvenlik notu: İzrota CAPTCHA, Turnstile veya insan doğrulaması kapılarını otomatik çözmez veya atlatmaz.

### Detailed Description (EN)
İzrota is a lightweight Manifest V3 extension that reads release names on supported movie and TV show pages and lists alternative file, season part, and torrent links in structured in-page cards.

Key features:
- Movie and TV release matching with clear diff badges for alternative releases (resolution, codec, language, edition, etc.).
- Visual season pack part map (`1 ✓`, `2 ✓`, `3 ✗`) and one-click "Copy all part links".
- Source-grouped ReleaseBB and Knaben results with sorting by seeders, file size, and preferred hosts.
- Safe redirect target extraction (*Skip Redirect*) for explicit `https://` targets already present in query parameters.
- One-click popup suggestion to opt into newly encountered intermediary domains.
- Dedicated Options page with System/Light/Dark themes, source toggles, optional diagnostics mode, added-site management, and local cache controls.
- Bilingual UI (Turkish & English via `chrome.i18n`).

Privacy: Zero analytics, zero trackers, no data selling. All preferences and cache remain strictly on your device.  
Safety note: İzrota does not solve or bypass CAPTCHAs, Turnstile, or human verification checks.

---

## 2. Single Purpose Statement

> Helps users on supported movie and TV show pages locate matching alternative file/torrent links, track multi-part season archives, and safely manage their redirect workflow locally in the browser.

---

## 3. Permission Justifications

| Permission | Justification for reviewers |
| --- | --- |
| `storage` | Stores user preferences (theme, auto-scan, enabled sources, preferred hosts, diagnostics mode, opt-in blocked ad hosts) and a temporary local cache of resolved links and search results. |
| `activeTab` | Reads the currently active tab's URL when the user opens the popup to display page status and offer site-specific opt-in actions. |
| `scripting` | Registers and removes content scripts dynamically **only** on extra HTTPS origins that the user explicitly authorizes via the popup, and updates registered scripts on extension upgrade. |
| `tabs` | Tracks active redirect chains within opener/child tabs, safely follows explicit HTTPS redirect query parameters, optionally closes user-marked ad popup tabs spawned from an active chain, and supports user-invoked split view. |
| `host_permissions` | Allows fetching release search results from `search.rlsbb.to` / `post.rlsbb.to` / `rlsbb.to` / `api.knaben.org` and catalog metadata (IMDb/TMDb links) from `query.wikidata.org` / `api.tvmaze.com` with `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`. |
| `optional_host_permissions: https://*/*` | Never granted automatically. Used solely to request single-origin permission when the user explicitly clicks *"Enable on this site too"* on an additional mirror or intermediary domain. |

---

## 4. Data Usage Disclosure (Privacy Practices tab)

- **Are you collecting user data?** No data is collected or transmitted to the developer. Only search queries (movie title/year or show/episode) are sent directly to the user-enabled third-party lookup sources (ReleaseBB, Knaben, Wikidata, TVMaze).
- **Certifications:**
  - [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
  - [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
  - [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.
- **Privacy Policy URL:** `https://github.com/mburakharput/izrota/blob/main/PRIVACY.md`

---

## 5. Asset Checklist

- [x] Extension package: `izrota-extension.zip` (from GitHub Actions `CI & Package` artifact)
- [x] Store icon `128×128`: `icons/icon128.png`
- [x] Privacy Policy URL: `PRIVACY.md` pushed to `main`
- [ ] At least 1 screenshot (`1280×800` or `640×400`, PNG/JPEG) showing the popup, options page, and in-page results card
- [ ] Small promo tile (`440×280`, PNG/JPEG)
