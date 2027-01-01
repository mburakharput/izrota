(() => {
  if (IzrotaConfig.isPsaHost(location.hostname) && /^\/(?:tv-show|movie|movies)\//.test(location.pathname)) return;
  if (globalThis.__psaAssistantV1) return;
  globalThis.__psaAssistantV1 = true;
  let enabled = false, ready = false, panel, statusText, toggle, hidden = false;
  let state = 'Sayfa inceleniyor…', navigating = false, completed = false;
  let lastAction = 0, actionCount = 0, started = Date.now(), pendingDestination = null;
  const clicked = new WeakMap();
  // A shortlink may reuse the exact same Continue button over several phases.
  // Track a stable phase signature and only allow one click per phase.
  let currentStage = '', stageNumber = 0, lastStageChange = Date.now();
  let pendingClick = null;
  // Hairmova can complete another countdown without changing its phase heading.
  // A completed wait cycle, not just the heading, unlocks the next Continue.
  let hairmovaClickCycle = 0;
  let chainHops = 0;
  function stageSignature() {
    const text = document.body?.innerText || '';
    const phase = text.match(/(?:phase|step|aşama)\s*(\d+)\s*(?:of|\/|\u002f|\/|-)\s*(\d+)/i);
    const challenge = /(?:verify you are human|captcha|robot doğrulama)/i.test(text);
    const heading = [...document.querySelectorAll('h1,h2,h3,[role="heading"]')]
      .map(e => normalize(e.textContent || '')).filter(Boolean).slice(0, 3).join('|').slice(0, 160);
    // A button becoming enabled is not a new redirect stage.
    return [location.href, phase ? phase[0].toLowerCase() : '',
      challenge ? 'challenge' : '', heading].join('::');
  }
  function advanceStage() {
    const signature = stageSignature();
    if (signature && signature !== currentStage) {
      currentStage = signature;
      stageNumber++;
      lastStageChange = Date.now();
      pendingClick = null;
      hairmovaScrolls = 0;
      hairmovaScrollRun = null;
      chrome.runtime.sendMessage({type: 'CHAIN_STAGE', stage: stageNumber})
        .then(result => { if (result?.hops) chainHops = result.hops; }).catch(() => {});
    }
  }
  let hairmovaScrolls = 0, lastHairmovaScroll = 0;
  const assistantVersion = IzrotaConfig.getVersion();
  const assistantBuild = `${assistantVersion}-lootlog-target21`;
  let diagnosticsMode = false;
  let themeMode = 'system';
  function applyDiagnosticsVisibility() {
    if (!panel?.shadowRoot) return;
    const root = panel.shadowRoot;
    root.querySelector('#diagnose').hidden = !diagnosticsMode;
    root.querySelector('#copy-diagnostics').hidden = !diagnosticsMode;
    root.querySelector('#chain-report').hidden = !diagnosticsMode;
    root.querySelector('#ad-inspect').hidden = !diagnosticsMode || location.hostname !== 'srnky.com';
    root.querySelector('#ad-inspect-copy').hidden = !diagnosticsMode || location.hostname !== 'srnky.com';
  }
  chrome.storage.local.get({diagnosticsMode: false, theme: 'system'}).then(s => {
    diagnosticsMode = s.diagnosticsMode === true;
    themeMode = IzrotaConfig.normalizeTheme(s.theme);
    IzrotaConfig.applyTheme(panel, themeMode);
    applyDiagnosticsVisibility();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.diagnosticsMode) {
      diagnosticsMode = changes.diagnosticsMode.newValue === true;
      applyDiagnosticsVisibility();
    }
    if (changes.theme) {
      themeMode = IzrotaConfig.normalizeTheme(changes.theme.newValue);
      IzrotaConfig.applyTheme(panel, themeMode);
    }
  });
  // Explicit, local-only diagnostic session. No URL, cookies, tokens, or page text.
  let diagnostics = null;
  const maxDiagnosticSamples = 180;
  function diagnosticSample(event = 'tick') {
    if (!diagnostics?.running) return;
    const now = performance.now();
    const elapsed = now - diagnostics.started;
    const previous = diagnostics.last;
    const stage = (document.body?.innerText || '').match(/(?:phase|step|aşama)\s*(\d+)\s*(?:of|\/)\s*(\d+)/i);
    const record = {
      t: Math.round(elapsed),
      event,
      visibility: document.visibilityState,
      focus: document.hasFocus(),
      gap: Math.round(now - previous),
      phase: stage ? stage[1] + '/' + stage[2] : null
    };
    diagnostics.samples.push(record);
    diagnostics.last = now;
    if (diagnostics.samples.length >= maxDiagnosticSamples || elapsed >= 180000) {
      diagnostics.running = false;
      clearInterval(diagnostics.timer);
      diagnostics.timer = null;
      const control = panel?.shadowRoot?.querySelector('#diagnose');
      if (control) control.textContent = 'Tanılamayı başlat';
      show('Tanılama tamamlandı. Raporu kopyala düğmesine bas.');
    }
  }
  function startDiagnostics() {
    if (diagnostics?.running) {
      clearInterval(diagnostics.timer);
      diagnostics.running = false;
      diagnostics.timer = null;
      show('Tanılama durduruldu. Raporu kopyalayabilirsin.');
      return;
    }
    diagnostics = {started: performance.now(), last: performance.now(), samples: [], running: true, timer: null};
    diagnostics.timer = setInterval(() => diagnosticSample('tick'), 1000);
    diagnosticSample('start');
    show('Tanılama çalışıyor: sekme ve pencere değişimlerini ölçüyor (en fazla 3 dakika).');
  }
  function diagnosticsReport() {
    if (!diagnostics) return 'Henüz tanılama başlatılmadı.';
    const list = diagnostics.samples;
    const ticks = list.filter(item => item.event === 'tick');
    const maxGap = ticks.reduce((max, item) => Math.max(max, item.gap), 0);
    const gapOver2s = ticks.filter(item => item.gap > 2000).length;
    return [`İzrota ${assistantVersion} — Arka Plan Tanılama`, 'Alan adı: ' + location.hostname,
      'Örnek: ' + list.length, 'Maksimum tick gecikmesi (ms): ' + maxGap,
      '2 saniyeyi aşan tick sayısı: ' + gapOver2s,
      'Not: Gerçek site sayacının durumu bu raporda otomatik ölçülmez.',
      'Kayıt biçimi: t(ms), olay, görünürlük, odak, gecikme(ms), aşama',
      ...list.map(x => [x.t,x.event,x.visibility,x.focus,x.gap,x.phase || '-'].join(' | '))
    ].join('\n');
  }
  const finalHost = IzrotaConfig.FINAL_HOST;
  // Structured host rule table: add new intermediary domains here in one place.
  const HOST_RULES = Object.freeze({
    'exeygo.com': {kind: 'short'},
    'exe.io': {kind: 'short'},
    'exe-links.com': {kind: 'short'},
    'uiil.ink': {kind: 'short'},
    'tpi.li': {kind: 'short'},
    'oii.la': {kind: 'short'},
    'fc.lc': {kind: 'short'},
    'fc-lc.xyz': {kind: 'short'},
    'jobzhub.store': {kind: 'short'},
    'mrproblogger.com': {kind: 'short'},
    'starkroboticsfrc.com': {kind: 'short'},
    'shrinkme.click': {kind: 'short'},
    'themezon.net': {kind: 'short'},
    'shrtslug.biz': {kind: 'short'},
    'digiztechno.com': {kind: 'short'},
    'tournguide.com': {kind: 'short'},
    'yrtourguide.com': {kind: 'short'},
    'techmize.net': {kind: 'short'},
    'technons.com': {kind: 'short'},
    'biovetro.net': {kind: 'short'},
    'dailyjobposting.xyz': {kind: 'short'},
    'clksz.com': {kind: 'short'},
    'oii.io': {kind: 'short'},
    'inshorturl.com': {kind: 'short'},
    'lootlog.online': {kind: 'short'}
  });
  const shortHosts = Object.keys(HOST_RULES);
  const downloadHosts = IzrotaConfig.FILE_HOSTS;
  const belongs = (host, base) => host === base || host.endsWith('.' + base);
  const isShort = () => shortHosts.some(host => belongs(location.hostname, host));
  function normalize(value) {
    return value.toLowerCase().replace(/(?:arrow_forward|arrow_right_alt|→|➜|»|›)/g, '').replace(/\s+/g, ' ').trim();
  }
  function visible(element) {
    if (!element || !element.getClientRects().length) return false;
    const style = getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) !== 0;
  }
  function usable(element) {
    return visible(element) && !element.disabled && element.getAttribute('aria-disabled') !== 'true' &&
      !element.matches('.disabled, [disabled]') && !element.closest('[inert]');
  }
  function safeUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value, location.href);
      if (url.protocol !== 'https:' || url.username || url.password || /[\u0000-\u001f]/.test(value)) return null;
      const current = new URL(location.href);
      url.hash = ''; current.hash = '';
      return url.href !== current.href ? url.href : null;
    } catch { return null; }
  }
  function decode(value) {
    if (!value || value.length > 16000) return null;
    try { return atob(value.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; }
  }
  function unwrapGo2(value) {
    let target = safeUrl(value);
    for (let depth = 0; target && depth < 8; depth++) {
      const url = new URL(target);
      if (url.hostname !== 'go2.pics' || url.pathname !== '/go2') return target;
      target = safeUrl(decode(url.searchParams.get('id')));
    }
    return null;
  }
  function show(message) {
    state = message;
    if (!document.body || hidden) return;
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'psa-link-assistant';
      panel.style.cssText = 'all:initial!important;position:fixed!important;bottom:12px!important;left:12px!important;width:340px!important;max-width:calc(100vw - 24px)!important;margin:0!important;z-index:2147483647!important;';
      const root = panel.attachShadow({mode: 'open'});
      IzrotaConfig.applyTheme(panel, themeMode);
      root.innerHTML = `<style>${IzrotaUI.css}:host{margin:0;font-size:13px}.brandbar{padding:14px 16px 10px}.brandmark{width:32px;height:32px}.brand strong{font-size:18px}.statusline{margin:0 16px 12px}.statusline p{font-size:12px;line-height:1.65}.panel-actions{display:flex;flex-wrap:wrap;gap:7px;padding:0 16px 14px}.panel-actions button{border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:8px;padding:7px 12px;font-size:12px;min-height:34px}.panel-actions button:first-child{background:var(--wash);color:var(--accent)}.panel-actions button:hover{border-color:var(--accent)}.panel-actions button[hidden]{display:none}</style><section class="shell"><header class="brandbar"><div class="brandmark">${IzrotaUI.logo}</div><div class="brand"><strong>İzrota</strong><div class="eyebrow">Bağlantı yardımcısı</div></div></header><div class="statusline"><span class="statusdot" aria-hidden="true"></span><p role="status" aria-live="polite"></p></div><div class="panel-actions"><button id="toggle" type="button"></button><button id="split-work" type="button">Yan yana çalış</button><button id="diagnose" type="button">Tanılamayı başlat</button><button id="copy-diagnostics" type="button">Raporu kopyala</button><button id="chain-report" type="button">Zincir raporu</button><button id="ad-inspect" type="button">Reklamı tanıla</button><button id="ad-inspect-copy" type="button">İnceleme raporunu kopyala</button><button id="hide" type="button">Gizle</button></div></section>`;

      statusText = root.querySelector('p');
      toggle = root.querySelector('#toggle');
      toggle.addEventListener('click', () => chrome.storage.local.set({enabled: !enabled}));
      root.querySelector('#split-work').addEventListener('click', async () => {
        const button = root.querySelector('#split-work');
        button.disabled = true;
        try {
          const result = await chrome.runtime.sendMessage({type: 'SPLIT_WORK'});
          show(result?.ok ? 'Reklam sayfası görünür kalırken diğer tarafta çalışabilirsin.' :
            'Yan yana görünüm açılamadı: ' + (result?.error || 'Bu tarayıcı desteklemiyor.'));
        } catch {
          show('Yan yana görünüm açılamadı. Tarayıcının Bölünmüş görünüm seçeneğini deneyebilirsin.');
        } finally { button.disabled = false; }
      });
      root.querySelector('#diagnose').addEventListener('click', () => {
        startDiagnostics();
        root.querySelector('#diagnose').textContent = diagnostics?.running ? 'Tanılamayı durdur' : 'Tanılamayı başlat';
      });
      root.querySelector('#chain-report').addEventListener('click', async () => {
        try {
          const report = await chrome.runtime.sendMessage({type: 'CHAIN_REPORT'});
          const lines = [`İzrota ${assistantVersion} — Reklam zinciri`];
          for (const [i, event] of (report?.events || []).entries()) {
            const action = event.kind === 'visit' ? 'Site' :
              event.kind === 'completed' ? 'Bağlantılar hazır' : 'Aşama';
            lines.push(`${i + 1}. ${action}: ${event.host}${event.stage == null ? '' : ' / ' + event.stage}`);
          }
          if (lines.length === 1) lines.push('Henüz zincir kaydı yok.');
          await navigator.clipboard.writeText(lines.join('\n'));
          show('Zincir raporu panoya kopyalandı. Alan adları ve aşamalar kaydedildi.');
        } catch {
          show('Zincir raporu kopyalanamadı. Tarayıcı panoya yazmayı engellemiş olabilir.');
        }
      });
      root.querySelector('#copy-diagnostics').addEventListener('click', async () => {
        const report = diagnosticsReport();
        try {
          await navigator.clipboard.writeText(report);
          show('Tanılama raporu panoya kopyalandı. İstersen sohbetimize yapıştırabilirsin.');
        } catch {
          const field = document.createElement('textarea');
          field.value = report;
          field.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
          document.body.appendChild(field);
          field.select();
          const copied = document.execCommand('copy');
          field.remove();
          show(copied ? 'Tanılama raporu panoya kopyalandı.' : 'Kopyalama engellendi; tarayıcı izinlerini kontrol et.');
        }
      });
      applyDiagnosticsVisibility();
      root.querySelector('#ad-inspect').addEventListener('click', startSrnkyInspection);
      root.querySelector('#ad-inspect-copy').addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(srnkyInspectionReport);
          show('Reklam inceleme raporu panoya kopyalandı.');
        } catch {
          show('Kopyalama engellendi. Konsol üzerinden paylaşmak yerine tarayıcı izinlerini kontrol et.');
        }
      });
      root.querySelector('#hide').addEventListener('click', () => { hidden = true; panel.remove(); });
      document.body.append(panel);
    }
    statusText.textContent = (['product.hairmova.com', 'premium.hairmova.com', 'srnky.com', 'clksz.com', 'get-to.link'].includes(location.hostname) ? `[${assistantBuild}] ` : '') + (chainHops > 1 ? `[Zincir ${chainHops}. site] ` : '') + message;
    toggle.textContent = enabled ? 'Duraklat' : 'Sürdür';
  }
  function go(value, reason) {
    const target = unwrapGo2(value);
    if (!enabled || navigating || completed || !target) return false;
    navigating = true;
    show(reason || 'Hedef adres bulundu, açılıyor…');
    location.assign(target);
    return true;
  }
  function finalLinks() {
    if (location.hostname !== finalHost) return false;
    const hosts = new Set();
    for (const link of document.querySelectorAll('a[href]')) {
      try {
        const host = new URL(link.href).hostname;
        for (const base of downloadHosts) {
          if (belongs(host, base) || normalize(link.textContent) === base) hosts.add(base);
        }
      } catch {}
    }
    return hosts.size >= 2;
  }
  function externalVerificationGate() {
    if (location.hostname !== 'get-to.link' || !location.pathname.startsWith('/safegate')) return false;
    const text = (document.body?.innerText || '').slice(0, 12000);
    if (!/suspicious activity detected|to verify you.re human|solve the captcha/i.test(text)) return false;
    show('Get-to.link insan doğrulaması istiyor. İzrota burada durdu; dış bağlantılara otomatik gitmez, kod kopyalamaz veya doğrulamayı onaylamaz. Yalnız güvendiğin doğrulamaları kendin değerlendir.');
    return true;
  }
  function challengePending() {
    const tokens = [...document.querySelectorAll('[name="cf-turnstile-response"], [name="g-recaptcha-response"], [name="h-captcha-response"]')];
    if (tokens.some(element => element.value?.trim())) return false;
    if (tokens.length || document.querySelector('#challenge-running, #challenge-stage, form#challenge-form')) return true;
    const text = document.body?.innerText || '';
    return /(?:just a moment|bir dakika lütfen)/i.test(document.title) ||
      /(?:güvenlik doğrulaması yapılıyor|verify you are human|verifying you are human)/i.test(text) ||
      [...document.querySelectorAll('iframe[src]')].some(element => visible(element) && /challenges\.cloudflare\.com|recaptcha|hcaptcha/.test(element.src));
  }
  // A scroll instruction can remain behind the viewport while the next
  // countdown is being unlocked. Keep a bounded search active until the UI
  // actually changes, rather than stopping after four arbitrary scrolls.
  let hairmovaScrollRun = null;
  let hairmovaAdGateSeen = false;
  const HAIRMOVA_RETRY_KEY = 'izrota:hairmova:ad-gate-retry:v1';
  let hairmovaReloadScheduled = false;
  function retryHairmovaAdGateOnce() {
    // sessionStorage belongs to this tab/origin: survives reload but not a new browser session.
    // Never send this state to GitHub, remote services or chrome.storage.sync.
    let record;
    try {
      record = JSON.parse(sessionStorage.getItem(HAIRMOVA_RETRY_KEY) || 'null');
      if (!record || !Number.isFinite(record.time) ||
          Date.now() - record.time > 20 * 60 * 1000) {
        record = null;
      }
    } catch { record = null; }
    if (record?.attempts >= 1) {
      show('Reklam ziyareti koşulu yeniden çıktı. Otomatik yenileme sınırına ulaşıldı; tekrar denemiyorum.');
      return;
    }
    if (hairmovaReloadScheduled) return;
    try {
      sessionStorage.setItem(HAIRMOVA_RETRY_KEY,
        JSON.stringify({time: Date.now(), attempts: 1}));
    } catch {
      show('Yenileme geçmişi saklanamadı; sonsuz döngü riskine karşı otomatik yenilemiyorum.');
      return;
    }
    hairmovaReloadScheduled = true;
    show('Reklam ziyareti isteyen aşama görüldü. Bir kez yenilenip işlem baştan denenecek.');
    setTimeout(() => {
      if (enabled && !completed && location.hostname.endsWith('.hairmova.com')) {
        location.reload();
      } else {
        hairmovaReloadScheduled = false;
      }
    }, 1400);
  }
  function hairmovaScrollStep() {
    if (!['product.hairmova.com', 'premium.hairmova.com'].includes(location.hostname)) return false;
    // Some later Hairmova phases require a real advertising visit in a new
    // tab. Do not open/click the ad automatically or pretend the visit occurred.
    // Keep monitoring; when the site's prompt disappears, resume normal steps.
    const adVisitPrompt = [...document.querySelectorAll('div, p, span, strong, small, h2, h3, h4')]
      .filter(el => visible(el))
      .map(el => (el.innerText || '').replace(/\s+/g, ' ').trim())
      .find(text => text.length > 10 && text.length < 240 &&
        /open an ad in a new tab/i.test(text) &&
        /keep it open for\s*\d+\s*seconds?/i.test(text));
    if (adVisitPrompt) {
      if (!hairmovaAdGateSeen) {
        hairmovaAdGateSeen = true;
        if (pendingClick?.hairmova === true) {
          hairmovaClickCycle++;
          pendingClick = null;
        }
      }
      hairmovaScrollRun = null;
      hairmovaScrolls = 0;
      retryHairmovaAdGateOnce();
      return true;
    }
    hairmovaAdGateSeen = false;
    const inViewport = el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
    };
    const textNodes = [...document.querySelectorAll('div, p, span, strong, small, h3, h4')];
    const shortText = el => (el.innerText || '').replace(/\s+/g, ' ').trim();
    const foreground = el => visible(el) && el.getBoundingClientRect().bottom >= -40;
    // Countdown is a distinct state. It must win over old Continue / scroll
    // controls, even when the next timer is initially below the viewport.
    const waiting = textNodes.filter(el => {
      if (!foreground(el)) return false;
      const text = shortText(el);
      return text.length < 250 && /(?:please wait while your code is being prepared|ready in\s*\d+\s*seconds?|code is being prepared)/i.test(text);
    }).sort((a, b) => {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return Math.max(0, ra.top) - Math.max(0, rb.top) || ra.height - rb.height;
    })[0];
    if (waiting) {
      hairmovaScrollRun = null;
      hairmovaScrolls = 0;
      const rect = waiting.getBoundingClientRect();
      if (document.visibilityState === 'visible' && rect.top >= innerHeight) {
        waiting.scrollIntoView({block: 'center', behavior: 'instant'});
      }
      // A new visible waiting state is proof that the previous click advanced.
      // Do not release the lock immediately after a click while stale UI persists.
      if (pendingClick && Date.now() - pendingClick.time >= 1100 &&
          pendingClick.hairmova === true && !pendingClick.waitObserved) {
        hairmovaClickCycle++;
        pendingClick = null;
      }
      const countdown = shortText(waiting).match(/ready in\s*(\d+)\s*seconds?/i);
      show(countdown ? 'Yeni sayaç bulundu, bekleniyor: ' + countdown[1] + ' sn.' :
        'Sayaç hazırlanıyor; lütfen bekle. Kaydırma durduruldu.');
      return true;
    }
    const buttons = [...document.querySelectorAll('button, input[type="button"], input[type="submit"], a[href], [role="button"]')]
      .filter(el => usable(el) && normalize(el.textContent || el.value || '') === 'continue' &&
        el.getBoundingClientRect().bottom >= -40);
    if (buttons.length === 1) {
      hairmovaScrollRun = null;
      hairmovaScrolls = 0;
      const button = buttons[0];
      if (document.visibilityState !== 'visible') {
        show('Continue hazır; sekme görünür olduğunda işlenecek.');
        return true;
      }
      if (!inViewport(button)) {
        button.scrollIntoView({block: 'center', behavior: 'instant'});
        show('Hazır Continue düğmesine gidiliyor…');
        return true;
      }
      if (Date.now() - lastAction >= 900) click(button);
      return true;
    }
    if (buttons.length > 1) {
      show('Birden fazla Continue düğmesi var; yanlış işlem yapmamak için durdum.');
      return true;
    }
    const instruction = textNodes.find(el => foreground(el) &&
      /^(?:scroll\s+down\s+to\s+continue\s*[↓⇩]?|aşağı\s+kaydır(?:arak)?\s+devam\s+et)$/i.test(shortText(el)));
    if (!instruction && !hairmovaScrollRun) return false;
    const phase = (document.body?.innerText || '').match(/(?:phase|step)\s*(\d+)\s*(?:of|\/)\s*(\d+)/i);
    const phaseKey = phase ? phase[1] + '/' + phase[2] : '';
    if (!hairmovaScrollRun) {
      hairmovaScrollRun = {started: Date.now(), phaseKey, scrollCount: 0};
    } else if (phaseKey && hairmovaScrollRun.phaseKey &&
               phaseKey !== hairmovaScrollRun.phaseKey) {
      hairmovaScrollRun = null;
      hairmovaScrolls = 0;
      show('Yeni aşama başladı; sayaç bekleniyor.');
      return true;
    }
    if (document.visibilityState !== 'visible') {
      show('Kaydırma bekliyor; sekme arka planda.');
      return true;
    }
    const root = document.scrollingElement || document.documentElement;
    const now = Date.now();
    if (now - lastHairmovaScroll < 400) return true;
    if (hairmovaScrollRun.scrollCount >= 36 || now - hairmovaScrollRun.started > 35000) {
      show('Sonraki sayaç bulunamadı; güvenlik sınırında duruldu.');
      return true;
    }
    const next = Math.min(root.scrollHeight - root.clientHeight,
      root.scrollTop + Math.max(420, Math.round(innerHeight * 0.85)));
    if (next <= root.scrollTop + 5) {
      show('Sayfanın sonuna ulaşıldı; yeni sayaç veya Continue bekleniyor.');
      return true;
    }
    window.scrollTo({top: next, behavior: 'instant'});
    hairmovaScrollRun.scrollCount++;
    hairmovaScrolls = hairmovaScrollRun.scrollCount;
    lastHairmovaScroll = now;
    show('Bir sonraki sayaç aranıyor… (' + hairmovaScrolls + '/36)');
    return true;
  }
  let srnkyAdDismissals = 0, lastSrnkyAdDismissal = 0;
  function srnkyAdRoots() {
    const roots = [document];
    const seen = new Set(roots);
    // Only accessible frames/open shadow roots. Never inject into unknown origins.
    for (let i = 0; i < roots.length && roots.length < 80; i++) {
      const root = roots[i];
      try {
        for (const element of root.querySelectorAll('*')) {
          if (element.shadowRoot && !seen.has(element.shadowRoot)) {
            seen.add(element.shadowRoot);
            roots.push(element.shadowRoot);
          }
          if (element.tagName === 'IFRAME') {
            try {
              const frame = element.contentDocument;
              if (frame?.body && !seen.has(frame)) {
                seen.add(frame);
                roots.push(frame);
              }
            } catch { /* cross-origin iframe: no access */ }
          }
        }
      } catch { /* detached frame: ignored */ }
    }
    return roots;
  }
  function isSrnkyPromo(text) {
    return /get premium vpn/i.test(text) && /unlock the web without limits/i.test(text);
  }
  function dismissSrnkyAdOverlay() {
    if (location.hostname !== 'srnky.com') return false;
    const roots = srnkyAdRoots();
    const candidates = [];
    let promoVisible = false;
    for (const root of roots) {
      let buttons = [];
      try {
        buttons = [...root.querySelectorAll('button, [role="button"], input[type="button"]')];
      } catch { continue; }
      for (const button of buttons) {
        if (!visible(button)) continue;
        const label = normalize(button.textContent || button.value || '');
        if (!/^(?:kapatmak|kapat|close)$/.test(label)) continue;
        let parent = button.parentElement;
        for (let depth = 0; parent && depth < 8; depth++, parent = parent.parentElement) {
          const text = (parent.innerText || parent.textContent || '').replace(/\s+/g, ' ').trim();
          if (text.length > 700) break;
          const rect = parent.getBoundingClientRect();
          if (isSrnkyPromo(text) && /(?:^|\s)(?:devam|continue)(?:\s|$)/i.test(text) &&
              rect.width >= 180 && rect.width <= 680 &&
              rect.height >= 70 && rect.height <= 500) {
            candidates.push(button);
            promoVisible = true;
            break;
          }
        }
      }
      // An inline advertisement with no accessible close button should block
      // unrelated automatic Continue clicks behind the advert.
      if (root !== document) {
        const body = root.body || root.host;
        if (body && visible(body) && isSrnkyPromo((body.innerText || body.textContent || '').slice(0, 1800))) {
          promoVisible = true;
        }
      }
    }
    const mainText = (document.body?.innerText || '').slice(0, 15000);
    if (isSrnkyPromo(mainText)) promoVisible = true;
    if (candidates.length === 1 && document.visibilityState === 'visible' &&
        srnkyAdDismissals < 3 && Date.now() - lastSrnkyAdDismissal >= 1800) {
      srnkyAdDismissals++;
      lastSrnkyAdDismissal = Date.now();
      show('VPN reklamının Kapatmak düğmesine basılıyor.');
      candidates[0].click();
      return true;
    }
    if (promoVisible) {
      show('VPN reklamı açık; kapatma düğmesi henüz bulunamadı. Reklamın arkasındaki Devam düğmesine basılmıyor.');
      return true;
    }
    return false;
  }
  // Explicit diagnostic of which DOM surface owns the advertisement close control.
  // It never stores paths, query strings, cookies, element attributes or page text.
  let srnkyInspection = null;
  let srnkyInspectionReport = 'Henüz reklam tanılaması yapılmadı.';
  function countAdSurfaces() {
    let frames = 0, inaccessibleFrames = 0, openShadows = 0, closes = 0, promoText = false;
    try {
      const roots = [document];
      const seen = new Set(roots);
      for (let i = 0; i < roots.length && roots.length < 60; i++) {
        const root = roots[i];
        let elements = [];
        try { elements = [...root.querySelectorAll('*')]; } catch { continue; }
        for (const el of elements) {
          if (el.shadowRoot && !seen.has(el.shadowRoot)) {
            seen.add(el.shadowRoot); openShadows++; roots.push(el.shadowRoot);
          }
          if (el.tagName === 'IFRAME') {
            frames++;
            try {
              const content = el.contentDocument;
              if (content?.body && !seen.has(content)) {
                seen.add(content); roots.push(content);
              } else inaccessibleFrames++;
            } catch { inaccessibleFrames++; }
          }
          if (/^(?:button|input)$/i.test(el.tagName || '') ||
              el.getAttribute?.('role') === 'button') {
            if (/^(?:kapatmak|kapat|close)$/i.test((el.textContent || el.value || '').trim())) closes++;
          }
        }
        const node = root.body || root.host;
        if (node && isSrnkyPromo((node.innerText || '').slice(0, 8000))) promoText = true;
      }
    } catch {}
    return {frames, inaccessibleFrames, openShadows, closes, promoText};
  }
  function finishSrnkyInspection(clickedEvent, reason) {
    const session = srnkyInspection;
    if (!session) return;
    srnkyInspection = null;
    document.removeEventListener('click', session.listener, true);
    clearTimeout(session.timer);
    const surfaces = countAdSurfaces();
    let selection = 'tıklama yakalanmadı';
    if (clickedEvent) {
      const path = clickedEvent.composedPath?.() || [];
      const target = path.find(x => x?.nodeType === 1);
      let rootType = 'belirsiz';
      try {
        const root = target?.getRootNode?.();
        rootType = root === document ? 'ana belge' :
          root?.nodeType === 11 ? 'shadow kökü' : 'başka belge';
      } catch {}
      selection = [rootType, 'hedef=' + (target?.tagName || 'bilinmiyor'),
        'yol=' + path.filter(x => x?.tagName).slice(0, 5).map(x => x.tagName).join('>')].join('; ');
    }
    srnkyInspectionReport = [
      `İzrota ${assistantVersion} — srnky reklam tanılama`,
      'Durum: ' + reason,
      'Seçim: ' + selection,
      'Iframe sayısı: ' + surfaces.frames,
      'Erişilemeyen iframe: ' + surfaces.inaccessibleFrames,
      'Açık shadow kökü: ' + surfaces.openShadows,
      'Bulunan kapatma düğmesi: ' + surfaces.closes,
      'Tanıdık VPN reklam metni: ' + (surfaces.promoText ? 'evet' : 'hayır'),
      'Not: Bu rapor sitenin tam URL adresini, çerezleri ve tıklanan metni içermez.'
    ].join('\n');
    show('Reklam incelemesi tamamlandı. "İnceleme raporunu kopyala" düğmesine bas.');
  }
  function startSrnkyInspection() {
    if (location.hostname !== 'srnky.com') {
      show('Bu reklam incelemesi yalnız srnky.com için kullanılabilir.');
      return;
    }
    if (srnkyInspection) {
      finishSrnkyInspection(null, 'iptal');
      return;
    }
    // One explicit click selection is captured and cancelled so it cannot open an ad.
    const listener = event => {
      if (event.composedPath?.().includes(panel)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finishSrnkyInspection(event, 'sayfa tıklaması yakalandı');
    };
    const timer = setTimeout(() => finishSrnkyInspection(null,
      '15 saniyede sayfa tıklaması yakalanmadı'), 15000);
    srnkyInspection = {listener, timer};
    document.addEventListener('click', listener, true);
    show('Reklamın Kapatmak düğmesine bir kez tıkla. Bu tıklama yalnız inceleme için yakalanıp engellenecek.');
  }
  function adBlockerWarning() {
    // Detect the *visible interstitial*, not merely a matching phrase anywhere
    // in the article body. Do not click "I've disabled it" or forge site state.
    const warning = /^(?:adblocker|ad blocker)\s+detected$/i;
    const controls = /^(?:i(?:'|’)?ve disabled it|reload page|disable adblocker|yeniden yükle)$/i;
    const headings = [...document.querySelectorAll('h1, h2, h3, h4, [role="heading"], strong, b')]
      .filter(element => visible(element) &&
        warning.test((element.textContent || '').replace(/\s+/g, ' ').trim()));
    for (const heading of headings) {
      let node = heading;
      for (let depth = 0; node && depth < 7; depth++, node = node.parentElement) {
        const rect = node.getBoundingClientRect();
        if (rect.width < 220 || rect.width > 900 || rect.height < 120 || rect.height > 850) continue;
        const text = (node.innerText || node.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 3500);
        if (!/disable your adblocker|disable your ad blocker|adblocker detected/i.test(text)) continue;
        const buttons = [...node.querySelectorAll('button, [role="button"], a, input[type="button"]')]
          .filter(element => visible(element) &&
            controls.test((element.textContent || element.value || '').replace(/\s+/g, ' ').trim()));
        if (!buttons.length) continue;
        show('Reklam engelleyici uyarısı yönlendirmeyi durduruyor. Bu site için tarayıcı koruma istisnanı kontrol et ve sayfayı yenile. İzrota doğrulamayı senin yerine onaylamayacak.');
        return true;
      }
    }
    return false;
  }
  function directDestination() {
    const host = location.hostname;
    if (host === 'go2.pics' && location.pathname === '/go2') {
      return safeUrl(decode(new URL(location.href).searchParams.get('id')));
    }
    if (belongs(host, 'ravellawfirm.com')) {
      for (const island of document.querySelectorAll('astro-island[props]')) {
        try {
          const entry = JSON.parse(island.getAttribute('props')).finalDestination;
          const value = Array.isArray(entry) ? entry[1] : entry;
          if (safeUrl(value)) return value;
        } catch {}
      }
    }
    // Only named destination fields are used. Arbitrary base64 strings may be advertisements.
    for (const element of document.querySelectorAll('[data-final-destination], [data-final-url], input[name="finalDestination"]')) {
      const value = element.dataset.finalDestination || element.dataset.finalUrl || element.value;
      if (safeUrl(value)) return value;
    }
    if (isShort()) {
      const links = [...document.querySelectorAll('a[href]')].filter(element => {
        try { return new URL(element.href).hostname === finalHost; } catch { return false; }
      });
      const targets = [...new Set(links.map(link => link.href))];
      if (targets.length === 1) return targets[0];
    }
    return null;
  }
  function lootlogVerificationStep() {
    if (!belongs(location.hostname, 'lootlog.online')) return false;
    const text = (document.body?.innerText || '').slice(0, 6000);
    const stepMatch = text.match(/\bstep\s+([1-4])\s+(?:of|\/)\s*4\b/i);
    const step = stepMatch ? Number(stepMatch[1]) : 0;
    const instruction = /click\s+(?:the\s+)?verify\s+button\s+first/i.test(text);
    const controls = [...document.querySelectorAll('button, input[type="button"], input[type="submit"], [role="button"]')]
      .filter(element => usable(element) &&
        /^verify$/i.test((element.textContent || element.value || '').replace(/\s+/g, ' ').trim()));
    const reading = [...document.querySelectorAll('button, input[type="button"], input[type="submit"], [role="button"]')]
      .filter(element => usable(element) && /^verify reading$/i.test(
        (element.textContent || element.value || '').replace(/\s+/g, ' ').trim()));
    const readingPrompt = /continue reading/i.test(text) &&
      /click to verify you(?:'|’)?re reading this article/i.test(text);
    // The action can be nested inside a card (and its parent can repeat its
    // text). Select by the nearest visible "Go to the next article" card,
    // rather than requiring the entire page to have exactly one matching item.
    const nextArticlePrompt = /go to the next article/i.test(text);
    // Text can live in a child span/svg label while its parent handles clicks.
    // Resolve the nearest real interactive ancestor and deduplicate it.
    const isContinueReading = value => /^continue\s+reading(?:\s*[→➜»›])?$/i.test(
      (value || '').replace(/\s+/g, ' ').trim());
    const clickable = 'a[href], button, input[type="button"], input[type="submit"], [role="button"], [onclick]';
    const matches = new Set();
    for (const element of document.querySelectorAll(clickable)) {
      const label = element.getAttribute('aria-label') || element.innerText ||
        element.textContent || element.value || '';
      if (usable(element) && isContinueReading(label)) matches.add(element);
    }
    const textLabels = [...document.querySelectorAll('span, strong, b, em, small, div')];
    for (const labelNode of textLabels) {
      if (!isContinueReading(labelNode.innerText || labelNode.textContent || '')) continue;
      const target = labelNode.closest(clickable);
      if (target && usable(target)) matches.add(target);
    }
    const readingActions = [...matches];
    const actionCard = element => {
      let parent = element.parentElement;
      for (let depth = 0; parent && depth < 7; depth++, parent = parent.parentElement) {
        const cardText = (parent.innerText || '').slice(0, 2200);
        if (/go to the next article/i.test(cardText)) return parent;
      }
      return null;
    };
    const withinCard = readingActions.filter(element => actionCard(element));
    const nextArticle = withinCard.length ? withinCard : readingActions;
    if (step && nextArticle.length === 1 && !challengePending()) {
      const candidate = nextArticle[0];
      if (candidate.tagName === 'A' && !safeUrl(candidate.getAttribute('href') || '')) {
        show('Lootlog sonraki makale bağlantısı güvenli bir HTTPS adresi değil; otomatik açılmıyor.');
        return true;
      }
      if (document.visibilityState !== 'visible') {
        show('Sonraki makale hazır; sekme görünür olduğunda devam edilecek.');
        return true;
      }
      if (pendingClick?.stage === currentStage && pendingClick.element !== candidate &&
          /^verify reading\|/.test(clicked.get(pendingClick.element)?.signature || '') &&
          Date.now() - pendingClick.time >= 1200) {
        pendingClick = null;
      }
      if (Date.now() - lastAction >= 1200) click(candidate);
      return true;
    }
    if (step && (nextArticlePrompt || nextArticle.length > 0)) {
      if (challengePending()) {
        show('Lootlog insan doğrulaması bulundu; otomatik tıklama durduruldu.');
        return true;
      }
      const count = nextArticle.length;
      show('Lootlog Continue reading: ' + count +
        ' tıklanabilir aday bulundu (toplam etiket: ' +
        textLabels.filter(el => isContinueReading(el.innerText || el.textContent || '')).length +
        '). Tek hedef bulunamazsa otomatik işlem yapılmaz.');
      return true;
    }
    // Within any step, Verify changes to Verify reading without changing the step number.
    // Treat a replaced prior button as a new UI state, not a click retry.
    if (step && readingPrompt && reading.length === 1 && !challengePending()) {
      const candidate = reading[0];
      if (document.visibilityState !== 'visible') {
        show('Lootlog Verify reading hazır; sekme görünür olduğunda devam edilecek.');
        return true;
      }
      if (pendingClick?.stage === currentStage && pendingClick.element !== candidate &&
          /^verify\|/.test(clicked.get(pendingClick.element)?.signature || '') &&
          Date.now() - pendingClick.time >= 1200) {
        // The explicit "Continue reading" panel is evidence of a distinct
        // stage even when the original Verify button remains in the DOM.
        pendingClick = null;
      }
      if (Date.now() - lastAction >= 1200) click(candidate);
      return true;
    }
    if (!controls.length && !reading.length) return false;
    // Only the observed Lootlog four-step shortlink flow; no generic Verify clicks.
    if (challengePending() || !step || !instruction || controls.length !== 1) {
      show('Lootlog doğrulama adımı belirsiz; bu düğmeyi kendin kontrol et.');
      return true;
    }
    if (document.visibilityState !== 'visible') {
      show('Lootlog Verify hazır; sekme görünür olduğunda devam edilecek.');
      return true;
    }
    if (Date.now() - lastAction < 1800) return true;
    click(controls[0]);
    return true;
  }
  function exeygoReadyLink() {
    // Only the observed Exeygo completion state, never generic ad/promotional links.
    if (!belongs(location.hostname, 'exeygo.com')) return false;
    const ready = [...document.querySelectorAll('h1, h2, h3, p, div, span, strong')]
      .some(el => visible(el) && (el.textContent || '').trim().toLowerCase() === 'you can open your link now');
    if (!ready) return false;
    const options = [...document.querySelectorAll('a[href], button, [role="button"]')]
      .filter(el => usable(el) && normalize(el.textContent || el.value || '') === 'go to your link');
    if (options.length !== 1) {
      show('Exeygo bağlantısı hazır; güvenilir tek Go to your link düğmesi bekleniyor.');
      return true;
    }
    click(options[0]);
    return true;
  }
  function click(element) {
    const signature = normalize(element.textContent || element.value || '') + '|' + (element.getAttribute('href') || '');
    const previous = clicked.get(element);
    const hairmova = ['product.hairmova.com', 'premium.hairmova.com'].includes(location.hostname);
    // Some Hairmova transitions replace the button without updating "Phase 1 of 4".
    // A distinct replacement button is new evidence, but never retry the same
    // node unless a waiting state was observed in between.
    if (hairmova && pendingClick?.stage === currentStage &&
        pendingClick.element !== element && !pendingClick.element?.isConnected &&
        Date.now() - pendingClick.time >= 1800) {
      hairmovaClickCycle++;
      pendingClick = null;
    }
    if (previous?.signature === signature && previous?.stage === currentStage &&
        (!hairmova || previous.cycle === hairmovaClickCycle)) {
      show('Bu düğmeye zaten basıldı; sonraki aşama bekleniyor.');
      return;
    }
    if (pendingClick && pendingClick.stage === currentStage) {
      show('Önceki tıklamanın sonucu bekleniyor; tekrar tıklanmıyor.');
      return;
    }
    if (actionCount >= 30 || Date.now() - started > 20 * 60 * 1000) {
      show('Otomatik adımlar durduruldu. Sürdürmek için sayfayı yenile.');
      return;
    }
    actionCount++;
    lastAction = Date.now();
    clicked.set(element, {signature, stage: currentStage, cycle: hairmovaClickCycle});
    pendingClick = {stage: currentStage, time: Date.now(), element, hairmova};
    show(`Devam ediliyor… (aşama ${stageNumber}, işlem ${actionCount})`);
    // Same-tab navigation avoids ordinary target=_blank links. No popup permissions are requested.
    if (element.tagName === 'A' && element.target === '_blank') element.target = '_self';
    element.click();
  }
  function tick() {
    if (!ready || !document.body) return;
    if (!enabled) { show('Duraklatıldı.'); return; }
    if (navigating || completed) return;
    if (externalVerificationGate()) return;
    if (srnkyInspection) {
      show('Reklamdaki Kapatmak alanını bir kez seç. İzrota bu tıklamayı yalnız tanılama için engelleyecek.');
      return;
    }
    if (dismissSrnkyAdOverlay()) return;
    advanceStage();
    // Hairmova's scroll gate must be processed before any generic countdown handling.
    if (hairmovaScrollStep()) return;
    if (finalLinks()) {
      completed = true;
      show('İndirme bağlantıları hazır. İstediğin sunucuyu seçebilirsin.');
      chrome.runtime.sendMessage({type: 'FINISHED'}).catch(() => {});
      return;
    }
    if (adBlockerWarning()) return;
    if (pendingDestination && go(pendingDestination)) return;
    const target = directDestination();
    if (target && go(target)) return;
    if (challengePending()) { show('Robot doğrulamasını tamamla; ardından otomatik devam edeceğim.'); return; }
    if (lootlogVerificationStep()) return;
    if (Date.now() - lastAction < 1800) return;
    if (exeygoReadyLink()) return;
    if (IzrotaConfig.isPsaHost(location.hostname) && location.pathname.startsWith('/goto/')) {
      const form = document.forms.namedItem('redirect');
      if (form && !clicked.has(form)) {
        clicked.set(form, {signature: 'submitted'});
        lastAction = Date.now();
        show('Yönlendirme açılıyor…');
        HTMLFormElement.prototype.submit.call(form);
        return;
      }
    }
    const tokens = [...document.querySelectorAll('[name="cf-turnstile-response"], [name="g-recaptcha-response"], [name="h-captcha-response"]')];
    const verified = tokens.some(element => element.value?.trim());
    // If a button is genuinely disabled and later re-enabled, the same node may start a new phase.
    // A pending click remains locked until the page's stage signature changes.
    // Some sites reuse one button for several countdowns. A newly disabled button
    // belongs to a new stage and can be clicked again after it becomes available.
    for (const element of document.querySelectorAll('button, a, input[type="submit"], input[type="button"], [role="button"]')) {
      if (clicked.has(element) && !usable(element)) {
        clicked.delete(element);
        if (pendingClick && Date.now() - pendingClick.time > 1200) pendingClick = null;
      }
    }
    const allowed = /^(?:continue|click (?:here|below) to continue|continue to (?:link|destination)|get (?:your )?link|go to link|proceed|next|next step|devam(?: et)?|bağlantıya git)$/;
    const candidates = [...document.querySelectorAll('a, button, input[type="submit"], input[type="button"], [role="button"]')]
      .filter(element => {
        if (!usable(element)) return false;
        const label = normalize(element.textContent || element.value || '');
        if (allowed.test(label)) return true;
        return verified && /^(?:i am not a robot|i'm not a robot|verify|verify to continue)$/.test(label);
      });
    if (candidates.length === 1) { click(candidates[0]); return; }
    if (candidates.length > 1) { show('Birden fazla devam düğmesi var; bu adımı elle seç.'); return; }
    const text = document.body.innerText;
    if (/preparing (?:your )?link|please wait|seconds|saniye|hazırlanıyor/i.test(text)) {
      show('Sayaç / bağlantı hazırlanması bekleniyor; düğme açılınca devam edeceğim.');
    } else {
      show('Hedef bağlantı veya desteklenen devam düğmesi bekleniyor. Gerekirse bu adımı elle geç.');
    }
  }
  window.addEventListener('focus', () => diagnosticSample('focus'));
  window.addEventListener('blur', () => diagnosticSample('blur'));
  document.addEventListener('visibilitychange', () => diagnosticSample('visibilitychange'));
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin || event.data?.type !== 'PSA_LINK_RESPONSE_V1') return;
    if (safeUrl(event.data.url)) { pendingDestination = event.data.url; tick(); }
  });
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === 'STATUS') reply({state, enabled, completed});
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.enabled) return;
    enabled = changes.enabled.newValue !== false;
    if (enabled) { started = Date.now(); actionCount = 0; }
    tick();
  });
  (async () => {
    // Do not delay the assistant panel / diagnostic controls behind a service-worker response.
    ready = true;
    show('Bağlantı yardımcısı başlatılıyor…');
    document.addEventListener('DOMContentLoaded', () => tick(), {once: true});
    setInterval(tick, 750);
    try {
      const settings = await chrome.storage.local.get({enabled: true});
      enabled = settings.enabled !== false;
    } catch {
      enabled = true;
      show('Ayarlar okunamadı. Bağlantı yardımcısı yerel olarak çalışıyor.');
    }
    tick();
    if (enabled && location.hostname !== finalHost && !IzrotaConfig.isPsaHost(location.hostname)) {
      chrome.runtime.sendMessage({type: 'VISIT', referrer: document.referrer})
        .then(result => {
          if (result?.hops) chainHops = result.hops;
          if (result?.destination) {
            pendingDestination = result.destination;
            tick();
          }
        }).catch(() => {});
    }
  })();
})();
