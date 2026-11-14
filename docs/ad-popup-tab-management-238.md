# İzrota 2.3.8 — İstenmeyen reklam sekmelerini yönetme

## Amaç
PSA reklam zincirini bozmadan, kullanıcının reklam olarak işaretlediği **tam alan adlarından** etkin zincirin açtığı ek sekmeleri kapatmak.

## Davranış
1. Kullanıcı İzrota açılır menüsündeki **Reklam sekmelerini otomatik kapat** anahtarını açar (varsayılan: kapalı).
2. İstenmeyen reklam sekmesine geçtiğinde **Bu alan adını reklam olarak işaretle** düğmesiyle alan adını engelleme listesine alır.
3. Ardından desteklenen PSA yönlendirme sayfası bu tam alan adından yeni sekme açarsa ve `openerTabId` etkin bir zincir sekmesine bağlıysa İzrota bu ek sekmeyi kapatır.
4. Aynı site normal bir kullanıcı sekmesinde açıldıysa veya kullanıcı özelliği kapattıysa İzrota dokunmaz.
5. `manifest.json` içindeki destekli yönlendirme alan adları, kayıtlı dinamik yardımcılara izin verilmiş alan adları, PSA ve Get-to.link korumalıdır; kullanıcı bunları reklam listesine alamaz.
6. Ayarlar `chrome.storage.local` içinde yalnız tam alan adı (en çok 60) ve aç/kapat tercihi olarak saklanır. Reklam URL yolu, takip kodu ve çerezler bu listeye alınmaz.
7. Yeni açılan sekme adayları `chrome.storage.session` içinde kısa süreli saklanır; 2 dakika sonra artık otomatik kapatmaya aday değildir.

## Sınırlar
- `noopener` ile açılmış ve `openerTabId` taşımayan sekmeler **otomatik kapanmaz**.
- Yalnızca tanımlanmış reklam alan adları kapanır. İzrota bilinmeyen alan adını sırf yeni açıldığı için reklam olarak sınıflandırmaz.
- Site engelleyici algılama uyarısına neden olan reklam/anti-adblock sistemi aşılmaz; site bazında kullanıcı tercihi gerekir.
- Bu özellik reklam sitesinin sayaç veya odak koşullarını değiştirmez.
- `tabs` izni eklendi; yeni izin tarayıcı incelemesi ve kullanıcıya gösterilen izin metni açısından ayrıca gözden geçirilmeli.
- Geri alma: Ayarı kapatmak veya listeden alan adını kaldırmak.

## Kontrol listesi
- [x] JavaScript söz dizimi ve manifest ayrıştırma kontrolü
- [x] İzole simülasyonda, işaretlenen reklam alan adından PSA kaynaklı açılan sekme kapatılıyor
- [x] Desteklenen Exeygo yönlendirme alan adı engelleme listesine alınamıyor
- [x] İlgisiz kaynaktan açılan sekme korunuyor
- [x] Özellik kapalıyken işaretli alan adının sekmesi korunuyor
- [ ] Gerçek Chrome ve Edge kullanıcı testi
- [ ] Farklı yönlendirme adımlarında 3–4 ardışık popup testi
- [ ] Reklam sekmesinde işaretleme/kaldırma UI testi
- [ ] Chrome Web Store `tabs` izin incelemesi

Bu özellik güvenli kapatma filtresidir; **bütün reklamları engelleme veya bütün reklam sitelerini otomatik geçme garantisi değildir**.
