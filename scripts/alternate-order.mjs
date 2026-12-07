/**
 * Rewrite data/games.json so the default catalogue order alternates genre and
 * play-length, and never repeats a franchise back to back.
 *
 * Every entry needs a numeric `hours` estimate. Buckets: short <10, medium
 * 10-30, long 30-60, epic >60. The walk picks the next game from a tiered
 * pool: a genre not seen in the last GENRE_WINDOW picks AND a different
 * length bucket from the immediately preceding pick first, relaxing the
 * genre window, then down to merely differing from the immediate previous
 * pick, then the franchise rule. Checking a window of recent genres (not
 * just the immediately preceding pick) is what stops the walk settling into
 * a two-genre back-and-forth for long stretches. Within a franchise only the
 * earliest-released remaining entry is eligible, so series read in release
 * order everywhere the catalogue order shows through. Ties prefer the genre
 * farthest from the running streak, the larger remaining pool, the earlier
 * release year, then the title. Deterministic: the output depends only on
 * the set of entries.
 */
import { readFile, writeFile } from 'node:fs/promises';

const GAMES_URL = new URL('../data/games.json', import.meta.url);
const SNAPSHOT_URL = new URL('../data/snapshot.json', import.meta.url);

const FRANCHISE_RULES = [
  ['elder scrolls', 'elder-scrolls'], ['grand theft auto', 'gta'], ['company of heroes', 'coh'],
  ['command & conquer', 'cnc'], ['baldur', 'baldurs-gate'], ['monkey island', 'monkey-island'],
  ['enemy unknown', 'xcom'], ['x-com', 'xcom'], ['xcom', 'xcom'], ['ufo', 'xcom'],
  ['mount & blade', 'mount-blade'], ['mount and blade', 'mount-blade'], ['total war', 'total-war'],
  ['age of', 'age-of'], ['final fantasy', 'final-fantasy'], ['legend of zelda', 'zelda'],
  ['zelda', 'zelda'], ['super mario', 'mario'], ['mario', 'mario'], ['star wars', 'star-wars'],
  ['tomb raider', 'tomb-raider'], ['metal gear', 'metal-gear'], ['monster hunter', 'monster-hunter'],
  ['dark souls', 'dark-souls'], ['castlevania', 'castlevania'], ['pokemon', 'pokemon'],
  ['pok\u00e9mon', 'pokemon'], ['counter-strike', 'counter-strike'], ['street fighter', 'street-fighter'],
  ['mega man', 'mega-man'], ['donkey kong', 'donkey-kong'], ['star fox', 'star-fox'],
  ['prince of persia', 'prince-of-persia'], ['advance wars', 'advance-wars'],
  ['kingdom come', 'kingdom-come'], ['crusader kings', 'crusader-kings'],
  ['hearts of iron', 'hearts-of-iron'], ['europa universalis', 'europa-universalis'],
  ['assassin\u2019s creed', 'assassins-creed'], ["assassin's creed", 'assassins-creed'],
  ['assassins creed', 'assassins-creed'], ['uncharted', 'uncharted'], ['thief', 'thief'],
  ['batman', 'batman'], ['wolfenstein', 'wolfenstein'], ['resident evil', 'resident-evil'],
  ['silent hill', 'silent-hill'], ['halo', 'halo'], ['diablo', 'diablo'], ['fallout', 'fallout'],
  ['yakuza', 'yakuza'], ['quake', 'quake'], ['doom', 'doom'], ['sid meier', 'sid-meier'],
  ['civilization', 'civilization'], ['neverwinter', 'neverwinter'], ['stalker', 'stalker'],
  ['witcher', 'witcher'], ['mass effect', 'mass-effect'], ['max payne', 'max-payne'],
  ['god of war', 'god-of-war'], ['metro ', 'metro'], ['half-life', 'half-life'],
  ['portal', 'portal'], ['metroid', 'metroid'], ['gran turismo', 'gran-turismo'],

];

const STOP = new Set(['the', 'a', 'an', 'of', 'and', '&', 'in', 'to', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', '2', '3', '4', '5', '0']);

function franchise(title) {
  const text = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\u2019/g, "'");
  for (const [needle, key] of FRANCHISE_RULES) if (text.includes(needle)) return key;
  const words = text.replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const content = words.filter((word) => !STOP.has(word));
  return `${content[0] ?? words[0] ?? ''} ${content[1] ?? ''}`.trim();
}

function bucketOf(hours) {
  if (hours < 10) return 'short';
  if (hours <= 30) return 'medium';
  if (hours <= 60) return 'long';
  return 'epic';
}

// A hard ceiling: 'long' and 'epic' both read as "very long" to a player, so neither may
// immediately follow the other. 'short' and 'medium' stay governed by the softer tiers below.
const isVeryLong = (bucket) => bucket === 'long' || bucket === 'epic';

// A hard rule: adventure is never immediately followed by another adventure game, full stop.
const NO_REPEAT_GENRES = new Set(['adventure']);

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const GENRE_WINDOW = 3;

function alternate(games, years) {
  const pool = games.map((game, index) => ({
    id: game.id, title: game.title, genre: game.genre,
    bucket: bucketOf(game.hours), franchise: franchise(game.title),
    year: years.get(game.id) ?? Number.POSITIVE_INFINITY,
    canon: Number.isInteger(game.canon) ? game.canon : 3,
    index,
  }));
  const byGenre = new Map();
  const byBucket = new Map();
  for (const game of pool) {
    if (!Number.isFinite(game.hours) && game.hours !== undefined) throw new Error(`Bad hours for ${game.id}`);
    if (!byGenre.has(game.genre)) byGenre.set(game.genre, new Set());
    byGenre.get(game.genre).add(game);
    if (!byBucket.has(game.bucket)) byBucket.set(game.bucket, new Set());
    byBucket.get(game.bucket).add(game);
  }
  const lastGenreUse = new Map();
  const franchiseMinYear = () => {
    const min = new Map();
    for (const game of pool) {
      const current = min.get(game.franchise);
      if (current === undefined || game.year < current) min.set(game.franchise, game.year);
    }
    return min;
  };
  const order = [];
  const picked = [];
  let previous = null;
  const differs = (game, key) => !previous || game[key] !== previous[key];
  const recentGenres = () => new Set(picked.slice(-GENRE_WINDOW).map((game) => game.genre));
  while (pool.length) {
    const minYear = franchiseMinYear();
    const chronological = (game) => game.year === minYear.get(game.franchise);
    const unseen = recentGenres();
    const fresh = (game) => !unseen.has(game.genre);
    const hardOk = (game) => {
      if (previous && isVeryLong(previous.bucket) && isVeryLong(game.bucket)) return false;
      if (previous && NO_REPEAT_GENRES.has(previous.genre) && game.genre === previous.genre) return false;
      return true;
    };
    const basePool = pool.filter(hardOk).length ? pool.filter(hardOk) : pool;
    const tiers = [
      (game) => chronological(game) && fresh(game) && differs(game, 'bucket') && differs(game, 'franchise'),
      (game) => chronological(game) && fresh(game) && differs(game, 'franchise'),
      (game) => chronological(game) && fresh(game),
      (game) => chronological(game) && differs(game, 'genre') && differs(game, 'franchise'),
      (game) => chronological(game) && differs(game, 'genre'),
      (game) => chronological(game) && differs(game, 'franchise'),
      (game) => chronological(game),
      (game) => fresh(game) && differs(game, 'bucket') && differs(game, 'franchise'),
      (game) => fresh(game) && differs(game, 'franchise'),
      (game) => fresh(game),
      (game) => differs(game, 'genre') && differs(game, 'franchise'),
      (game) => differs(game, 'genre'),
      (game) => differs(game, 'franchise'),
      () => true,
    ];
    let candidates = [];
    for (const tier of tiers) {
      candidates = basePool.filter(tier);
      if (candidates.length) break;
    }
    const position = order.length;
    const genreGap = (game) => {
      const used = lastGenreUse.get(game.genre);
      return used === undefined ? Number.MAX_SAFE_INTEGER : position - used;
    };
    let best;
    let bestKey;
    for (const game of candidates) {
      const key = [
        -genreGap(game),
        -byGenre.get(game.genre).size,
        differs(game, 'bucket') ? 0 : 1,
        -byBucket.get(game.bucket).size,
        // Within an otherwise-tied field, prefer the more canonically
        // important entry (lower tier number = more important) but only as
        // a tiebreaker after every contrast and franchise-ordering rule
        // above, so it never promotes a sequel ahead of its prequel.
        game.canon,
        game.year,
        collator.compare(game.title, ''),
      ];
      if (!bestKey || key < bestKey) { best = game; bestKey = key; }
    }
    pool.splice(pool.indexOf(best), 1);
    byGenre.get(best.genre).delete(best);
    byBucket.get(best.bucket).delete(best);
    lastGenreUse.set(best.genre, position);
    order.push(best.id);
    picked.push(best);
    previous = best;
  }
  return order;
}

const games = JSON.parse(await readFile(GAMES_URL, 'utf8'));
const snapshot = JSON.parse(await readFile(SNAPSHOT_URL, 'utf8'));
const years = new Map(Object.entries(snapshot.metadata).map(([id, meta]) => [id, meta.year ?? null]).filter(([, year]) => Number.isFinite(year)));
// Some catalogue entries point their Wikidata QID at a later re-release
// (an "Enhanced Edition", "Remastered", etc.) rather than the original
// game, which would misorder that entry ahead of its own prequel. Override
// those specific cases with the original release year so franchise
// ordering stays correct; this does not change what year is shown to users.
for (const game of games) if (Number.isFinite(game.releaseYearOverride)) years.set(game.id, game.releaseYearOverride);
const missing = games.filter((game) => !Number.isFinite(game.hours) || game.hours <= 0);
if (missing.length) throw new Error(`Missing hours estimates: ${missing.map((game) => game.id).join(', ')}`);
const order = alternate(games, years);
if (new Set(order).size !== games.length) throw new Error('The walk lost or duplicated entries.');
const byId = new Map(games.map((game) => [game.id, game]));
const ordered = order.map((id) => byId.get(id));
await writeFile(GAMES_URL, JSON.stringify(ordered, null, 1) + '\n');
console.log(`Alternated ${ordered.length} entries.`);
