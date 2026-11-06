# İzrota 2.3.8 — srnky.com sayfa içi reklam kapatma

## Kullanıcı gözlemi
Kullanıcı `srnky.com` için reklam engelleyici istisnası ekledikten sonra "Adblocker detected" uyarısı kayboldu. Aynı sayfada, "Get Premium VPN totally FREE / Unlock the web without limits" metinli, "Kapatmak" ve "Devam" düğmelerine sahip bir **sayfa içi reklam penceresi** görüldü. Bu bir tarayıcı sekmesi değildir; sekme kapatma filtresi işlemez.

## Uygulanan hedefli davranış
- Yalnızca `srnky.com` sayfasında, görünür bir "Kapatmak / Kapat / Close" düğmesinin kompakt bir üst öğesinde ilgili VPN reklam metni ve "Devam / Continue" metni bir aradaysa reklam kapatma düğmesine tıkla.
- Genel "Devam" düğmelerine dokunma; CAPTCHA ve asıl yönlendirme adımlarını değiştirme.
- Görünür sekme koşulu, en fazla 3 kapatma, kapatmalar arasında 1,8 saniye aralık.
- Reklam güvenle eşleşmezse hiçbir şeyi kapatma.
- `adBlockerWarning` hâlâ mevcut; engelleyici kontrolünü taklit ederek geçme yok.

## Sınırlar
- Reklam farklı bir iframe veya tarayıcı eklentisi tarafından sayfa DOM'u dışında oluşturulmuşsa içerik betiği düğmeye ulaşamayabilir.
- Metin, dil veya DOM yapısı değişirse eşleşme başarısız olabilir; yanlış kapatma riskini düşürmek için genel otomatik modal kapatma yapılmaz.
- Bu, *özellikle gözlenen reklam biçimi* için güvenli kapatma denemesidir, tüm reklamlarda garanti değildir.

## Statik ve izole testler
- [x] Kod sözdizimi kontrolü
- [x] Bilinen VPN reklamında yalnız "Kapatmak" düğmesine basıldı
- [x] Başka alan adında hiç tıklanmadı
- [x] Alakasız modal veya indirme paneline tıklanmadı
- [x] Sekme gizliyken tıklanmadı
- [x] "Devam" düğmesine tıklanmadı
- [ ] Chrome/Edge gerçek `srnky.com` reklam ekranında doğrulama

## İkinci kullanıcı testi sonrası düzeltme
- Kullanıcının ikinci ekran görüntüsünde İzrota paneli açıkken VPN reklamı kapanmadı; panel "Bu aşamadaki düğmeye basıldı; yeni aşama bekleniyor" diyordu. Önceki yardımcı üst sayfadaki düğmeyi bulamadığı için alttaki Continue ile karışma riski vardı.
- Yeniden düzenlenen algılayıcı, erişilebilir aynı-köken iframe'leri ve açık Shadow DOM köklerini tarar, yalnızca küçük VPN reklamındaki `Kapatmak` düğmesini seçer.
- Reklam görünüyorsa ancak güvenle kapatma düğmesi saptanamıyorsa o adımda alttaki normal Continue otomasyonu durdurulur.
- Kapalı Shadow DOM veya çapraz köken iframe için otomatik kapatma garantisi yoktur. Yeni izin veya erişim kontrolü aşma eklenmedi.
- Deneme işareti: `2.3.8-srnky-overlay2`. Ekrandaki İzrota panelinde bu metin görülmüyorsa eski kod yüklüdür.
- Statik JS sözdizimi ve izole ana belge / iframe / açık Shadow DOM testleri başarılı. Gerçek Chrome/Edge doğrulaması bekleniyor.
