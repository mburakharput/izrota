# İzrota — Gizlilik Politikası / Privacy Policy

**Son güncelleme / Last updated:** 2027-01-01  
**Sürüm / Version:** 2.4.0

---

## Türkçe

İzrota, kullanıcı gizliliğini önceliklendiren yerel-öncelikli (local-first) bir tarayıcı eklentisidir.

### 1. Toplanan ve Saklanan Veriler
- **Yerel ayarlar (`chrome.storage.local`):** Eklentinin açık/kapalı durumu, otomatik tarama tercihi, tema, arama kaynakları (`ReleaseBB` / `Knaben`), tercih edilen dosya barındırıcılar, tanılama modu, isteğe bağlı reklam sekmesi engelleme listesi ve hatırlanan yönlendirme bağlantıları (en fazla 7 gün, en fazla 200 kayıt).
- **Geçici oturum verileri (`chrome.storage.session`):** Aktif yönlendirme zinciri adımları, yeni algılanan ara alan adları ve 10 dakikalık kısa süreli arama önbelleği. Tarayıcı veya sekme kapatıldığında silinir.
- **Hiçbir veri geliştiriciye veya üçüncü taraf analitik servislerine gönderilmez.** İzrota'da reklam, izleyici (tracker), çerez profilleme veya telemetri yoktur.

### 2. Ağ İstekleri
Eklenti yalnızca kullanıcının etkinleştirdiği işlevler için doğrudan ilgili kaynaklara istek gönderir:
- **ReleaseBB (`search.rlsbb.to`, `post.rlsbb.to`, `rlsbb.to`)** ve **Knaben (`api.knaben.org`):** Kullanıcının açtığı veya elle arattığı film adı/yılı ya da dizi adı/bölüm numarası sorgusu gönderilir. İstekler `credentials: 'omit'` ve `referrerPolicy: 'no-referrer'` ile yapılır.
- **Wikidata (`query.wikidata.org`)** ve **TVMaze (`api.tvmaze.com`):** Katalog sayfalarında IMDb/TMDb bağlantılarını göstermek için başlık eşleştirme sorgusu gönderilir.

### 3. İzinler ve Güvenlik
- Ek alan adları (`optional_host_permissions: https://*/*`) yalnızca kullanıcının *"Bu sitede de etkinleştir"* düğmesine basıp tarayıcının izin penceresini onaylamasıyla ve yalnızca o tek alan adı için kullanılır.
- İzrota **kullanıcı verisi satmaz**, devretmez ve reklam amaçlı kullanmaz.
- İzrota insan doğrulamalarını (CAPTCHA, Cloudflare Turnstile vb.) otomatik çözmez veya atlatmaz.

### 4. Veri Silme
Ayarlar sayfasından veya eklenti penceresindeki **"Hatırlanan bağlantıları temizle"** düğmesinden tüm yerel önbelleği istediğiniz zaman silebilirsiniz. Eklentiyi kaldırdığınızda tüm yerel veriler tarayıcı tarafından otomatik silinir.

---

## English

İzrota is a local-first browser extension designed with user privacy in mind.

### 1. Data Stored Locally
- **Preferences and cache (`chrome.storage.local`):** Extension enabled state, auto-scan preference, theme, source toggles (`ReleaseBB` / `Knaben`), preferred file hosts, diagnostics mode toggle, optional user-marked ad domain list, and remembered redirect links (up to 7 days, capped at 200 entries).
- **Temporary session state (`chrome.storage.session`):** Active redirect-chain tracking, newly detected intermediary hostnames, and a 10-minute short-lived search cache. Cleared automatically when tabs or the browser close.
- **No data is sent to the developer or third-party analytics services.** İzrota contains no ads, trackers, profiling cookies, or telemetry.

### 2. Network Requests
Network requests are made strictly to power user-enabled features:
- **ReleaseBB (`search.rlsbb.to`, `post.rlsbb.to`, `rlsbb.to`)** and **Knaben (`api.knaben.org`):** Queries contain only the movie title/year or show title/episode number for the release opened or searched by the user. Requests use `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`.
- **Wikidata (`query.wikidata.org`)** and **TVMaze (`api.tvmaze.com`):** Title lookup queries used to attach IMDb/TMDb links on catalog pages.

### 3. Permissions & Safety
- Extra domains (`optional_host_permissions: https://*/*`) are requested **one origin at a time** only when the user explicitly clicks *"Enable on this site too"* and approves the browser permission prompt.
- İzrota **does not sell, transfer, or monetize user data**.
- İzrota does not solve or bypass CAPTCHAs, Cloudflare Turnstile, or other human verification checks.

### 4. Data Deletion
You can delete cached links individually or clear all remembered links at any time from the Options page or popup. Uninstalling the extension removes all locally stored data.

### Contact / İletişim
Repository & issues: https://github.com/mburakharput/izrota/issues
