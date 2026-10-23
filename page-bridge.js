/* Observe the site's own successful redirect responses without issuing extra requests. */
(() => {
  if (window.__psaLinkBridgeV1) return;
  window.__psaLinkBridgeV1 = true;
  const relevant = value => {
    try {
      const url = new URL(value, location.href);
      return url.origin === location.origin && /\/(?:links\/go|api\/session\/[^?]*)\/?$/.test(url.pathname);
    } catch { return false; }
  };
  function publish(data) {
    if (!data || typeof data !== 'object') return;
    const url = data.url || data.redirect || data.data?.finalRedirect;
    if (typeof url === 'string') {
      window.postMessage({type: 'PSA_LINK_RESPONSE_V1', url}, location.origin);
    }
  }
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    const response = await originalFetch.apply(this, args);
    const input = args[0] instanceof Request ? args[0].url : args[0];
    if (response.ok && relevant(input)) response.clone().json().then(publish).catch(() => {});
    return response;
  };
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const urls = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    urls.set(this, url);
    return originalOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    if (relevant(urls.get(this))) this.addEventListener('load', () => {
      if (this.status < 200 || this.status >= 300) return;
      try { publish(this.responseType === 'json' ? this.response : JSON.parse(this.responseText)); } catch {}
    }, {once: true});
    return originalSend.apply(this, args);
  };
})();
