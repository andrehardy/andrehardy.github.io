/**
 * M1 — Binary bestiary media gate.
 * Exit 0 = PASS. Exit 1 = FAIL. No greys, no stills, no DOM-only Pass.
 *
 * Usage:
 *   node scripts/assert-bestiary-media.mjs
 *   node scripts/assert-bestiary-media.mjs --live
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const ship = join(root, 'magic-registry');
const live = process.argv.includes('--live');
const origin = 'https://andrehardy.github.io/magic-registry';

const CRITICAL = [
  'bestiary/bays/day/bay1.webp',
  'bestiary/bays/day/bay2.webp',
  'bestiary/bays/day/bay3.webp',
  'bestiary/bays/night/bay1.webp',
  'bestiary/bays/night/bay2.webp',
  'bestiary/bays/night/bay3.webp',
  'bestiary/hall/rose-frame.webp',
];

const SLUGS = [
  'djinn',
  'fae',
  'golem',
  'kitsune',
  'lich',
  'lycanthrope',
  'minotaur',
  'ophanim',
  'orc',
  'sidhe',
  'succubus',
  'troll',
  'unicorn',
  'vampire',
  'will-o-the-wisp',
  'wraith',
];

const fails = [];

function fail(msg) {
  fails.push(msg);
}

function mustExist(rel) {
  const abs = join(ship, rel);
  if (!existsSync(abs)) {
    fail(`MISSING ${rel}`);
    return false;
  }
  const size = statSync(abs).size;
  if (size <= 0) {
    fail(`EMPTY ${rel}`);
    return false;
  }
  return true;
}

function extractShipUrls(html) {
  const out = new Set();
  // Decode common HTML escapes so url(&#34;...&#34;) does not leak into paths.
  const plain = html
    .replace(/&quot;|&#34;|&#x22;/gi, '"')
    .replace(/&amp;|&#38;/gi, '&')
    .replace(/&#39;/g, "'");
  for (const m of plain.matchAll(/\/magic-registry\/(bestiary\/(?:bays|hall|windows|frames|walls)\/[A-Za-z0-9_./-]+\.(?:webp|png|svg|mp4|jpg|jpeg))/g)) {
    out.add(m[1]);
  }
  for (const m of plain.matchAll(/\/magic-registry\/bestiary\/(assets\/[A-Za-z0-9_.-]+\.(?:css|js))/g)) {
    out.add(`bestiary/${m[1]}`);
  }
  return [...out];
}

const hallPath = join(ship, 'bestiary/index.html');
if (!existsSync(hallPath)) {
  fail('MISSING bestiary/index.html');
} else {
  const hall = readFileSync(hallPath, 'utf8');
  if (!hall.includes('id="nave"')) fail('Hall lacks id="nave"');
  if (/body\s+class="[^"]*\bcontainment\b/.test(hall) || hall.includes('body class="containment"')) {
    fail('Hall has body.containment');
  }

  for (const rel of CRITICAL) mustExist(rel);

  for (const rel of extractShipUrls(hall)) {
    mustExist(rel);
  }
}

for (const slug of SLUGS) {
  mustExist(`bestiary/walls/${slug}/ground.webp`);
  const leaf = join(ship, `bestiary/${slug}/index.html`);
  if (!existsSync(leaf)) {
    fail(`MISSING bestiary/${slug}/index.html`);
    continue;
  }
  const html = readFileSync(leaf, 'utf8');
  if (!html.includes('case-bay')) fail(`Leaf ${slug} lacks case-bay`);
  for (const rel of extractShipUrls(html)) {
    mustExist(rel);
  }
}

async function headOk(url) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
  if (!res.ok) {
    // Some hosts reject HEAD; fall back to GET range-ish via GET
    const get = await fetch(url, { method: 'GET', redirect: 'follow' });
    return get.ok;
  }
  return true;
}

if (live) {
  const urls = CRITICAL.map((rel) => `${origin}/${rel}`);
  for (const slug of SLUGS) {
    urls.push(`${origin}/bestiary/walls/${slug}/ground.webp`);
  }
  for (const url of urls) {
    try {
      const ok = await headOk(url);
      if (!ok) fail(`LIVE_NOT_200 ${url}`);
    } catch (err) {
      fail(`LIVE_ERROR ${url} (${err.message})`);
    }
  }
}

if (fails.length) {
  console.error('M1 FAIL');
  for (const f of fails) console.error(`  ${f}`);
  process.exit(1);
}

console.log(live ? 'M1 PASS (local+live)' : 'M1 PASS (local)');
process.exit(0);
