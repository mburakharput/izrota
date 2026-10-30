(() => {
  'use strict';
  if (location.hostname !== 'psa.wf' || window.__izrotaCatalogLinks) return;
  window.__izrotaCatalogLinks = true;

  const allowed = /^\/(?:movie|movies|tv-show)\/[^/]+\/?$/i;
  const cache = new Map();
  const style = document.createElement('style');
  style.textContent = '.izrota-catalog-links{display:inline-flex;gap:5px;vertical-align:middle;margin-inline-start:8px;flex-wrap:wrap}.izrota-catalog-links a{font:600 11px/1.5 system-ui,sans-serif!important;text-decoration:none!important;background:#202b40;color:white!important;border:1px solid #52637d;border-radius:5px;padding:1px 6px;white-space:nowrap}.izrota-catalog-links a:hover{background:#354d70!important;color:#fff!important}';
  (document.head || document.documentElement).appendChild(style);

  function info(link) {
    const raw = link.textContent.trim();
    const year = raw.match(/\((19|20)\d{2}\)/)?.[0] || '';
    const title = raw.replace(/\s*\((?:19|20)\d{2}\)\s*$/, '').replace(/\s*\(S\d+\)\s*$/i, '').trim();
    return { title, query: [title, year].filter(Boolean).join(' ') };
  }
  function external(url, label, title) {
    const a = document.createElement('a');
    a.textContent = label;
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = title;
    a.setAttribute('aria-label', title);
    return a;
  }
  async function imdbFromPage(url) {
    if (!cache.has(url)) cache.set(url, fetch(url, {credentials: 'same-origin'}).then(r => {
      if (!r.ok) return null;
      return r.text();
    }).then(html => {
      const doc = new DOMParser().parseFromString(html || '', 'text/html');
      const text = doc.body?.textContent || '';
      const id = text.match(/\bIMDB\s*:\s*https?:\/\/(?:www\.)?imdb\.com\/title\/(tt\d+)/i)?.[1];
      return id || null;
    }).catch(() => null));
    return cache.get(url);
  }
  function addLinks() {
    document.querySelectorAll('h1 a[href], h2 a[href], h3 a[href]').forEach(link => {
      let url;
      try { url = new URL(link.href, location.href); } catch { return; }
      if (url.origin !== location.origin || !allowed.test(url.pathname)) return;
      const heading = link.closest('h1,h2,h3');
      if (!heading || heading.querySelector('.izrota-catalog-links')) return;
      const {title, query} = info(link);
      if (!title || !query) return;
      const wrap = document.createElement('span');
      wrap.className = 'izrota-catalog-links';
      const imdb = external('https://www.imdb.com/find/?q=' + encodeURIComponent(query), 'IMDb', title + ' — IMDb araması');
      const tmdb = external('https://www.themoviedb.org/search?query=' + encodeURIComponent(query), 'TMDb', title + ' — TMDb araması');
      wrap.append(imdb, tmdb);
      link.insertAdjacentElement('afterend', wrap);
      // The PSA detail page often contains an exact IMDb title identifier.
      imdbFromPage(url.href).then(id => {
        if (!id || !imdb.isConnected) return;
        imdb.href = 'https://www.imdb.com/title/' + id + '/';
        imdb.title = title + ' — IMDb sayfası';
        imdb.setAttribute('aria-label', imdb.title);
      });
    });
  }
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; addLinks(); });
  });
  addLinks();
  observer.observe(document.documentElement, {subtree: true, childList: true});
})();
