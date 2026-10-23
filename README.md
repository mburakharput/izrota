<img src="icons/logo.svg" alt="İzrota logosu" width="80" height="80">

# İzrota

**Bölümden bağlantıya.**

İzrota, PSA film ve dizi sayfalarında seçtiğin sürümün adını okuyarak alternatif dosya ve torrent bağlantılarını arayan bir Microsoft Edge eklentisidir. Sonuçları indirme bağlantısının yanında gösterir.

**Güncel sürüm:** 2.3.0

Torrent sonuçları site adına göre ayrı, açılıp kapanan gruplarda gösterilir. Site adına tıklayarak o kaynaktan gelen sonuçları görebilirsin. Aynı torrent farklı sitelerde listeleniyorsa her sitenin grubunda yer alır.

## Özellikler

- **Film araması:** Film adı, yıl, kalite ve sürüm bilgileriyle eşleştirme.
- **Dizi araması:** Dizi adı, sezon ve bölüm numarasına göre arama.
- **Sezon paketleri:** Part 1 / Part 2 ve numaralı arşiv parçalarını tanıma, gruplama ve bulunamayan parça numaralarını gösterme.
- **Torrent seçenekleri:** Kaynakta bulunan magnet, `.torrent` ve torrent arama bağlantılarını ayrı etiketleme.
- **İki kaynak:** ReleaseBB’deki paylaşım bağlantıları ve Knaben’in farklı torrent indekslerinden topladığı kayıtlar.
- **Sonuç filtreleri:** Tümü, Dosya, Torrent ve Aracı seçenekleri.
- **İsteğe bağlı otomatik tarama:** Otomatik aramayı kapatıp düğmeyle elle başlatma.
- **Gizle / Göster:** Sonuçları yeni bir arama başlatmadan daraltıp açma.
- **Uyumlu görünüm:** Dar alanlara uyum, açık/koyu tema ve klavyeyle kullanım.
- **Yönlendirme yardımcısı:** Desteklenen sayfalarda mevcut hedef adresi bulma ve tanınan devam adımlarını takip etme.

## Kurulum

1. Bu depoyu indir: **Code → Download ZIP**.
2. ZIP dosyasını bir klasöre çıkar.
3. Edge adres çubuğuna `edge://extensions` yaz.
4. **Geliştirici modu** seçeneğini aç.
5. **Paketlenmemiş öğe yükle / Load unpacked** düğmesine bas.
6. İçinde `manifest.json` bulunan klasörü seç.
7. Önceden açık PSA sayfalarını yenile.

Eklenti şu anda yerel klasörden yüklenir. Yükledikten sonra bu klasörü aynı yerde tut.

## Kullanım

1. PSA üzerinde bir film veya dizi sayfası aç.
2. İstediğin bölümün, sezonun veya filmin kalite seçeneğini genişlet.
3. **Download**, **Download Part** veya **TORRENT** bağlantısının yanında İzrota kartı görünür.
4. Otomatik tarama açıksa arama başlar. Kapalıysa **Bağlantıları ara** düğmesine bas.
5. Sonuçları türüne göre süz ve istediğin bağlantıyı aç.

### Ayarlar

Edge’in eklentiler menüsünden **İzrota**’yı aç:

| Ayar | İşlev |
| --- | --- |
| Otomatik tarama | Yeni açılan sürümler için aramanın kendiliğinden başlamasını açar veya kapatır. Tercihin kaydedilir. |
| Duraklat / Etkinleştir | Asistanın çalışmasını genel olarak durdurur veya sürdürür. |
| Bu sitede de etkinleştir | Destek kapsamı dışındaki bir site için erişim isteyerek genel yönlendirme yardımcısını açar. Uyumluluk siteye bağlıdır. |
| Hatırlanan bağlantıları temizle | Cihazda saklanan yönlendirme eşleşmelerini temizler. |

Karttaki **Gizle / Göster** düğmesi, mevcut sayfada sonuçları daraltıp açar. Sayfa yenilenince kart yeniden oluşturulur; otomatik tarama tercihi korunur.

## Sonuçları nasıl okumalıyım?

- **Sürüm eşleşmesi**, dosya adından çıkarılan bilgilerin eşleştiğini belirtir. Dosya içeriği veya bağlantının çalışması doğrulanmış sayılmaz.
- **Alternatifler**, farklı kalite, grup, kurgu veya eksik dil bilgisi içerebilir.
- **Aracı bağlantılar**, ek reklam veya doğrulama isteyen bir sayfaya gidebilir.
- **Torrent araması**, bir arama sayfasına gider; doğrudan magnet veya `.torrent` bağlantısıyla aynı şey değildir.
- **Paylaşan sayısı**, torrent kaynağının bildirdiği değerdir; zamanla değişebilir.
- **Arşiv parçaları**, farklı yüklemeler arasında birbirini tamamlamayabilir. Aynı ad veya kesintisiz parça numaraları paket bütünlüğünü kanıtlamaz.

## Gizlilik ve izinler

Arama için film adı ve yılı veya dizi adı ve bölüm/sezon numarası **ReleaseBB** ve **Knaben** kaynaklarına gönderilir. Bu arama isteklerine tarayıcı oturum çerezleri eklenmez. Kaynakların kendi gizlilik politikaları geçerlidir.

Tercihler cihazda saklanır. Hatırlanan yönlendirme eşleşmeleri en fazla **7 gün / 200 kayıt** tutulur ve menüden temizlenebilir. Arama yanıtları kısa süreli olarak eklentinin belleğinde önbelleğe alınabilir.

Eklenti; ayarlar için depolama, seçili sekmede işlem yapmak için sekme ve betik erişimi, arama kaynakları için site erişimi kullanır. Ek site erişimi, **Bu sitede de etkinleştir** seçeneğiyle istenir.

## Güncelleme ve sorun giderme

Dosyaları güncelledikten sonra `edge://extensions` sayfasında İzrota kartındaki **Yenile ↻** düğmesine bas. Ardından açık PSA sayfasını da yenile.

- **Extension context invalidated:** Sayfada önceki eklenti sürümü kalmıştır. Sayfayı `Ctrl+Shift+R` ile yenile veya sekmeyi yeniden aç.
- **Sonuç bulunamadı:** Kaynak ilgili sürümü indekslememiş olabilir. Alternatifleri, **Kaynakta aç** veya **Web’de ara** bağlantılarını kontrol et.
- **Robot doğrulaması:** Doğrulamayı kendin tamamla. Bazı sitelerde bekleme veya ek adımlar gerekebilir.
- **Eklenti yüklenmiyor:** `manifest.json` dosyasının bulunduğu klasörü seç. Yedek klasörlerini eklenti klasörünün dışında tut.

Bir sorun bildirirken sayfa adresini, seçilen sürüm adını, İzrota sürümünü ve hata mesajını paylaş. Çerez veya hesap bilgisi ekleme.

## Sınırlar

Sonuçlar kaynakların erişilebilirliğine ve indeks kapsamına bağlıdır. Her film, bölüm, indirme servisi veya torrent için eşleşme bulunması garanti edilmez. Torrent uygulaması ve dosya indirmeleri kullanıcının seçimiyle başlatılır.
