/* Datenhaltung: alles liegt lokal auf dem Gerät (IndexedDB), keine Cloud.

   Speicher:
     buecher  { id, buch, quelle: "repo"|"eigen", ordner, stand, reihe, aktiv, fertig, weit, tier, punkte }
              buch   = Inhalt von buch.json (Titel, Szenen, Texte, Tipp-Punkte, Spiele)
              punkte = { [Szene]: [...] }, spiele = { [Szene]: {...} }
              von den Eltern gesetzte Tipp-Punkte und Spiel-Ziele (überstehen Updates)
     bilder   { id, datei, blob }
     stimmen  { id, szene, sprache, blob }     Papas/Mamas Aufnahmen
     meta     { key, value }                   Einstellungen */

const DB = "erlebnisbuch";
const VERSION = 1;
const ALT_DB = "kinderbuch";             // Datenbank der früheren Kinderbuch-App
export const REPO = "buecher/";

let versprechen = null;

function oeffne() {
  if (versprechen) return versprechen;
  versprechen = new Promise((ok, nein) => {
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      // Neue Versionen ergänzen hier nur – nie löschen.
      if (!db.objectStoreNames.contains("buecher")) db.createObjectStore("buecher", { keyPath: "id" });
      if (!db.objectStoreNames.contains("bilder")) db.createObjectStore("bilder", { keyPath: ["id", "datei"] });
      if (!db.objectStoreNames.contains("stimmen")) db.createObjectStore("stimmen", { keyPath: ["id", "szene", "sprache"] });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => { r.result.close(); versprechen = null; };
      ok(r.result);
    };
    r.onerror = () => nein(r.error || new Error("Datenbank lässt sich nicht öffnen"));
  });
  versprechen.catch(() => { versprechen = null; });
  return versprechen;
}

async function lauf(stores, modus, fn) {
  const db = await oeffne();
  return new Promise((ok, nein) => {
    const tx = db.transaction(stores, modus);
    let erg;
    tx.oncomplete = () => ok(erg);
    tx.onerror = tx.onabort = () => nein(tx.error || new Error("Speicherfehler"));
    const r = fn(tx);
    if (r && "onsuccess" in r) r.onsuccess = () => { erg = r.result; };
  });
}
const lies = (s, k) => lauf([s], "readonly", (tx) => tx.objectStore(s).get(k));
const schreib = (s, v) => lauf([s], "readwrite", (tx) => { tx.objectStore(s).put(v); });
const bereich = (id) => IDBKeyRange.bound([id], [id, []]);

/* ---------- Bücher ---------- */

export async function alleBuecher() {
  const l = (await lauf(["buecher"], "readonly", (tx) => tx.objectStore("buecher").getAll())) || [];
  return l.sort((a, b) => (a.reihe || 0) - (b.reihe || 0));
}
export const holeBuch = (id) => lies("buecher", id);
export const speichereBuch = (b) => schreib("buecher", b);

/** Einzelne Felder ändern (lesen + schreiben in einem Schritt). */
export async function aendereBuch(id, neu) {
  const db = await oeffne();
  return new Promise((ok, nein) => {
    const tx = db.transaction(["buecher"], "readwrite");
    const st = tx.objectStore("buecher");
    let erg = null;
    const g = st.get(id);
    g.onsuccess = () => { if (g.result) { erg = { ...g.result, ...neu, id }; st.put(erg); } };
    tx.oncomplete = () => ok(erg);
    tx.onerror = tx.onabort = () => nein(tx.error);
  });
}

export async function loescheBuch(id) {
  await lauf(["buecher", "bilder", "stimmen"], "readwrite", (tx) => {
    tx.objectStore("bilder").delete(bereich(id));
    tx.objectStore("stimmen").delete(bereich(id));
    tx.objectStore("buecher").delete(id);
  });
}

/* ---------- Bilder ---------- */

export const speichereBild = (id, datei, blob) => schreib("bilder", { id, datei, blob });
export async function holeBild(id, datei) { const r = await lies("bilder", [id, datei]); return r ? r.blob : null; }
export const bildNamen = (id) => lauf(["bilder"], "readonly", (tx) => tx.objectStore("bilder").getAllKeys(bereich(id)));

/** Adresse eines Bildes: aus dem Gerätespeicher, sonst direkt aus dem Netz. */
export async function bildAdresse(eintrag, datei) {
  try {
    const b = await holeBild(eintrag.id, datei);
    if (b) return URL.createObjectURL(b);
  } catch (_) { /* dann aus dem Netz */ }
  return eintrag.ordner ? REPO + eintrag.ordner + "/" + datei : "";
}
export const gibFrei = (u) => { if (u && u.startsWith("blob:")) URL.revokeObjectURL(u); };

/* ---------- Stimmen ---------- */

export const speichereStimme = (id, szene, sprache, blob) => schreib("stimmen", { id, szene, sprache, blob });
export async function holeStimme(id, szene, sprache) { const r = await lies("stimmen", [id, szene, sprache]); return r ? r.blob : null; }
export const loescheStimme = (id, szene, sprache) => lauf(["stimmen"], "readwrite", (tx) => { tx.objectStore("stimmen").delete([id, szene, sprache]); });
export const stimmenVon = async (id) => (await lauf(["stimmen"], "readonly", (tx) => tx.objectStore("stimmen").getAllKeys(bereich(id)))) || [];

/* ---------- Einstellungen ---------- */

export async function wert(key, sonst = null) { const r = await lies("meta", key); return r && r.value !== undefined ? r.value : sonst; }
export const setzeWert = (key, value) => schreib("meta", { key, value });

/* ---------- Bücher aus dem Repository ---------- */

const hol = async (u) => { const r = await fetch(u, { cache: "no-cache" }); if (!r.ok) throw new Error(r.status + " " + u); return r; };

/** Liste abgleichen: neue/geänderte Bücher eintragen (Bilder kommen danach im Hintergrund). */
export async function gleicheAb() {
  let liste;
  try { liste = await (await hol(REPO + "liste.json")).json(); } catch (_) { return false; }
  const weg = await wert("geloescht", []);
  const vorher = await wert("versteckt", []);
  let neu = false;
  for (const e of liste.buecher || []) {
    if (!e.id || weg.includes(e.id)) continue;
    const da = await holeBuch(e.id);
    if (da && da.stand === e.stand) continue;
    try {
      const buch = await (await hol(REPO + e.ordner + "/buch.json")).json();
      if (da) await lauf(["bilder"], "readwrite", (tx) => { tx.objectStore("bilder").delete(bereich(e.id)); });
      await speichereBuch({
        fertig: false, weit: 0, punkte: {}, aktiv: !vorher.includes(e.id), reihe: e.reihe, ...(da || {}),
        id: e.id, buch, quelle: "repo", ordner: e.ordner, stand: e.stand
      });
      neu = true;
    } catch (err) { console.warn("Buch nicht geladen:", e.id, err); }
  }
  return neu;
}

export const bilderEinesBuchs = (buch) => [...new Set([buch.cover && buch.cover.bild, ...buch.szenen.map((s) => s.bild)].filter(Boolean))];

/** Fehlende Bilder nach und nach aufs Gerät laden, damit alles ohne Internet geht. */
export async function ladeBilder(onStand = () => {}) {
  for (const b of await alleBuecher()) {
    if (b.quelle !== "repo") continue;
    const da = new Set(((await bildNamen(b.id)) || []).map((k) => k[1]));
    for (const d of bilderEinesBuchs(b.buch)) {
      if (da.has(d)) continue;
      try { await speichereBild(b.id, d, await (await hol(REPO + b.ordner + "/" + d)).blob()); } catch (_) { return false; }
    }
    onStand(b.id);
  }
  return true;
}

/* ---------- Übernahme aus der früheren App (nur selbst importierte Bücher) ---------- */

export async function uebernimmAlte() {
  if (await wert("altUebernommen", false)) return 0;
  let da = true;
  try { if (indexedDB.databases) da = (await indexedDB.databases()).some((d) => d.name === ALT_DB); } catch (_) { /* weiter */ }
  if (!da) { await setzeWert("altUebernommen", true); return 0; }
  const alt = await new Promise((ok) => {
    const r = indexedDB.open(ALT_DB);
    r.onupgradeneeded = () => r.transaction.abort();   // gab es nie → nicht neu anlegen
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
  });
  if (!alt) { await setzeWert("altUebernommen", true); return 0; }
  const les = (s, fn) => new Promise((ok, nein) => { const q = fn(alt.transaction([s], "readonly").objectStore(s)); q.onsuccess = () => ok(q.result); q.onerror = () => nein(q.error); });
  let n = 0;
  try {
    const meta = async (k) => { const r = await les("meta", (s) => s.get(k)); return r ? r.value : null; };
    await setzeWert("geloescht", (await meta("deletedRepoBooks")) || []);
    const buecher = await les("books", (s) => s.getAll());
    await setzeWert("versteckt", buecher.filter((b) => b.source === "repo" && b.active === false).map((b) => b.id));
    for (const b of buecher.filter((x) => x.source !== "repo")) {
      if (await holeBuch(b.id)) continue;
      const seite = (i) => les("pages", (s) => s.get([b.id, i])).then((r) => r && r.blob);
      await alsErlebnisbuch({ id: b.id, titel: b.title, untertitel: b.subtitle, seiten: b.pageCount, doppelt: b.layout === "spread", einzelnesCover: b.showCover !== false, aktiv: b.active !== false }, seite);
      n++;
    }
    await setzeWert("altUebernommen", true);
    // Die mitgelieferten Bücher der alten App gibt es hier neu: dort Platz freimachen. Eigene Bücher bleiben auch dort liegen.
    for (const b of buecher.filter((x) => x.source === "repo")) await new Promise((ok) => {
      const t = alt.transaction(["books", "pages"], "readwrite");
      t.objectStore("pages").delete(bereich(b.id));
      t.objectStore("books").delete(b.id);
      t.oncomplete = t.onerror = t.onabort = () => ok();
    });
  } finally { alt.close(); }
  return n;
}

/** Altes Seiten-Buch → Erlebnisbuch: Doppelseiten werden zu einem Bild zusammengesetzt. */
export async function alsErlebnisbuch(a, seite) {
  const szenen = [];
  let i = 0;
  let nr = 0;
  while (i < a.seiten) {
    const paar = a.doppelt && !(i === 0 && a.einzelnesCover) && i + 1 < a.seiten;
    const bl = paar ? [await seite(i), await seite(i + 1)] : [await seite(i)];
    i += paar ? 2 : 1;
    const g = await zusammen(bl.filter(Boolean));
    if (!g) continue;
    const datei = String(nr++).padStart(2, "0") + ".jpg";
    await speichereBild(a.id, datei, g.blob);
    szenen.push({ bild: datei, breite: g.breite, hoehe: g.hoehe, text: {}, punkte: [] });
  }
  if (!szenen.length) return null;
  const alle = await alleBuecher();
  const eintrag = {
    id: a.id, quelle: "eigen", reihe: alle.reduce((m, b) => Math.max(m, b.reihe || 0), 0) + 1, aktiv: a.aktiv !== false, fertig: false, weit: 0, punkte: {},
    buch: { format: "erlebnisbuch-1", titel: { de: a.titel || "Mein Buch" }, untertitel: { de: a.untertitel || "" }, farbe: "#2F7FB8", cover: { ...szenen[0], fokus: [50, 45] }, szenen: szenen.length > 1 ? szenen.slice(1) : szenen }
  };
  await speichereBuch(eintrag);
  return eintrag;
}

export async function ladeBild(blob) {
  const u = URL.createObjectURL(blob);
  try {
    const im = new Image();
    im.src = u;
    await im.decode();
    return im;
  } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
}

/** Bilder nebeneinander, längste Seite höchstens max Pixel, als JPEG. */
export async function zusammen(blobs, max = 1800) {
  const ims = [];
  for (const b of blobs) { try { ims.push(await ladeBild(b)); } catch (_) { /* kaputtes Bild überspringen */ } }
  if (!ims.length) return null;
  const h = Math.max(...ims.map((m) => m.naturalHeight));
  const br = ims.map((m) => m.naturalWidth * (h / m.naturalHeight));
  const w = br.reduce((a, b) => a + b, 0);
  const f = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * f);
  c.height = Math.round(h * f);
  const x = c.getContext("2d", { alpha: false });
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  let l = 0;
  ims.forEach((m, k) => { x.drawImage(m, l, 0, br[k] * f, h * f); l += br[k] * f; });
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.86));
  const erg = { blob, breite: c.width, hoehe: c.height };
  c.width = c.height = 0;
  return erg;
}

/** Eigene Tipp-Punkte der Eltern über die mitgelieferten legen. */
export const punkteVon = (e, szene) => (e.punkte && e.punkte[szene]) || (szene === 0 ? (e.buch.cover.punkte || []) : (e.buch.szenen[szene - 1].punkte || []));

/** Spiel einer Szene, auch wenn die Eltern das Ziel verschoben haben. */
export const spielVon = (e, szene) => (e.spiele && e.spiele[szene]) || (szene ? e.buch.szenen[szene - 1].spiel : null);

export async function speicherInfo() {
  let bytes = 0;
  await lauf(["bilder", "stimmen"], "readonly", (tx) => {
    for (const s of ["bilder", "stimmen"]) tx.objectStore(s).openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { bytes += c.value.blob ? c.value.blob.size : 0; c.continue(); } };
  });
  return bytes;
}
export async function bleibDa() { try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (_) { /* egal */ } }
