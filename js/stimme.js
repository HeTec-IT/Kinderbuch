/* Einzelne Wörter, Zahlen und Lob mit der Stimme des Geräts. Die Geschichte selbst liest die App nicht vor. */

const LANG = { de: "de-DE", pt: "pt-BR" };
let laeuft = null;      // { stopp }
let tempo = 0.92;
let lauter = 1;

export const setzeTempo = (t) => { tempo = t; };
export const setzeStimmeLaut = (v) => { lauter = v; };
export const kannSprechen = () => "speechSynthesis" in window;

function besteStimme(sprache) {
  const l = LANG[sprache] || sprache;
  const v = speechSynthesis.getVoices().filter((x) => x.lang.replace("_", "-").toLowerCase().startsWith(l.toLowerCase()) || x.lang.slice(0, 2).toLowerCase() === l.slice(0, 2));
  const punkte = (x) => (/premium|enhanced|erweitert/i.test(x.name + x.voiceURI) ? 4 : 0) + (x.lang.replace("_", "-") === l ? 3 : 0) + (/anna|luciana|petra|helena|siri/i.test(x.name) ? 2 : 0) + (x.localService ? 1 : 0);
  return v.sort((a, b) => punkte(b) - punkte(a))[0] || null;
}
if (kannSprechen()) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; } catch (_) { /* egal */ } }

export function still() {
  if (laeuft) { const l = laeuft; laeuft = null; l.stopp(); }
  if (kannSprechen()) try { speechSynthesis.cancel(); } catch (_) { /* egal */ }
}
export const spricht = () => !!laeuft;

/** Wort sprechen. Promise endet, wenn fertig/abgebrochen. */
export function sprich(text, sprache = "de", { hoehe = 1.06 } = {}) {
  still();
  if (!kannSprechen() || !text || lauter === 0) return Promise.resolve(false);
  return new Promise((ok) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG[sprache] || sprache;
    const st = besteStimme(sprache);
    if (st) u.voice = st;
    u.rate = tempo;
    u.pitch = hoehe;
    u.volume = lauter;
    let fertig = false;
    const ende = (erg) => { if (fertig) return; fertig = true; clearTimeout(wache); if (laeuft && laeuft.u === u) laeuft = null; ok(erg); };
    // Sicherheitsnetz: manche Geräte melden das Ende nicht
    const wache = setTimeout(() => ende(false), 4000 + text.length * 130);
    u.onend = () => ende(true);
    u.onerror = () => ende(false);
    laeuft = { u, stopp: () => ende(false) };
    speechSynthesis.speak(u);
  });
}

const ZAHL = { de: ["", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"], pt: ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"] };
export const zahlwort = (n, s) => (ZAHL[s] || ZAHL.de)[n] || String(n);
