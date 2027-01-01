const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadRedirectExtractor() {
  const ctx = {
    URL,
    Buffer,
    atob: str => Buffer.from(str, 'base64').toString('utf8'),
    console,
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'config.js'), 'utf8'), ctx, {filename: 'config.js'});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'redirect-extract.js'), 'utf8'), ctx, {filename: 'redirect-extract.js'});
  return ctx.IzrotaRedirect;
}

const redirect = loadRedirectExtractor();

test('extracts plain https target from query param', () => {
  const url = 'https://short.example/go?url=https%3A%2F%2Fgofile.io%2Fd%2Fabc123';
  assert.equal(redirect.extractTarget(url), 'https://gofile.io/d/abc123');
});

test('extracts double-encoded https target', () => {
  const inner = encodeURIComponent(encodeURIComponent('https://mega.nz/file/xyz#key'));
  const url = `https://hop.example/out?target=${inner}`;
  assert.equal(redirect.extractTarget(url), 'https://mega.nz/file/xyz#key');
});

test('extracts base64 and base64url encoded https target', () => {
  const b64 = Buffer.from('https://get-to.link/final-item', 'utf8').toString('base64');
  assert.equal(redirect.extractTarget(`https://hop.example/r?to=${encodeURIComponent(b64)}`), 'https://get-to.link/final-item');
  const b64url = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  assert.equal(redirect.extractTarget(`https://hop.example/r?dest=${b64url}`), 'https://get-to.link/final-item');
});

test('rejects javascript, http, credentials, and self-loops', () => {
  assert.equal(redirect.extractTarget('https://hop.example/r?url=javascript:alert(1)'), null);
  assert.equal(redirect.extractTarget('https://hop.example/r?url=http://insecure.example/a'), null);
  assert.equal(redirect.extractTarget('https://hop.example/r?url=https://user:pass@evil.example/a'), null);
  assert.equal(redirect.extractTarget('https://hop.example/r?url=https%3A%2F%2Fhop.example%2Fr%3Fx%3D1'), null);
});

test('skips extraction on PSA and final hosts', () => {
  assert.equal(redirect.extractTarget('https://psa.wf/goto/abc?next=https%3A%2F%2Fevil.example%2F'), null);
  assert.equal(redirect.extractTarget('https://get-to.link/abc?url=https%3A%2F%2Fgofile.io%2Fd%2F1'), null);
});

test('returns null when no redirect parameter exists', () => {
  assert.equal(redirect.extractTarget('https://hop.example/step?token=abc123&page=2'), null);
});
