// ─────────────────────────────────────────────────────────────
//  Úschovna pro rozšíření Seriálový Switcher.
//
//  S Hubem to nemá nic společného, jen to jede na tomtéž stroji –
//  je to hloupá schránka: ulož blok pod klíč, vrať blok podle klíče.
//
//  ZÁMĚRNĚ NEVÍ, CO UKLÁDÁ. Rozšíření si ze synchronizačního kódu
//  odvodí zvlášť `id` (adresa schránky) a zvlášť šifrovací klíč,
//  a posílá sem hotový šifrovaný blok. Na disk tedy dopadnou jen
//  nečitelná data – přístupové klíče k DeepL, Gemini a AniListu
//  se sem v čitelné podobě nikdy nedostanou. Kdyby někdo ten
//  soubor získal, bez kódu z něj nic nevytáhne.
//
//  Zápis přes dočasný soubor a přejmenování, stejně jako u přátel:
//  když se to sekne v půlce, původní obsah zůstane celý.
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ADRESAR = process.env.GH_SVS_SYNC || path.join(__dirname, 'data', 'svs-sync');

// Blok je šifrovaný base64, takže poroste rychleji než původní JSON.
// 256 kB pokryje i hodně velký seznam zhlédnutých dílů.
const MAX_BLOK = 256 * 1024;
// Adresy jsou 128bitové, takže se nedají uhodnout. Strop je jen proti
// tomu, aby někdo, kdo endpoint najde, nezaplnil disk.
const MAX_SCHRANEK = 500;

// Jediná ochrana proti průchodu adresářem – id smí být POUZE hex.
// Nikdy nesestavovat cestu z neověřeného řetězce.
const PLATNE_ID = /^[0-9a-f]{32}$/;

function cesta(id) {
  return path.join(ADRESAR, id + '.json');
}

function pocetSchranek() {
  try { return fs.readdirSync(ADRESAR).length; }
  catch (e) { return 0; }
}

export function nacti(id) {
  if (!PLATNE_ID.test(id)) return { chyba: 'Neplatné id.' };
  let raw;
  try { raw = fs.readFileSync(cesta(id), 'utf8'); }
  catch (e) { return { prazdne: true }; }      // ještě nikdy neuloženo
  try {
    const d = JSON.parse(raw);
    return { ts: d.ts || 0, blob: d.blob || '', iv: d.iv || '' };
  } catch (e) {
    // Poškozený soubor se tváří jako prázdná schránka. Přepíše ho
    // první zápis; házet chybu by znamenalo, že se klient zasekne.
    return { prazdne: true };
  }
}

export function uloz(id, ts, blob, iv) {
  if (!PLATNE_ID.test(id)) return { chyba: 'Neplatné id.' };
  if (typeof blob !== 'string' || typeof iv !== 'string') return { chyba: 'Chybí data.' };
  if (blob.length > MAX_BLOK) return { chyba: 'Blok je příliš velký.' };

  const jeNovy = !fs.existsSync(cesta(id));
  if (jeNovy && pocetSchranek() >= MAX_SCHRANEK) {
    return { chyba: 'Úschovna je plná.' };
  }

  const tmp = cesta(id) + '.tmp';
  try {
    fs.mkdirSync(ADRESAR, { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify({ ts: Number(ts) || Date.now(), blob, iv }), 'utf8');
    fs.renameSync(tmp, cesta(id));
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (e2) {}
    return { chyba: 'Zápis selhal.' };
  }
  return { ok: true };
}

export function smaz(id) {
  if (!PLATNE_ID.test(id)) return { chyba: 'Neplatné id.' };
  try { fs.unlinkSync(cesta(id)); } catch (e) {}
  return { ok: true };
}
