// Bakes the card edits made on the web (admin) into cartas_<format>.json.
//
// The web keeps the admin's changes in Supabase (tables card_overrides and
// card_rework_overrides) and applies them over the catalog when it loads. This
// script writes them into the JSON, so the catalog file is up to date again.
//
// Usage (from myl_app_web_react/):
//   node scripts/consolidate-card-edits.mjs pb --dry       # writes cartas_pb.preview.json, changes nothing else
//   node scripts/consolidate-card-edits.mjs pb             # updates public/assets/json/cartas_pb.json
//   node scripts/consolidate-card-edits.mjs pb --upload --clear
//       also uploads the JSON to the card-catalogs bucket and then deletes the
//       consolidated rows from Supabase (the web keeps showing the same data).
//
//   node scripts/consolidate-card-edits.mjs pb --pull
//       only copies the bucket's cartas_pb.json into public/assets/json (after
//       "Guardar en el catálogo" on the web), so merge-cards.mjs starts from it.
//
// Options:
//   --pull          copy the bucket's JSON to the local file and stop
//   --from-bucket   start from the bucket's JSON instead of the local file
//   --drop-hidden   remove hidden cards from the JSON (by default hiding stays in Supabase)
//   --upload        upload the result to Storage (needs SUPABASE_SERVICE_ROLE_KEY)
//   --clear         delete the consolidated rows (needs --upload and SUPABASE_SERVICE_ROLE_KEY)
//
// Env (scripts/.env, or the app's .env for the URL):
//   SUPABASE_URL or VITE_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY   for --upload / --clear (reading works with VITE_SUPABASE_ANON_KEY)
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import {
  APP_DIR,
  readJson,
  writeJson,
  localCardsPath,
  positional,
  hasFlag,
  loadEnv,
  loadEnvFile,
  fetchRetry,
} from './lib/io.mjs';
import { applyCardEdits } from './lib/cardEdits.mjs';

const BUCKET = 'card-catalogs';

const format = positional(0, 'pb');
if (!['pb', 'fx'].includes(format)) {
  console.error(`Formato inválido: ${format} (usa pb o fx)`);
  process.exit(1);
}
const dry = hasFlag('--dry');
const upload = hasFlag('--upload');
const clear = hasFlag('--clear');
const fromBucket = hasFlag('--from-bucket');
const dropHidden = hasFlag('--drop-hidden');
const pull = hasFlag('--pull');

if (clear && !upload) {
  console.error('--clear borra las ediciones de Supabase: úsalo junto con --upload, para que la web siga mostrando lo mismo.');
  process.exit(1);
}
if (dry && (upload || clear)) {
  console.error('--dry no sube ni borra nada: quita --upload/--clear o quita --dry.');
  process.exit(1);
}

await loadEnv();
await loadEnvFile(path.join(APP_DIR, '.env.local'));
await loadEnvFile(path.join(APP_DIR, '.env'));

const baseUrl = (process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const readKey = serviceKey ?? process.env.VITE_SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!baseUrl || !readKey) {
  console.error('Faltan SUPABASE_URL (o VITE_SUPABASE_URL) y una clave de Supabase.');
  process.exit(1);
}
if ((upload || clear) && !serviceKey) {
  console.error('--upload y --clear necesitan SUPABASE_SERVICE_ROLE_KEY en scripts/.env.');
  process.exit(1);
}

const headers = (key) => ({ apikey: key, Authorization: `Bearer ${key}` });
const fileName = `cartas_${format}.json`;

async function rest(table, query) {
  const res = await fetchRetry(`${baseUrl}/rest/v1/${table}?${query}`, { headers: headers(readKey) });
  if (!res.ok) throw new Error(`${table}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

// --pull: the bucket's catalog becomes the local file, nothing else.
if (pull) {
  const res = await fetchRetry(`${baseUrl}/storage/v1/object/public/${BUCKET}/${fileName}?fresh=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`No se pudo bajar ${fileName} del bucket: HTTP ${res.status}`);
  const remote = await res.json();
  const count = remote?.data?.CardCatalog?.cards?.length;
  if (!Array.isArray(remote?.data?.CardCatalog?.cards)) throw new Error('El catálogo del bucket no tiene data.CardCatalog.cards');
  await writeJson(localCardsPath(format), remote);
  console.log(`Copiado ${fileName} del bucket a ${path.relative(APP_DIR, localCardsPath(format))} (${count} cartas).`);
  process.exit(0);
}

// 1. The catalog to start from.
let catalog;
if (fromBucket) {
  const res = await fetchRetry(`${baseUrl}/storage/v1/object/public/${BUCKET}/${fileName}?fresh=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`No se pudo bajar ${fileName} del bucket: HTTP ${res.status}`);
  catalog = await res.json();
  console.log(`Catálogo: ${fileName} del bucket ${BUCKET}`);
} else {
  catalog = await readJson(localCardsPath(format));
  console.log(`Catálogo: ${path.relative(APP_DIR, localCardsPath(format))}`);
}
const cards = catalog?.data?.CardCatalog?.cards;
if (!Array.isArray(cards)) throw new Error('El catálogo no tiene data.CardCatalog.cards');

// 2. The admin's edits.
const cardRows = await rest('card_overrides', `format=eq.${format}&select=card_id,data,is_new,hidden,updated_at&order=card_id`);
const reworkRows = await rest('card_rework_overrides', `format=eq.${format}&select=card_id,is_rework,updated_at&order=card_id`);
console.log(`Ediciones en Supabase: ${cardRows.length} de cartas, ${reworkRows.length} de reworks`);

if (cardRows.length === 0 && reworkRows.length === 0) {
  console.log('No hay nada que consolidar.');
  process.exit(0);
}

// 3. Apply.
const { cards: nextCards, consolidated, report } = applyCardEdits(cards, cardRows, reworkRows, { dropHidden });
catalog.data.CardCatalog.cards = nextCards;
catalog.data.CardCatalog.total = nextCards.length;

const list = (ids) => (ids.length ? ids.join(', ') : '—');
console.log(`  Editadas:            ${report.edited.length}  (${list(report.edited)})`);
console.log(`  Creadas:             ${report.created.length}  (${list(report.created)})`);
console.log(`  Reworks:             ${report.reworks.length}`);
console.log(`  Ocultas (quedan en Supabase): ${list(report.hiddenKept)}`);
if (dropHidden) console.log(`  Ocultas quitadas del JSON:    ${list(report.hiddenDropped)}`);
if (report.skippedNew.length) console.log(`  Nuevas omitidas, el catálogo ya tiene ese id: ${list(report.skippedNew)}`);
if (report.missing.length) console.log(`  Sin carta en el catálogo (se dejan en Supabase): ${list(report.missing)}`);

// 4. Write.
const outFile = dry ? localCardsPath(format).replace(/\.json$/, '.preview.json') : localCardsPath(format);
await writeJson(outFile, catalog);
console.log(`Escrito ${path.relative(APP_DIR, outFile)}`);
if (dry) process.exit(0);

// 5. Upload.
if (upload) {
  const body = await readFile(outFile);
  const res = await fetchRetry(`${baseUrl}/storage/v1/object/${BUCKET}/${fileName}`, {
    method: 'POST',
    headers: { ...headers(serviceKey), 'Content-Type': 'application/json', 'x-upsert': 'true', 'cache-control': 'max-age=60' },
    body,
  });
  if (!res.ok) throw new Error(`No se pudo subir ${fileName}: HTTP ${res.status} ${await res.text()}`);
  console.log(`Subido ${fileName} al bucket ${BUCKET}`);
}

// 6. Clear what is now in the catalog. A row edited again after it was read
//    (different updated_at) is kept, so no newer change is lost.
if (clear) {
  let deleted = 0;
  let kept = 0;
  const remove = async (table, row) => {
    const query = `format=eq.${format}&card_id=eq.${row.card_id}&updated_at=eq.${encodeURIComponent(row.updated_at)}`;
    const res = await fetchRetry(`${baseUrl}/rest/v1/${table}?${query}`, {
      method: 'DELETE',
      headers: { ...headers(serviceKey), Prefer: 'return=representation' },
    });
    if (!res.ok) throw new Error(`${table} ${row.card_id}: HTTP ${res.status} ${await res.text()}`);
    const gone = await res.json();
    if (gone.length > 0) deleted += 1;
    else kept += 1;
  };
  for (const row of consolidated.cards) await remove('card_overrides', row);
  for (const row of consolidated.reworks) await remove('card_rework_overrides', row);
  console.log(`Borradas ${deleted} ediciones de Supabase${kept ? `; ${kept} cambiaron mientras tanto y se dejaron` : ''}.`);
}
