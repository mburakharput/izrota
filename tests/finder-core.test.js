const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadFinderCore() {
  const ctx = {
    URL,
    console,
    globalThis: null
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const configSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'config.js'), 'utf8');
  const coreSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'finder-core.js'), 'utf8');
  vm.runInContext(configSrc, ctx, {filename: 'config.js'});
  vm.runInContext(coreSrc, ctx, {filename: 'finder-core.js'});
  return {core: ctx.PsaFinderCore, config: ctx.IzrotaConfig};
}

const {core, config} = loadFinderCore();

test('parse movie release with edition, resolution, codec and group', () => {
  const parsed = core.parse('Dune.Part.Two.2024.Extended.1080p.WEBRip.x265.10bit.6CH.ENG-PSA.mkv');
  assert.ok(parsed);
  assert.equal(parsed.type, 'movie');
  assert.equal(parsed.year, '2024');
  assert.equal(parsed.resolution, '1080p');
  assert.equal(parsed.codec, 'h265');
  assert.equal(parsed.bit, '10bit');
  assert.equal(parsed.channels, '6ch');
  assert.equal(parsed.edition, 'extended');
  assert.equal(parsed.languages, 'ENG');
  assert.equal(parsed.group, 'psa');
});

test('parse single episode and dual audio', () => {
  const parsed = core.parse('Severance.S02E03.1080p.WEB-DL.Dual.Audio.ENG.TUR.x265-PSA');
  assert.ok(parsed);
  assert.equal(parsed.type, 'episode');
  assert.equal(parsed.episode, 'S02E03');
  assert.equal(parsed.season, 'S02');
  assert.equal(parsed.dualAudio, 'dual');
  assert.equal(parsed.languages, 'ENG,TUR');
});

test('parse season pack with part X of Y', () => {
  const parsed = core.parse('Andor.S01.1080p.WEBRip.x265-PSA.part2.of.4.rar');
  assert.ok(parsed);
  assert.equal(parsed.type, 'season');
  assert.equal(parsed.season, 'S01');
  assert.equal(parsed.part, 2);
  assert.equal(parsed.partTotal, 4);
});

test('parse numeric archive volume (.001)', () => {
  const parsed = core.parse('Silo.S01.1080p.WEBRip.x265-PSA.003');
  assert.ok(parsed);
  assert.equal(parsed.type, 'season');
  assert.equal(parsed.part, 3);
});

const plain = value => JSON.parse(JSON.stringify(value));

test('classify exact vs alternative vs episode inside season', () => {
  const wantedSeason = core.parse('Silo.S01.1080p.WEBRip.x265-PSA');
  const exactSeason = core.parse('Silo.S01.1080p.WEBRip.x265-PSA');
  const altSeason = core.parse('Silo.S01.720p.WEBRip.x264-PSA');
  const singleEp = core.parse('Silo.S01E02.1080p.WEBRip.x265-PSA');
  const otherSeason = core.parse('Silo.S02E01.1080p.WEBRip.x265-PSA');

  assert.deepEqual(plain(core.classify(wantedSeason, exactSeason)), {kind: 'exact', differs: []});
  const alt = core.classify(wantedSeason, altSeason);
  assert.equal(alt.kind, 'alternative');
  assert.ok(alt.differs.includes('resolution'));
  assert.ok(alt.differs.includes('codec'));
  assert.deepEqual(plain(core.classify(wantedSeason, singleEp)), {kind: 'episode', differs: []});
  assert.equal(core.classify(wantedSeason, otherSeason), null);
});

test('hostFor classifies file hosts, magnets, torrent files and intermediaries', () => {
  assert.equal(core.hostFor('https://gofile.io/d/abc123').transport, 'file');
  assert.equal(core.hostFor('https://rapidgator.net/file/123/Movie.2024.1080p-PSA.mkv').host, 'rapidgator.net');
  const magnet = core.hostFor('magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567&dn=Movie.2024.1080p-PSA');
  assert.equal(magnet.transport, 'torrent');
  assert.equal(magnet.torrentKind, 'magnet');
  assert.equal(core.hostFor('https://example.com/file.torrent').torrentKind, 'file');
  assert.equal(core.hostFor('https://protected.to/f-abcdef0123').transport, 'intermediary');
  assert.equal(core.hostFor('https://evil.example/foo.mkv'), null);
});

test('partSummary detects missing archive parts', () => {
  const summary = core.partSummary([{part: 1, partTotal: 4}, {part: 2}, {part: 4}]);
  assert.deepEqual(plain(summary.numbers), [1, 2, 4]);
  assert.deepEqual(plain(summary.missing), [3]);
  assert.equal(summary.total, 4);
});

test('searchTerm and supportedPath helpers', () => {
  const movie = core.parse('Inception.2010.1080p.BluRay.x265-PSA');
  assert.equal(core.searchTerm(movie), 'Inception 2010');
  const ep = core.parse('Dark.S01E05.1080p.WEBRip.x265-PSA');
  assert.equal(core.searchTerm(ep), 'Dark S01E05');
  assert.equal(core.supportedPath('/movie/inception-2010/'), true);
  assert.equal(core.supportedPath('/tv-show/dark/'), true);
  assert.equal(core.supportedPath('/category/movies/'), false);
});

test('IzrotaConfig normalizes preferences safely', () => {
  assert.equal(config.isPsaHost('psa.wf'), true);
  assert.equal(config.isPsaHost('example.com'), false);
  assert.deepEqual(plain(config.normalizeSources({rlsbb: false})), {rlsbb: false, knaben: true});
  assert.deepEqual(plain(config.normalizePreferredHosts(['GoFile.io', 'unknown.host', 'gofile.io'])), ['gofile.io']);
  assert.equal(config.normalizeTheme('dark'), 'dark');
  assert.equal(config.normalizeTheme('invalid'), 'system');
});
