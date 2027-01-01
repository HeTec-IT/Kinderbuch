/* Neue Bücher aufs Gerät holen: ZIP von ChatGPT, einzelne Bilder + Text, PDF. Dazu Sichern & Wiederherstellen. */
import { readZip, buildZip } from "./zip.js";
import { KLAENGE, KLANG_LISTE } from "./klang.js";
import { STIMMUNGEN } from "./teilchen.js";
import { DECKEN_LISTE } from "./spiele.js";
import { alleBuecher, holeBuch, speichereBuch, speichereBild, holeBild, bildNamen, zusammen, alsErlebnisbuch, loescheBuch, stimmenVon, holeStimme, speichereStimme, aendereBuch, wert, setzeWert } from "./daten.js";

/** Fehler mit Text, den man versteht. */
export class Klartext extends Error {}

const IST_BILD = (n) => /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(n);
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", heic: "image/heic", heif: "image/heif" };
const kurz = (n) => n.split("/").pop();
const stamm = (n) => kurz(n).replace(/\.[^.]+$/, "").toLowerCase();
export const nachName = (a, b) => a.name.localeCompare(b.name, "de", { numeric: true, sensitivity: "base" });
const neueId = () => "eigen-" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

/* ---------- Text von ChatGPT → Buch ---------- */

/** Findet das JSON auch in einer kopierten Antwort mit Drumherum-Text. */
export function liesText(text) {
  const roh = String(text || "");
  const a = roh.indexOf("{"), b = roh.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Klartext("In dem Text steckt kein Buch. Bitte den ganzen Codeblock von ChatGPT kopieren, von der ersten { bis zur letzten }.");
  const j = roh.slice(a, b + 1);
  const versuche = [j, j.replace(/,\s*([}\]])/g, "$1"), j.replace(/[\u201C\u201D\u201E]/g, '"').replace(/,\s*([}\]])/g, "$1")];
  for (const v of versuche) { try { return JSON.parse(v); } catch (_) { /* nächster Versuch */ } }
  throw new Klartext("Der Text von ChatGPT ist nicht vollständig. Schreib ChatGPT: „Gib mir die ganze buch.json noch einmal in einem Codeblock.“");
}

const sprachText = (t) => {
  if (!t) return {};
  if (typeof t === "string") return { de: t };
  const o = {};
  for (const s of ["de", "pt"]) if (typeof t[s] === "string" && t[s].trim()) o[s] = t[s].trim();
  if (!o.de && o.pt === undefined) { const e = Object.values(t).find((x) => typeof x === "string"); if (e) o.de = e; }
  return o;
};
const zahl = (v, a, b, sonst) => { const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v; return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : sonst; };

/** Alles prüfen und geradeziehen. Gibt { buch, hinweise } zurück. */
export function pruefeBuch(r, anzahlBilder = Infinity) {
  if (!r || typeof r !== "object") throw new Klartext("Das ist kein Buch.");
  const liste = r.szenen || r.seiten || r.scenes;
  if (!Array.isArray(liste) || !liste.length) throw new Klartext("In dem Buch stehen keine Szenen. Bitte ChatGPT noch einmal nach der ganzen buch.json fragen.");
  const hinweise = [];
  const tonListe = new Set(KLANG_LISTE);
  // Manche Antworten geben 0–1 statt 0–100 an
  const zahlen = JSON.stringify(liste.map((s) => [(s.punkte || []).map((p) => [p.x, p.y]), s.spiel && [s.spiel.x, s.spiel.y, s.spiel.ziele]])).match(/[\d.]+/g) || [];
  const mal = zahlen.length && zahlen.every((z) => +z <= 1) ? 100 : 1;
  const ton = (t, wo) => { const k = String(t || "").toLowerCase().trim().split(/[\s(]/)[0]; if (tonListe.has(k)) return k; if (t) hinweise.push(`${wo}: Klang „${t}“ gibt es nicht, dafür kommt „Zauber“.`); return "zauber"; };
  const punkt = (p, wo) => {
    const x = zahl(p.x, 0, 100 / mal, null), y = zahl(p.y, 0, 100 / mal, null);
    if (x === null || y === null) return null;
    return { x: +(x * mal).toFixed(1), y: +(y * mal).toFixed(1), r: +(zahl(p.r, 0, 40, 10 / mal) * (mal > 1 && p.r <= 1 ? mal : 1)).toFixed(1) || 10, ton: ton(p.ton, wo), wort: sprachText(p.wort || p.name) };
  };
  const szenen = liste.map((s, i) => {
    const wo = "Szene " + (i + 1);
    const n = { bild: String(s.bild || ""), text: sprachText(s.text), punkte: (Array.isArray(s.punkte) ? s.punkte : []).map((p) => punkt(p, wo)).filter(Boolean).slice(0, 12) };
    for (const k of ["titel", "mitmachen"]) { const t = sprachText(s[k]); if (t.de || t.pt) n[k] = t; }
    if (STIMMUNGEN.includes(s.stimmung)) n.stimmung = s.stimmung;
    const sp = s.spiel;
    if (sp && typeof sp === "object") {
      const art = String(sp.art || "").toLowerCase().replace("zähle", "zaehle");
      const q = { art, frage: sprachText(sp.frage), r: zahl(sp.r, 5, 30, 13) };
      if (sp.ton) q.ton = ton(sp.ton, wo);
      if (sp.x !== undefined) { q.x = zahl(sp.x, 0, 100 / mal, 50 / mal) * mal; q.y = zahl(sp.y, 0, 100 / mal, 50 / mal) * mal; }
      if (Array.isArray(sp.ziele)) q.ziele = sp.ziele.map((z) => (Array.isArray(z) ? z : [z.x, z.y])).map(([x, y]) => [zahl(x, 0, 100 / mal, 50 / mal) * mal, zahl(y, 0, 100 / mal, 50 / mal) * mal]).slice(0, 12);
      if (sp.anzahl) q.anzahl = Math.round(zahl(sp.anzahl, 1, 10, 3));
      if (q.ziele && q.anzahl > q.ziele.length) q.anzahl = q.ziele.length;
      if (art === "wische") q.decke = DECKEN_LISTE.includes(sp.decke) ? sp.decke : "nebel";
      if (art === "bringe") q.ding = [...String(sp.ding || "⭐")].slice(0, 7).join("");
      const ok = (q.frage.de || q.frage.pt) && (art === "wische" || (art === "reihenfolge" ? q.ziele && q.ziele.length > 1 : (["finde", "bringe"].includes(art) && q.x !== undefined) || (art === "zaehle" && (q.x !== undefined || (q.ziele && q.ziele.length)))));
      if (ok) n.spiel = q; else hinweise.push(`${wo}: Das Spiel war unvollständig und fehlt.`);
    }
    return n;
  });
  const titel = sprachText(r.titel || r.title);
  if (!titel.de && !titel.pt) titel.de = "Neues Buch";
  const c = r.cover && typeof r.cover === "object" ? r.cover : { bild: typeof r.cover === "string" ? r.cover : "" };
  const buch = {
    format: "erlebnisbuch-1", titel, untertitel: sprachText(r.untertitel),
    ort: ["ballon", "haus", "pilz", "rakete", "baum"].includes(r.ort) ? r.ort : "", farbe: /^#[0-9a-f]{6}$/i.test(r.farbe || "") ? r.farbe : "#2F7FB8",
    cover: { bild: String(c.bild || ""), fokus: Array.isArray(c.fokus) && c.fokus.length === 2 ? c.fokus.map((v) => zahl(v, 0, 100, 50)) : [50, 42], punkte: (c.punkte || []).map((p) => punkt(p, "Titelbild")).filter(Boolean) },
    szenen
  };
  if (anzahlBilder < szenen.length) throw new Klartext(`Das Buch hat ${szenen.length} Szenen, es ${anzahlBilder === 1 ? "ist aber nur ein Bild" : `sind aber nur ${anzahlBilder} Bilder`} da. Bitte die fehlenden Bilder dazu wählen.`);
  return { buch, hinweise };
}

/** Buch + Bilder speichern. bilder: [{ name, blob }] in der richtigen Reihenfolge. */
export async function legeAn(buch, bilder, onStand = () => {}) {
  const id = neueId();
  const nachStamm = new Map(bilder.map((b) => [stamm(b.name), b]));
  const wunsch = [buch.cover.bild, ...buch.szenen.map((s) => s.bild)];
  const passt = buch.szenen.every((s) => s.bild && nachStamm.has(stamm(s.bild)));
  // Namen passen nicht? Dann nach Reihenfolge: ein Bild mehr als Szenen = das erste ist das Titelbild.
  const extra = bilder.length > buch.szenen.length ? 1 : 0;
  const hole = (i) => (passt ? (i === 0 ? nachStamm.get(stamm(wunsch[0] || "")) || bilder.find((b) => /^(00|cover|titel)/i.test(kurz(b.name))) || nachStamm.get(stamm(wunsch[1])) : nachStamm.get(stamm(wunsch[i]))) : i === 0 ? bilder[0] : bilder[i - 1 + extra]);
  try {
    for (let i = 0; i <= buch.szenen.length; i++) {
      onStand(`Bild ${i + 1} von ${buch.szenen.length + 1} …`);
      const q = hole(i);
      const g = q && (await zusammen([q.blob], 1600));
      if (!g) throw new Klartext(`Das Bild für ${i ? "Szene " + i : "den Titel"} lässt sich nicht lesen. Bitte als PNG oder JPG speichern.`);
      const datei = String(i).padStart(2, "0") + ".jpg";
      await speichereBild(id, datei, g.blob);
      Object.assign(i ? buch.szenen[i - 1] : buch.cover, { bild: datei, breite: g.breite, hoehe: g.hoehe });
    }
    const alle = await alleBuecher();
    const e = { id, buch, quelle: "eigen", reihe: Math.min(0, ...alle.map((b) => b.reihe || 0)) - 1, aktiv: true, fertig: false, weit: 0, punkte: {}, spiele: {} };
    await speichereBuch(e);
    return e;
  } catch (err) { await loescheBuch(id).catch(() => {}); throw err; }
}

/** Dateien aus der Auswahl sortieren. Ergebnis: { art, … } */
export async function sichte(dateien) {
  const erg = { bilder: [], text: "", pdf: null, sicherung: null };
  for (const f of dateien) {
    const n = f.name || "";
    if (/\.zip$/i.test(n) || /zip/.test(f.type)) {
      let z;
      try { z = await readZip(f); } catch (_) { throw new Klartext("Die ZIP-Datei lässt sich nicht öffnen. Bitte noch einmal herunterladen."); }
      const namen = [...z.entries.keys()].filter((k) => !/(^|\/)(__MACOSX|\.)/.test(k) && !k.endsWith("/"));
      if (namen.includes("sicherung.json")) { erg.sicherung = { art: "neu", z }; return erg; }
      if (namen.includes("manifest.json") && namen.some((k) => k.startsWith("books/"))) { erg.sicherung = { art: "alt", z }; return erg; }
      for (const k of namen) {
        const typ = MIME[k.split(".").pop().toLowerCase()];
        if (IST_BILD(k)) erg.bilder.push({ name: kurz(k), blob: await z.getBlob(k, typ) });
        else if (/\.(json|txt|md)$/i.test(k)) { const t = await (await z.getBlob(k, "text/plain")).text(); if (/szenen|scenes/.test(t)) erg.text = t; }
      }
    } else if (/\.pdf$/i.test(n) || f.type === "application/pdf") erg.pdf = f;
    else if (IST_BILD(n) || f.type.startsWith("image/")) erg.bilder.push({ name: n || "bild.png", blob: f });
    else if (/\.(json|txt|md)$/i.test(n) || /json|text/.test(f.type)) erg.text = await f.text();
  }
  erg.bilder.sort(nachName);
  return erg;
}

/* ---------- PDF: jede Seite wird eine Szene ---------- */
export async function ausPdf(datei, titel, onStand = () => {}) {
  const { openPdfFile, analyzePdf, renderDescriptor, canvasToBlob, releaseCanvas } = await import("./pdf-tools.js");
  let doc;
  try { doc = await openPdfFile(datei); } catch (_) { throw new Klartext("Die PDF lässt sich nicht öffnen. Liegt sie schon auf dem Gerät? In der Dateien-App einmal antippen und dann noch einmal versuchen."); }
  const info = await analyzePdf(doc, "single");
  const id = neueId();
  const seiten = new Map();
  const texte = [];
  for (let i = 0; i < info.pages.length; i++) {
    onStand(`Seite ${i + 1} von ${info.pages.length} …`);
    const c = await renderDescriptor(doc, info.pages[i], { longSide: 1800 });
    seiten.set(i, await canvasToBlob(c, "image/jpeg", 0.88));
    releaseCanvas(c);
    try { const t = await (await doc.getPage(i + 1)).getTextContent(); texte.push(t.items.map((x) => x.str).join(" ").replace(/\s+/g, " ").trim()); } catch (_) { texte.push(""); }
  }
  const e = await alsErlebnisbuch({ id, titel: titel || datei.name.replace(/\.pdf$/i, ""), seiten: info.pages.length }, async (i) => seiten.get(i));
  if (!e) throw new Klartext("In der PDF sind keine Seiten.");
  // Text steht schon im Bild: nicht doppelt zeigen, aber vorlesen können
  e.buch.szenen.forEach((s, i) => { const t = texte[info.pages.length > 1 ? i + 1 : i]; if (t && t.length > 12) { s.text = { de: t }; s.textVersteckt = true; } });
  await speichereBuch(e);
  return e;
}

/* ---------- Sichern & Wiederherstellen ---------- */
export async function sichere(onStand = () => {}) {
  const teile = [], buecher = [];
  for (const b of await alleBuecher()) {
    const e = { ...b };
    if (b.quelle === "eigen") for (const [, d] of (await bildNamen(b.id)) || []) teile.push({ name: `bilder/${b.id}/${d}`, data: await holeBild(b.id, d) });
    else delete e.buch;
    e.stimmen = [];
    for (const [, sz, sp] of await stimmenVon(b.id)) { const bl = await holeStimme(b.id, sz, sp); const n = `stimmen/${b.id}/${sz}_${sp}`; e.stimmen.push({ szene: sz, sprache: sp, datei: n, typ: bl.type }); teile.push({ name: n, data: bl }); }
    buecher.push(e);
  }
  const meta = { format: "erlebnisbuch-sicherung-1", am: new Date().toISOString(), buecher, geloescht: await wert("geloescht", []) };
  const zip = await buildZip([{ name: "sicherung.json", data: JSON.stringify(meta) }, ...teile], (a, b) => onStand(`Datei ${a} von ${b} …`));
  return { blob: zip, name: `Buecherwelt-Sicherung-${new Date().toISOString().slice(0, 10)}.zip` };
}

export async function stelleHer({ art, z }, onStand = () => {}) {
  let n = 0;
  if (art === "alt") {
    const m = JSON.parse(await (await z.getBlob("manifest.json", "application/json")).text());
    for (const b of m.books || []) {
      if (String(b.id).startsWith("repo-") || (await holeBuch(b.id))) continue;
      onStand(`„${b.title}“ …`);
      const ok = await alsErlebnisbuch({ id: b.id, titel: b.title, untertitel: b.subtitle, seiten: b.pageCount, doppelt: b.layout === "spread", einzelnesCover: b.showCover !== false, aktiv: b.active !== false }, (i) => z.getBlob(`books/${b.id}/pages/${String(i + 1).padStart(3, "0")}.jpg`, "image/jpeg"));
      if (ok) n++;
    }
    return n;
  }
  const m = JSON.parse(await (await z.getBlob("sicherung.json", "application/json")).text());
  if (!Array.isArray(m.buecher)) throw new Klartext("Diese Sicherung ist beschädigt.");
  for (const b of m.buecher) {
    if (typeof b.id !== "string") continue;
    const da = await holeBuch(b.id);
    const { stimmen = [], ...e } = b;
    if (b.quelle === "eigen") {
      if (!b.buch) continue;
      onStand(`„${(b.buch.titel && b.buch.titel.de) || "Buch"}“ …`);
      for (const k of z.entries.keys()) if (k.startsWith(`bilder/${b.id}/`)) await speichereBild(b.id, kurz(k), await z.getBlob(k, "image/jpeg"));
      await speichereBuch(e);
    } else if (da) await aendereBuch(b.id, { fertig: !!e.fertig, weit: e.weit || 0, tier: e.tier || da.tier, punkte: e.punkte || {}, spiele: e.spiele || {}, aktiv: e.aktiv !== false, reihe: e.reihe });
    else continue;
    for (const s of stimmen) await speichereStimme(b.id, s.szene, s.sprache, await z.getBlob(s.datei, s.typ || "audio/mp4"));
    n++;
  }
  if (Array.isArray(m.geloescht)) await setzeWert("geloescht", m.geloescht);
  return n;
}

/** Datei an das Gerät übergeben: Teilen-Menü (iPad) oder Download. */
export async function gibDatei(blob, name) {
  const f = new File([blob], name, { type: blob.type || "application/zip" });
  if (navigator.canShare && navigator.canShare({ files: [f] }) && /iPad|iPhone|Android|Macintosh/.test(navigator.userAgent) && "ontouchend" in document) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export { KLAENGE };
