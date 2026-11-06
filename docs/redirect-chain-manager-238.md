# İzrota 2.3.8 — Çok siteli Zincir Yöneticisi

## Hedef
PSA'da başlatılan yönlendirme zincirini desteklenen reklam siteleri ve *kaynak sekmenin açtığı* yeni sekmeler boyunca takip etmek; desteklenen sıradan devam/kaydırma aşamalarında yardımcının yeniden başlaması ve alan adı + aşama geçmişinin tek raporda tutulması.

## Tasarım
- `background.js`: `chrome.storage.session` içinde `chain-<tabId>` ile geçici işlem kaydı; `VISIT`, `CHAIN_STAGE`, `CHAIN_REPORT`, `FINISHED`.
- `tabs.onCreated`: `openerTabId` varsa taze ve tamamlanmamış zinciri sadece o sekmenin çocuğuna devret. Yanlışlıkla diğer etkin sekmelerle eşleştirme yapılmaz.
- `assistant.js`: yeni sitede otomatik başlar; görülen aşama değişimini `CHAIN_STAGE` ile bildirir; `Zincir raporu` düğmesi alan adı ve aşama kayıtlarını kopyalar.
- Yönlendirme URL'leri rapora girmez; alan adı, kayıt türü, aşama ve zaman damgası kullanılır. Kullanıcıyla ilişkili gizli belirteçler depoya eklenmez.
- Zincir zaman aşımı: son etkinlikten itibaren 20 dakika; en çok 48 olay; tamamlanmış oturum sonrası son rapor aynı sekmede görüntülenebilir.
- Aynı düğmenin yalnızca yeniden etkinleşmesi artık kendi başına yeni aşama sayılmaz. Açık aşama/progress/başlık değişimi veya gözlenen düğme kullanım döngüsüyle yeni adım değerlendirilir.

## Yerel simülasyonda doğrulanan akış
1. PSA `/goto/` → zincir başlangıcı.
2. `openerTabId` aracılığıyla yeni sekme → önceki zincir devri.
3. Jobzhub → bir aşama olayı.
4. Exeygo → yeni site.
5. Get-to.link → tamamlandı.
6. Tek zincir raporunda dört site ve aşama mevcut.
Sözdizimi kontrolü: `assistant.js`, `background.js`, `manifest.json` başarılı.

## Bilinen sınırlar
- Reklam sitesinin bilinmeyen özel düğme/JavaScript protokolü, CAPTCHA ve insan doğrulaması garantiyle geçilmez.
- Bazı açılan sekmelerde `openerTabId` olmayabilir (`noopener`, tarayıcı/site davranışı). Bu durumda ilişki tahmin edilmez; zincir o sekmede yeni başlayabilir.
- Site görünürlük veya odak gerektiriyorsa kullanıcı başka programda çalışırken sayacı durdurabilir. Bu çalışmada görünürlük/odak sahtelemesi yapılmaz.
- Açık kalan kaynak sekmede bağımsız başka bir zincir başlatılırsa eşzamanlı ve dallanan akışlar için ayrı bir tasarım gerekir.
- Kullanıcı izinli yeni alan adı eklense bile siteye özel geçiş otomasyonunun çalıştığı garanti edilmez.

## Chrome/Edge manuel kabul testleri
- [ ] Aynı sekmede 3–4 farklı reklam sitesinde otomatik devam.
- [ ] Aynı reklam sitesinde 4 aşama ve tekrar kullanılan Continue.
- [ ] Yeni sekmeye `target=_blank` ile açılan destekli reklam yönlendirmesi.
- [ ] İlgisiz sekmede açılan site başka zincire bağlanmıyor.
- [ ] `noopener` ile açılan yeni sekmede güvenli yeni zincir davranışı.
- [ ] CAPTCHA çıktığında otomasyon kullanıcıyı bekliyor.
- [ ] Sekme değişimlerinde site sayacının davranışı ayrıca tanılanıyor.
- [ ] Son Get-to.link bağlantı listesinde FINISHED ve tek zincir raporu.
- [ ] Eklenti duraklatıldığında otomatik tıklama yapılmıyor.
- [ ] 20 dakikalık süre aşımı ve sekme kapatma oturum temizliği.

PR taslak kalacak; gerçek Chrome/Edge uçtan uca testi tamamlanmadan “her siteyi başarıyla geçer” denmeyecek.
