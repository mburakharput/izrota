<p align="center">
  <img src="icons/logo.svg" alt="İzrota Logo" width="96" height="96" />
</p>

<h1 align="center">İzrota</h1>

<p align="center">
  <strong>Bölümden bağlantıya. — Film ve dizi sayfalarında sürüm adını okuyarak alternatif dosya, sezon parçası ve torrent bağlantılarını arayan Microsoft Edge eklentisi.</strong>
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

## Öne Çıkan Özellikler

- **Film & Dizi Eşleştirme:** Film adı, yıl, kalite/sürüm veya dizi adı, sezon ve bölüm numarasına göre akıllı arama; alternatif eşleşmelerde net fark rozetleri (`çözünürlük`, `codec`, `dil`, `sürüm` vb.).
- **Sezon Paketi & Eksik Parça Takibi:** `Part 1 / Part 2` ve numaralı arşiv parçalarını gruplama, görsel parça haritası (`1 ✓`, `2 ✓`, `3 ✗`) ve tek tıkla **Tüm parça linklerini kopyala** düğmesi.
- **Kaynak Bazlı Gruplama & Sıralama:** ReleaseBB ve Knaben indekslerinden gelen magnet, `.torrent` ve dosya bağlantılarını site adına göre açılır/kapanır gruplarda listeleme; paylaşan sayısı, boyut ve tercih edilen sunuculara göre sıralama.
- **Güvenli Yönlendirme Yardımcısı:** Ara sayfa URL parametrelerinde açıkça gömülü `https://` hedeflerini (*Skip Redirect* mantığı) doğrudan açma, aktif zincirde karşılaşılan yeni ara siteler için popup'ta tek tıkla ekleme önerisi.
- **Ayarlar Sayfası & Çoklu Dil (`chrome.i18n`):** Tema (`Sistem / Açık / Koyu`), kaynak açma/kapama, tercih edilen dosya barındırıcılar, isteğe bağlı tanılama modu, eklenen site yönetimi ve yerel önbellek düzenleme; Türkçe ve İngilizce arayüz desteği.

> Not: İzrota insan doğrulamalarını (CAPTCHA, Turnstile vb.) otomatik çözmez veya atlatmaz; bu adımlarda kontrolü kullanıcıya bırakır.

---

## Kurulum (Microsoft Edge)

1. Bu depoyu indirin (`Code → Download ZIP`) ve bir klasöre çıkarın.
2. Edge adres çubuğuna `edge://extensions` yazın.
3. **Geliştirici modu (Developer mode)** seçeneğini açın.
4. **Paketlenmemiş öğe yükle (Load unpacked)** düğmesine tıklayıp içinde `manifest.json` bulunan klasörü seçin.
5. Açık olan sekmeleri yenileyin.

---

## Geliştirme ve Testler

Birim testleri (Node.js built-in test runner):

```bash
node --test tests/finder-core.test.js tests/redirect-extract.test.js
```

---

## Proje Yapısı

```text
izrota/
├── manifest.json          # Manifest V3 yapılandırması (TR/EN i18n, options_page)
├── config.js              # Ortak sabitler, tema, sürüm ve i18n yardımcıları
├── redirect-extract.js    # Güvenli hedef URL çıkarıcı (Skip Redirect)
├── background.js          # Arka plan service worker ve zincir yöneticisi
├── finder-core.js         # Arama, eşleştirme ve parça ayrıştırma çekirdeği
├── finder-background.js   # Çoklu kaynak sorgu yöneticisi ve session önbelleği
├── finder.js / ui.js      # Sayfa içi sonuç paneli, parça haritası ve arayüz
├── assistant.js           # Yönlendirme yardımcısı (HOST_RULES tablosu)
├── catalog-links.js       # Katalog ve harici bağlantı eşleştirme
├── popup.html / popup.js  # Eklenti açılır penceresi ve hızlı kontroller
├── options.html / .js     # Ayarlar sayfası
├── _locales/{tr,en}/      # Çoklu dil dosyaları
├── tests/                 # Birim testleri (node:test)
└── icons/                 # Logo ve simge dosyaları
```

---

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında lisanslanmıştır.
