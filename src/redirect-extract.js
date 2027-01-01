/* Pure, safe redirect-target URL extractor (Skip Redirect style).
 * Only extracts explicit https:// targets already present in URL query parameters.
 * Never bypasses server-side gates, CAPTCHAs, or anti-bot verification.
 */
(() => {
  const REDIRECT_PARAMS = Object.freeze([
    'url', 'target', 'dest', 'destination', 'to', 'r',
    'redirect', 'redirect_url', 'redirect_uri', 'link', 'u', 'go', 'out', 'next'
  ]);
  const SKIP_HOSTS = new Set(['get-to.link', 'psa.wf', 'psa.rip', 'psarips.is']);

  function safeHttpsUrl(candidate) {
    if (typeof candidate !== 'string') return null;
    const trimmed = candidate.trim();
    if (!trimmed || trimmed.length > 2048) return null;
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.href;
  }

  function tryDecodeBase64(value) {
    if (typeof value !== 'string') return null;
    const cleaned = value.trim();
    if (cleaned.length < 12 || cleaned.length > 2048) return null;
    if (!/^[A-Za-z0-9+/=_-]+$/.test(cleaned)) return null;
    const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    try {
      if (typeof atob === 'function') return atob(padded);
      if (typeof Buffer !== 'undefined') return Buffer.from(padded, 'base64').toString('utf8');
    } catch {
      return null;
    }
    return null;
  }

  function extractTarget(rawUrl, options = {}) {
    let source;
    try {
      source = new URL(rawUrl);
    } catch {
      return null;
    }
    if (source.protocol !== 'https:') return null;
    const host = source.hostname.toLowerCase();
    const skip = options.skipHosts instanceof Set ? options.skipHosts : SKIP_HOSTS;
    if (skip.has(host) || globalThis.IzrotaConfig?.isPsaHost?.(host)) return null;

    for (const key of REDIRECT_PARAMS) {
      const values = source.searchParams.getAll(key);
      for (const rawValue of values) {
        if (!rawValue) continue;
        // 1) Direct https:// value (already decoded by URLSearchParams).
        let target = safeHttpsUrl(rawValue);
        // 2) One extra decode pass for double-encoded redirect URLs.
        if (!target && /%3A%2F%2F/i.test(rawValue)) {
          try { target = safeHttpsUrl(decodeURIComponent(rawValue)); } catch {}
        }
        // 3) Base64 / base64url encoded https:// URL.
        if (!target) {
          const decoded = tryDecodeBase64(rawValue);
          if (decoded && /^https:\/\//i.test(decoded.trim())) {
            target = safeHttpsUrl(decoded);
          }
        }
        if (!target) continue;
        const parsedTarget = new URL(target);
        // Avoid self-loops back to the exact same origin + path.
        if (parsedTarget.origin === source.origin && parsedTarget.pathname === source.pathname) {
          continue;
        }
        return target;
      }
    }
    return null;
  }

  globalThis.IzrotaRedirect = Object.freeze({
    REDIRECT_PARAMS,
    safeHttpsUrl,
    tryDecodeBase64,
    extractTarget
  });
})();
