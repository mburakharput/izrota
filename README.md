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

- **Film & Dizi Eşleştirme:** Film adı, yıl, kalite/sürüm veya dizi adı, sezon ve bölüm numarasına göre akıllı arama.
- **Sezon Paketi & Eksik Parça Takibi:** `Part 1 / Part 2` ve numaralı arşiv parçalarını gruplama, bulunamayan parça numaralarını ayrıca gösterme.
- **Kaynak Bazlı Gruplama:** ReleaseBB ve Knaben indekslerinden gelen magnet, `.torrent` ve dosya bağlantılarını site adına göre açılır/kapanır gruplarda listeleme.
- **Hızlı Filtreler & Kontrol:** Tümü, Dosya, Torrent ve Aracı filtreleri; isteğe bağlı otomatik taramayı kapatıp tek düğmeyle elle arama.
- **Uyumlu Arayüz:** Açık/koyu tema, dar alan uyumu, klavye kısayolları ve sonuçları gizle/göster desteği.

---

## Kurulum (Microsoft Edge)

1. Bu depoyu indirin (`Code → Download ZIP`) ve bir klasöre çıkarın.
2. Edge adres çubuğuna `edge://extensions` yazın.
3. **Geliştirici modu (Developer mode)** seçeneğini açın.
4. **Paketlenmemiş öğe yükle (Load unpacked)** düğmesine tıklayıp içinde `manifest.json` bulunan klasörü seçin.
5. Açık olan sekmeleri yenileyin.

---

## Proje Yapısı

```text
izrota/
├── manifest.json              # Manifest V3 yapılandırması
├── src/
│   ├── background.js          # Arka plan service worker
│   ├── finder-core.js         # Arama, eşleştirme ve parça ayrıştırma çekirdeği
│   ├── finder-background.js   # Çoklu kaynak sorgu yöneticisi
│   ├── finder.js / ui.js      # Sayfa içi sonuç paneli ve arayüz
│   ├── assistant.js           # Yönlendirme yardımcısı
│   ├── catalog-links.js       # Katalog ve harici bağlantı eşleştirme
│   ├── page-bridge.js         # Sayfa içi köprü betiği
│   └── popup.html / popup.js  # Eklenti açılır penceresi ve ayarlar
├── docs/                      # Belgeler ve README görselleri
└── icons/                     # Logo ve simge dosyaları
```

---

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında lisanslanmıştır.
