# İzrota 2.3.8 — Arka plan sayacı tanılama ve karar planı

## Amaç
PSA reklam zincirinde saat/sayaç beklemesinin Chrome/Edge arka plan zamanlayıcı sınırlamalarından mı, sayfanın görünürlük kontrolünden mi, yoksa odak/kullanıcı etkinliği kontrolünden mi kaynaklandığını ayırmak.

## Tamamlanan ilk aşama (bu PR)
- Mevcut 2.3.8 yardımcı paneline **Tanılamayı başlat / durdur** ve **Raporu kopyala** komutları.
- Açık kullanıcı eylemiyle en fazla 3 dakika / 180 örnek için yerel bellekten ölçüm.
- Her örnekte: geçen süre, `visibilityState`, `document.hasFocus()`, ölçülen timer aralığı, sayfada açıkça görülen Phase/Step numarası.
- Pencere `focus`, `blur`, belge `visibilitychange` olayları kaydedilir.
- Siteye ek istek yok, depoya veya buluta gönderim yok; URL, çerez, token ve sayfanın tam metni kaydedilmez.
- Gönderilecek rapor yalnız kullanıcı tıklayınca panoya kopyalanır; alan adı bulunur, URL yolu yoktur.
- DevTools/debugger izni eklenmedi. Site odak/görünürlüğü taklit edilmedi.

## Manuel deney tablosu
Aşağıdaki her deney için yeni tanılama başlat; test sonunda durdur ve raporu kopyala.
1. **Ön plan:** Reklam sekmesi aktif, 30 saniye ölç. Sitenin ekranındaki sayaç kaç saniye ilerledi? (rapora ayrıca not et)
2. **Başka sekme:** 30 saniye farklı sekmede çalış ve geri dön. Sayaç gerçekten ilerledi mi?
3. **Split View:** Reklam sekmesi solda, sağdaki sekmeye odaklan; 30 saniye ölç. Sayaç ilerledi mi?
4. **Windows uygulaması:** Reklam penceresini kapatmadan farklı uygulama (ör. Not Defteri) üzerinde 30 saniye çalış, geri dön. Sayaç ilerledi mi?
5. **Yeniden odaklanma:** Reklam sekmesini tekrar etkinleştir; sayaç kaldığı yerden devam ediyor mu?

## Başarı kriterleri
- Ölçüm, kullanıcının açık onayı olmadan başlamamalı.
- Tanılama kapatıldıktan sonra hiçbir yeni ölçüm eklenmemeli.
- Rapor kişisel URL, oturum, query parametresi veya çerez içermemeli.
- Arka plan tick aralıkları ile ekrandaki sayaç davranışı ayrı ayrı değerlendirilmelidir.
- Yeni özellik PR #7'de kalmalı; gerçek tarayıcı testleri bitmeden release/merge yapılmamalı.

## Bulgulara göre karar
- Tick gecikmesi büyüyorsa: tarayıcı throttling etkisi var. Site sayacının davranışı ayrıca test edilir.
- Tick düzenli fakat sayfa sayacı duruyorsa: odağa/görünürlüğe veya uygulama mantığına bağlı kesinti olası. Site kaynak kodu ve izinli test ortamı olmadan tek neden olarak ilan edilmez.
- Bütün koşullarda sayaç duruyorsa: "arka planda otomatik tamamlandı" özelliği vaat edilmez. Mevcut çok aşamalı yardımcı ve kullanıcı bildirimleri korunur.
- Kullanıcı tarafında CAPTCHA/insan doğrulamasını atlama, görünürlük sahteleme ve sunucu oturumu taklidi yapılmaz.

## Test durumu
Kaynak kontrolü uygulandı. Canlı Chrome/Edge testi kullanıcı ortamında bekliyor; GitHub Actions çalıştırılmadı.
