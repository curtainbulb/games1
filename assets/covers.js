/**
 * Live portrait-cover upgrader.
 *
 * Local covers render instantly in a fixed 2:3 frame (object-fit: cover).
 * When a local cover's aspect drifts far from 2:3, this module fetches a
 * portrait replacement at runtime, in order:
 *   1. Wikidata P18 image for the game's QID (no key, CORS-friendly).
 *   2. English Wikipedia page image (no key).
 *   3. TMDb search using an API key the visitor stores in this browser.
 *
 * Every candidate must decode as a PORTRAIT image closer to 2:3 than the
 * local file before it replaces anything. No key is ever sent anywhere
 * except the chosen provider.
 */

const catalogueUrl = new URL('../catalogue.json', import.meta.url);
const KEY_STORAGE = 'canon_vault_cover_key_v1';
const ASKED_SESSION = 'canon_vault_cover_asked_v1';
const TARGET = 2 / 3;
const DRIFT = 0.10;
const MIN_HEIGHT = 320;
const MAX_CONCURRENT = 3;
const HOST_GAP = 250;

const games = new Map();
const resolved = new Map();
const images = new Map();
const pending = [];
const inflight = new Set();
const hostNext = new Map();

let dataReady = null;
let key = '';
try { key = localStorage.getItem(KEY_STORAGE) ?? ''; } catch { key = ''; }

const drift = (width, height) => Math.abs(width / height - TARGET) / TARGET;

function byId(id) { return document.getElementById(id); }

async function loadData() {
  const response = await fetch(catalogueUrl, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`catalogue ${response.status}`);
  const catalogue = await response.json();
  for (const game of catalogue.games) {
    if (!game.cover) continue;
    games.set(game.id, {
      title: game.title,
      qid: game.metadata?.qid ?? null,
      ratio: game.cover.width / game.cover.height,
      deviates: drift(game.cover.width, game.cover.height) > DRIFT,
    });
  }
}

function schedule(host, run) {
  const now = Date.now();
  const at = Math.max(now, hostNext.get(host) ?? now);
  hostNext.set(host, at + HOST_GAP);
  return new Promise((done) => setTimeout(done, at - now)).then(run);
}

async function getJson(url, host) {
  return schedule(host, async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`${host} ${response.status}`);
    return response.json();
  });
}

async function wikidataImage(qid) {
  if (!qid) return null;
  const claims = await getJson(
    `https://www.wikidata.org/w/api.php?action=wbgetclaims&entity=${encodeURIComponent(qid)}&property=P18&format=json&origin=*`,
    'wikidata',
  ).catch(() => null);
  const snak = claims?.claims?.P18?.[0]?.mainsnak;
  const file = snak?.datavalue?.value?.id;
  if (!file) return null;
  const info = await getJson(
    `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(`File:${file}`)}&prop=imageinfo&iiprop=url|size&format=json&origin=*`,
    'commons',
  ).catch(() => null);
  for (const page of Object.values(info?.query?.pages ?? {})) {
    const image = page.imageinfo?.[0];
    if (image?.url) return image.url;
  }
  return null;
}

async function wikipediaImage(title) {
  if (!title) return null;
  const data = await getJson(
    `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=original&pilicense=any&redirects=1&titles=${encodeURIComponent(title)}&format=json&origin=*`,
    'wikipedia',
  ).catch(() => null);
  for (const page of Object.values(data?.query?.pages ?? {})) {
    if (page.original?.source) return page.original.source;
  }
  return null;
}

async function tmdbImage(title) {
  if (!key || !title) return null;
  const data = await getJson(
    `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(key)}&include_adult=false&query=${encodeURIComponent(title)}`,
    'tmdb',
  ).catch(() => null);
  const hit = (data?.results ?? []).find((item) => item.poster_path);
  return hit ? `https://image.tmdb.org/t/p/w780${hit.poster_path}` : null;
}

function probe(url, bestDrift) {
  return new Promise((done) => {
    const image = new Image();
    const timer = setTimeout(() => { image.src = ''; done(null); }, 12000);
    image.onload = () => {
      clearTimeout(timer);
      const { naturalWidth: w, naturalHeight: h } = image;
      if (!w || !h || h < MIN_HEIGHT || h <= w) return done(null);
      if (drift(w, h) >= bestDrift) return done(null);
      done(url);
    };
    image.onerror = () => { clearTimeout(timer); done(null); };
    image.src = url;
  });
}

async function resolve(id, image) {
  await dataReady;
  const game = games.get(id);
  if (!image || !game || !game.deviates) return;
  const current = drift(image.naturalWidth, image.naturalHeight);
  const best = Number.isFinite(current) && image.naturalHeight > 0 ? current : Number.POSITIVE_INFINITY;
  const sources = [
    () => wikidataImage(game.qid),
    () => wikipediaImage(game.title),
    () => tmdbImage(game.title),
  ];
  for (const source of sources) {
    const url = await source().catch(() => null);
    const upgraded = url && await probe(url, best);
    if (upgraded) {
      resolved.set(id, upgraded);
      apply(id, image, upgraded);
      return;
    }
  }
  resolved.set(id, null);
  maybeAskForKey();
}

function apply(id, image, url) {
  if (!image.isConnected) return;
  image.src = url;
}

function track(image) {
  const id = image.closest('[data-game]')?.dataset.game
    ?? /covers\/(.+)\.webp/.exec(image.src)?.[1];
  if (!id) return;
  if (!images.has(id)) images.set(id, new Set());
  images.get(id).add(image);
  const cached = resolved.get(id);
  if (cached) { apply(id, image, cached); return; }
  queue(id);
}

function queue(id) {
  if (resolved.has(id) || pending.includes(id) || inflight.has(id)) return;
  const game = games.get(id);
  if (game && !game.deviates) return;
  pending.push(id);
  if (dataReady) pump();
}

function pump() {
  while (inflight.size < MAX_CONCURRENT && pending.length) {
    const id = pending.shift();
    if (resolved.has(id)) continue;
    inflight.add(id);
    resolve(id, pickImage(id)).finally(() => inflight.delete(id)).finally(pump);
  }
}

function pickImage(id) {
  const set = images.get(id);
  if (!set?.size) return null;
  return [...set].find((el) => el.isConnected) ?? [...set][0];
}

function requeueUnresolved() {
  for (const [id, url] of resolved) {
    if (url === null) resolved.delete(id);
  }
  for (const id of images.keys()) queue(id);
}

function maybeAskForKey() {
  let asked = false;
  try { asked = Boolean(sessionStorage.getItem(ASKED_SESSION)); } catch { asked = true; }
  if (key || asked) return;
  try { sessionStorage.setItem(ASKED_SESSION, '1'); } catch { /* private mode */ }
  byId('cover-key-dialog')?.showModal();
}

function wireDialog() {
  const dialog = byId('cover-key-dialog');
  if (!dialog) return;
  const input = byId('cover-key-input');
  const clear = byId('cover-key-clear');
  const refresh = () => {
    input.value = key;
    clear.hidden = !key;
  };
  byId('cover-key-open').addEventListener('click', () => { refresh(); dialog.showModal(); });
  byId('cover-key-form').addEventListener('submit', (event) => {
    event.preventDefault();
    key = input.value.trim();
    try { key ? localStorage.setItem(KEY_STORAGE, key) : localStorage.removeItem(KEY_STORAGE); } catch { /* private mode */ }
    refresh();
    dialog.close();
    requeueUnresolved();
  });
  clear.addEventListener('click', () => {
    key = '';
    try { localStorage.removeItem(KEY_STORAGE); } catch { /* private mode */ }
    refresh();
  });
}

function watch() {
  const scan = (root) => {
    if (root instanceof HTMLImageElement && root.classList.contains('cover-image')) track(root);
    if (root instanceof Element) root.querySelectorAll?.('img.cover-image').forEach(track);
  };
  scan(document.body);
  new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach(scan);
      for (const node of record.removedNodes) {
        if (node instanceof Element) {
          const id = node.closest?.('[data-game]')?.dataset.game ?? /covers\/(.+)\.webp/.exec(node.querySelector?.('img.cover-image')?.src ?? '')?.[1];
          if (id && images.has(id)) images.get(id).delete(node.querySelector?.('img.cover-image'));
        }
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

if (typeof document !== 'undefined') {
  dataReady = loadData().catch(() => {});
  wireDialog();
  watch();
  dataReady.then(() => { pump(); });
}
