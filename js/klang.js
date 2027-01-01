/* Alle Klänge der App. Sie werden live im Browser erzeugt (Web Audio) –
   keine Tondateien, kein Internet nötig. Neuer Klang? Einfach unten in KLAENGE ergänzen. */

let ctx = null;
let master = null;
let laut = 0.8;
let rausch = null;

const A = () => ctx.currentTime + 0.01;
const zufall = (a, b) => a + Math.random() * (b - a);

export function starteAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    tonSitzung();
    ctx = new AC();
    baueMaster(ctx);
  }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
}

/** iPad: Ton auch im Stumm-Modus */
function tonSitzung() { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (_) { /* nur neuere Geräte */ } }

function baueMaster(c) {
  const begrenzer = c.createDynamicsCompressor();
  begrenzer.threshold.value = -12;
  begrenzer.ratio.value = 8;
  begrenzer.attack.value = 0.003;
  begrenzer.connect(c.destination);
  master = c.createGain();
  master.gain.value = laut;
  master.connect(begrenzer);
  const n = c.sampleRate * 2;
  rausch = c.createBuffer(1, n, c.sampleRate);
  const d = rausch.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
}

export function setzeLautstaerke(v) {
  laut = Math.max(0, Math.min(1, v));
  if (master) master.gain.value = laut;
}

/* ---------- Bausteine ---------- */

/** Hüllkurve: an (attack), halten, aus (release) */
function huelle(t, dauer, pegel, an = 0.008, aus = null) {
  const g = ctx.createGain();
  const a = aus === null ? dauer * 0.7 : aus;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(pegel, t + an);
  g.gain.setValueAtTime(pegel, Math.max(t + an, t + dauer - a));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  return g;
}

/** Ton: f = Zahl oder Liste [[Zeit 0–1, Hz], …] */
function ton(t, dauer, f, { art = "sine", pegel = 0.3, an, aus, filter, q = 1, filterArt = "lowpass", vib = 0, vibHz = 6, ziel } = {}) {
  const o = ctx.createOscillator();
  o.type = art;
  const kurve = Array.isArray(f) ? f : [[0, f]];
  o.frequency.setValueAtTime(kurve[0][1], t);
  for (let i = 1; i < kurve.length; i++) o.frequency.exponentialRampToValueAtTime(Math.max(1, kurve[i][1]), t + kurve[i][0] * dauer);
  if (vib) {
    const l = ctx.createOscillator();
    const lg = ctx.createGain();
    l.frequency.value = vibHz;
    lg.gain.value = vib;
    l.connect(lg).connect(o.frequency);
    l.start(t);
    l.stop(t + dauer + 0.05);
  }
  const g = huelle(t, dauer, pegel, an, aus);
  let k = o;
  if (filter) {
    const b = ctx.createBiquadFilter();
    b.type = filterArt;
    b.Q.value = q;
    const fk = Array.isArray(filter) ? filter : [[0, filter]];
    b.frequency.setValueAtTime(fk[0][1], t);
    for (let i = 1; i < fk.length; i++) b.frequency.exponentialRampToValueAtTime(fk[i][1], t + fk[i][0] * dauer);
    o.connect(b);
    k = b;
  }
  k.connect(g).connect(ziel || master);
  o.start(t);
  o.stop(t + dauer + 0.05);
}

/** Rauschen durch ein Filter – Wind, Wasser, Klatschen … */
function rausche(t, dauer, f, { pegel = 0.3, q = 1, art = "bandpass", an, aus, ziel } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = rausch;
  s.loop = true;
  const b = ctx.createBiquadFilter();
  b.type = art;
  b.Q.value = q;
  const fk = Array.isArray(f) ? f : [[0, f]];
  b.frequency.setValueAtTime(fk[0][1], t);
  for (let i = 1; i < fk.length; i++) b.frequency.exponentialRampToValueAtTime(fk[i][1], t + fk[i][0] * dauer);
  const g = huelle(t, dauer, pegel, an, aus);
  s.connect(b).connect(g).connect(ziel || master);
  s.start(t, Math.random());
  s.stop(t + dauer + 0.05);
}

/** Stimme: Sägezahn durch zwei Formanten – klingt wie „ah“, „wau“, „miau“ */
function stimme(t, dauer, f, formanten, { pegel = 0.5, an = 0.02, aus, art = "sawtooth", vib = 0, vibHz = 6 } = {}) {
  for (const [kurve, q, anteil] of formanten) {
    ton(t, dauer, f, { art, pegel: pegel * anteil, an, aus, filter: kurve, q, filterArt: "bandpass", vib, vibHz });
  }
}

const glocken = (t, hz, pegel = 0.25, dauer = 1.2) => {
  ton(t, dauer, hz, { pegel, aus: dauer * 0.95, an: 0.003 });
  ton(t, dauer * 0.6, hz * 2.76, { pegel: pegel * 0.35, aus: dauer * 0.55, an: 0.002 });
  ton(t, dauer * 0.3, hz * 5.4, { pegel: pegel * 0.15, aus: dauer * 0.28, an: 0.002 });
};
const stab = (t, hz, pegel = 0.35) => {
  ton(t, 0.5, hz, { pegel, aus: 0.48, an: 0.002 });
  ton(t, 0.12, hz * 4, { pegel: pegel * 0.4, aus: 0.11, an: 0.002 });
};
const plopp = (t, h = 1, pegel = 0.5) => ton(t, 0.13, [[0, 260 * h], [1, 820 * h]], { pegel, aus: 0.09, an: 0.004 });

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
let melodieSchritt = 0;

/* ---------- Die Klänge ---------- */

export const KLAENGE = {
  /* Tiere */
  hund: { name: "Hund", f: (t) => { for (const d of [0, 0.28]) { stimme(t + d, 0.17, [[0, 210], [0.3, 420], [1, 170]], [[[[0, 500], [0.3, 1100], [1, 450]], 3, 1], [[[0, 1500], [1, 1100]], 4, 0.6]], { pegel: 0.9, an: 0.012, aus: 0.09 }); rausche(t + d, 0.07, 1400, { pegel: 0.18, q: 0.8 }); } } },
  katze: { name: "Katze", f: (t) => stimme(t, 0.75, [[0, 480], [0.25, 760], [0.6, 700], [1, 420]], [[[[0, 700], [0.35, 1700], [1, 800]], 5, 0.9], [[[0, 2400], [0.35, 3000], [1, 2200]], 6, 0.5]], { pegel: 0.6, an: 0.09, aus: 0.3, vib: 10 }) },
  schnurren: { name: "Schnurren", f: (t) => { for (let i = 0; i < 34; i++) { const z = t + i * 0.045; rausche(z, 0.04, 180 + 50 * Math.sin(i / 5), { pegel: 0.9 * (i % 17 < 14 ? 1 : 0.25), q: 1.4, aus: 0.03 }); } } },
  maus: { name: "Maus", f: (t) => { for (const d of [0, 0.14, 0.3]) ton(t + d, 0.09, [[0, 2100], [0.5, 3000], [1, 2300]], { pegel: 0.18, aus: 0.05 }); } },
  ente: { name: "Ente", f: (t) => { for (const d of [0, 0.25, 0.46]) stimme(t + d, 0.17, [[0, 300], [0.2, 260], [1, 190]], [[1150, 5, 1], [2300, 6, 0.55]], { pegel: 0.75, an: 0.012, aus: 0.08, art: "sawtooth" }); } },
  vogel: { name: "Vogel", f: (t) => { let z = t; for (let i = 0; i < 5; i++) { const h = zufall(2300, 3300); ton(z, 0.11, [[0, h], [0.5, h * 1.25], [1, h * 0.9]], { pegel: 0.14, aus: 0.06 }); z += zufall(0.1, 0.2); } } },
  eule: { name: "Eule", f: (t) => { ton(t, 0.28, [[0, 380], [1, 350]], { pegel: 0.35, an: 0.06, aus: 0.14 }); ton(t + 0.42, 0.7, [[0, 400], [0.3, 430], [1, 340]], { pegel: 0.38, an: 0.1, aus: 0.4, vib: 5, vibHz: 7 }); } },
  kuh: { name: "Kuh", f: (t) => stimme(t, 1.2, [[0, 120], [0.25, 165], [0.7, 155], [1, 105]], [[[[0, 260], [0.3, 620], [1, 320]], 3, 1], [[[0, 700], [0.3, 1100], [1, 700]], 4, 0.4]], { pegel: 0.95, an: 0.14, aus: 0.5 }) },
  schaf: { name: "Schaf", f: (t) => stimme(t, 0.85, [[0, 330], [1, 290]], [[900, 4, 1], [1900, 5, 0.5]], { pegel: 0.65, an: 0.05, aus: 0.3, vib: 26, vibHz: 9 }) },
  schwein: { name: "Schwein", f: (t) => { for (const d of [0, 0.24, 0.42]) { stimme(t + d, 0.15, [[0, 130], [1, 95]], [[420, 3, 1], [1000, 4, 0.5]], { pegel: 0.9, an: 0.01, aus: 0.07 }); rausche(t + d, 0.14, 620, { pegel: 0.3, q: 2, aus: 0.07 }); } } },
  frosch: { name: "Frosch", f: (t) => { for (const d of [0, 0.36]) for (let i = 0; i < 8; i++) stimme(t + d + i * 0.024, 0.022, 150 + i * 14, [[720, 4, 1], [1500, 5, 0.5]], { pegel: 0.9, an: 0.003, aus: 0.012 }); } },
  igel: { name: "Igel", f: (t) => { for (let i = 0; i < 6; i++) rausche(t + i * 0.12, 0.08, [[0, 1700], [1, 2900]], { pegel: 0.22, q: 2.5, aus: 0.05 }); } },
  hase: { name: "Hase", f: (t) => { for (const d of [0, 0.2, 0.4]) ton(t + d, 0.16, [[0, 300], [0.5, 560], [1, 380]], { pegel: 0.35, aus: 0.08, art: "triangle" }); } },
  reh: { name: "Reh", f: (t) => stimme(t, 0.45, [[0, 560], [0.4, 680], [1, 540]], [[1100, 4, 0.8], [2300, 5, 0.4]], { pegel: 0.42, an: 0.06, aus: 0.2, vib: 14, vibHz: 8 }) },
  fuchs: { name: "Fuchs", f: (t) => { for (const d of [0, 0.2, 0.38]) stimme(t + d, 0.13, [[0, 620], [0.4, 980], [1, 560]], [[1500, 3, 0.9], [2700, 4, 0.5]], { pegel: 0.5, an: 0.01, aus: 0.07 }); } },
  elefant: { name: "Elefant", f: (t) => stimme(t, 0.95, [[0, 260], [0.25, 540], [0.7, 620], [1, 420]], [[1000, 2, 1], [2100, 3, 0.7]], { pegel: 0.55, an: 0.07, aus: 0.35, vib: 28, vibHz: 17 }) },
  drache: { name: "Dino / Drache", f: (t) => { stimme(t, 0.8, [[0, 95], [0.3, 150], [1, 70]], [[[[0, 320], [0.35, 900], [1, 300]], 2.5, 1], [1700, 4, 0.3]], { pegel: 1, an: 0.06, aus: 0.4, vib: 14, vibHz: 24 }); rausche(t, 0.7, [[0, 400], [0.4, 1100], [1, 300]], { pegel: 0.25, q: 1, aus: 0.4 }); } },
  biene: { name: "Biene", f: (t) => ton(t, 1.1, [[0, 210], [0.3, 250], [0.6, 205], [1, 260]], { art: "sawtooth", pegel: 0.24, an: 0.12, aus: 0.3, filter: 1500, vib: 12, vibHz: 20 }) },
  loewe: { name: "Löwe", f: (t) => { stimme(t, 1.25, [[0, 78], [0.3, 138], [1, 58]], [[[[0, 340], [0.35, 860], [1, 300]], 2, 1], [[[0, 1000], [0.35, 1750], [1, 800]], 3, 0.4]], { pegel: 1, an: 0.1, aus: 0.6, vib: 15, vibHz: 29 }); rausche(t, 1.15, [[0, 300], [0.35, 950], [1, 240]], { pegel: 0.35, q: 0.8, an: 0.1, aus: 0.6 }); } },
  tiger: { name: "Tiger (Fauchen)", f: (t) => { stimme(t, 0.75, [[0, 130], [0.2, 235], [1, 100]], [[[[0, 600], [0.25, 1150], [1, 500]], 2, 1], [2100, 3, 0.4]], { pegel: 0.9, an: 0.04, aus: 0.4, vib: 32, vibHz: 41 }); rausche(t, 0.8, [[0, 1500], [0.3, 3200], [1, 1200]], { pegel: 0.35, q: 0.7, an: 0.04, aus: 0.45 }); } },
  affe: { name: "Affe", f: (t) => { [0, 0.17, 0.34, 0.5, 0.63, 0.76].forEach((d, i) => stimme(t + d, i < 3 ? 0.14 : 0.1, [[0, 340 + i * 60], [0.4, 520 + i * 85], [1, 360 + i * 60]], [[i < 3 ? 480 : 1050, 3, 1], [i < 3 ? 900 : 1900, 4, 0.5]], { pegel: 0.7, an: 0.015, aus: 0.06 })); } },
  baer: { name: "Bär (Brummen)", f: (t) => stimme(t, 1.05, [[0, 74], [0.35, 108], [0.7, 92], [1, 64]], [[[[0, 260], [0.4, 520], [1, 240]], 2.2, 1], [[[0, 700], [0.4, 1000], [1, 600]], 3, 0.3]], { pegel: 1, an: 0.12, aus: 0.45, vib: 7, vibHz: 21 }) },
  pferd: { name: "Pferd", f: (t) => { stimme(t, 1.15, [[0, 620], [0.15, 1080], [0.5, 820], [1, 380]], [[1400, 2.5, 0.9], [2700, 4, 0.5]], { pegel: 0.55, an: 0.05, aus: 0.4, vib: 85, vibHz: 11 }); rausche(t + 1.05, 0.3, 700, { pegel: 0.3, q: 0.8, aus: 0.2 }); } },
  esel: { name: "Esel (I-aah)", f: (t) => { for (const [d, k] of [[0, 1], [0.95, 0.8]]) { stimme(t + d, 0.34, [[0, 480], [1, 690]], [[420, 4, 0.7], [2300, 5, 0.8]], { pegel: 0.55 * k, an: 0.04, aus: 0.08, vib: 14, vibHz: 24 }); stimme(t + d + 0.37, 0.5, [[0, 310], [1, 175]], [[820, 3, 1], [1350, 4, 0.6]], { pegel: 0.85 * k, an: 0.03, aus: 0.2, vib: 10, vibHz: 24 }); } } },
  hahn: { name: "Hahn (Kikeriki)", f: (t) => { for (const [d, l, f] of [[0, 0.13, [[0, 560], [1, 760]]], [0.17, 0.12, [[0, 780], [1, 800]]], [0.33, 0.13, [[0, 760], [1, 930]]], [0.5, 0.72, [[0, 930], [0.3, 1080], [0.7, 980], [1, 560]]]]) stimme(t + d, l, f, [[1350, 2.5, 1], [2600, 4, 0.5]], { pegel: 0.55, an: 0.015, aus: l * 0.4, vib: 9, vibHz: 13 }); } },
  kueken: { name: "Küken (Piep)", f: (t) => { for (const d of [0, 0.17, 0.34, 0.62, 0.79]) ton(t + d, 0.1, [[0, 2300], [0.5, 3500], [1, 2700]], { pegel: 0.28, aus: 0.05, an: 0.008 }); } },
  papagei: { name: "Papagei", f: (t) => { for (const [d, l] of [[0, 0.24], [0.32, 0.36]]) stimme(t + d, l, [[0, 620], [0.3, 1020], [1, 540]], [[1650, 2, 1], [3000, 3, 0.6]], { pegel: 0.55, an: 0.012, aus: l * 0.4, vib: 70, vibHz: 47 }); } },
  pinguin: { name: "Pinguin", f: (t) => { [0, 0.2, 0.4, 0.66].forEach((d, i) => stimme(t + d, i === 3 ? 0.4 : 0.15, [[0, 250], [0.4, 330], [1, 235]], [[760, 3, 1], [1600, 4, 0.6]], { pegel: 0.75, an: 0.015, aus: 0.07, vib: 26, vibHz: 36 })); } },
  schlange: { name: "Schlange (Zischen)", f: (t) => { rausche(t, 1, [[0, 4600], [0.5, 6200], [1, 5000]], { pegel: 0.5, q: 0.9, an: 0.08, aus: 0.45 }); for (let i = 0; i < 12; i++) rausche(t + 0.1 + i * 0.05, 0.02, 7200, { pegel: 0.35, q: 3, aus: 0.014, an: 0.002 }); } },
  wal: { name: "Wal (Gesang)", f: (t) => { const f = [[0, 170], [0.3, 430], [0.6, 250], [1, 350]]; ton(t, 1.9, f, { pegel: 0.5, an: 0.25, aus: 0.7, vib: 7, vibHz: 5 }); ton(t, 1.9, f.map(([a, b]) => [a, b * 2.01]), { pegel: 0.16, an: 0.3, aus: 0.7, vib: 12, vibHz: 5 }); } },
  delfin: { name: "Delfin", f: (t) => { for (let i = 0; i < 9; i++) ton(t + i * 0.032, 0.014, 2700, { art: "square", pegel: 0.16, aus: 0.01, an: 0.001 }); ton(t + 0.32, 0.4, [[0, 1700], [0.45, 3600], [1, 2300]], { pegel: 0.28, an: 0.03, aus: 0.15 }); ton(t + 0.76, 0.3, [[0, 2100], [0.5, 3900], [1, 2900]], { pegel: 0.24, an: 0.03, aus: 0.12 }); } },
  nilpferd: { name: "Nilpferd (Grunzen)", f: (t) => { [0, 0.3, 0.54, 0.76].forEach((d, i) => { stimme(t + d, i ? 0.17 : 0.26, [[0, 72], [0.4, 104], [1, 60]], [[290, 2, 1], [760, 3, 0.45]], { pegel: 1, an: 0.02, aus: 0.09, vib: 9, vibHz: 31 }); }); } },
  fledermaus: { name: "Fledermaus", f: (t) => { for (const d of [0, 0.07, 0.14, 0.34, 0.41, 0.6]) ton(t + d, 0.05, [[0, 4700], [1, 2900]], { art: "triangle", pegel: 0.2, aus: 0.03, an: 0.004 }); for (let i = 0; i < 5; i++) rausche(t + 0.1 + i * 0.13, 0.08, 480, { pegel: 0.4, q: 1, aus: 0.05 }); } },
  schnapp: { name: "Schnapp", f: (t) => { for (const d of [0, 0.3]) { ton(t + d, 0.1, [[0, 210], [1, 480]], { pegel: 0.25, aus: 0.05, art: "triangle" }); rausche(t + d + 0.1, 0.05, 1900, { pegel: 1, q: 1.1, an: 0.002, aus: 0.04 }); ton(t + d + 0.1, 0.09, [[0, 420], [1, 120]], { pegel: 0.6, aus: 0.07, an: 0.002 }); } } },
  /* Fahrzeuge */
  sirene: { name: "Feuerwehr (Tatü-tata)", f: (t) => { [440, 587, 440, 587].forEach((h, i) => { ton(t + i * 0.34, 0.33, h, { art: "square", pegel: 0.15, aus: 0.03, filter: 2100 }); ton(t + i * 0.34, 0.33, h * 1.005, { art: "sawtooth", pegel: 0.1, aus: 0.03, filter: 1900 }); }); } },
  alarm: { name: "Alarm", f: (t) => { for (let i = 0; i < 5; i++) glocken(t + i * 0.17, i % 2 ? 1046 : 1318, 0.2, 0.4); } },
  hubschrauber: { name: "Hubschrauber", f: (t) => { for (let i = 0; i < 15; i++) { rausche(t + i * 0.095, 0.085, [[0, 900], [1, 160]], { pegel: 0.75, q: 0.9, aus: 0.06 }); ton(t + i * 0.095, 0.08, [[0, 130], [1, 55]], { pegel: 0.55, aus: 0.05 }); } } },
  auto: { name: "Auto / Motor", f: (t) => { ton(t, 1.2, [[0, 62], [0.35, 150], [0.45, 95], [1, 190]], { art: "sawtooth", pegel: 0.5, an: 0.06, aus: 0.3, filter: [[0, 420], [1, 1300]], vib: 5, vibHz: 26 }); rausche(t, 1.2, 500, { pegel: 0.12, an: 0.1, aus: 0.3 }); } },
  hupe: { name: "Hupe", f: (t) => { for (const d of [0, 0.22]) { ton(t + d, d ? 0.34 : 0.14, 392, { art: "square", pegel: 0.15, aus: 0.05, filter: 1900 }); ton(t + d, d ? 0.34 : 0.14, 494, { art: "square", pegel: 0.13, aus: 0.05, filter: 1900 }); } } },
  zug: { name: "Zug (Tut-tut)", f: (t) => { for (const [d, l] of [[0, 0.25], [0.34, 0.6]]) for (const h of [311, 370, 466]) ton(t + d, l, h, { art: "sawtooth", pegel: 0.13, an: 0.04, aus: 0.12, filter: 1500 }); for (let i = 0; i < 6; i++) rausche(t + 0.95 + i * 0.16, 0.11, 1300, { pegel: 0.3, q: 0.8, aus: 0.08 }); } },
  rakete: { name: "Rakete", f: (t) => { rausche(t, 1.7, [[0, 160], [0.3, 600], [1, 2600]], { pegel: 0.8, q: 0.7, an: 0.15, aus: 0.8 }); ton(t, 1.6, [[0, 60], [1, 420]], { art: "sawtooth", pegel: 0.25, an: 0.2, aus: 0.7, filter: 700 }); } },
  flugzeug: { name: "Flugzeug", f: (t) => { rausche(t, 1.8, [[0, 500], [0.5, 1400], [1, 380]], { pegel: 0.5, q: 0.8, an: 0.5, aus: 0.8 }); ton(t, 1.8, [[0, 190], [0.5, 230], [1, 150]], { art: "sawtooth", pegel: 0.14, an: 0.5, aus: 0.8, filter: 900 }); } },
  /* Natur */
  wasser: { name: "Wasser", f: (t) => { rausche(t, 1.4, 2400, { pegel: 0.28, q: 0.6, an: 0.1, aus: 0.5 }); for (let i = 0; i < 12; i++) ton(t + zufall(0, 1.1), 0.07, [[0, zufall(500, 1000)], [1, zufall(1100, 1900)]], { pegel: 0.11, aus: 0.05 }); } },
  platsch: { name: "Platsch", f: (t) => { rausche(t, 0.5, [[0, 2800], [1, 500]], { pegel: 0.75, q: 0.6, an: 0.005, aus: 0.42 }); ton(t, 0.2, [[0, 320], [1, 110]], { pegel: 0.4, aus: 0.14 }); for (let i = 0; i < 6; i++) ton(t + 0.2 + i * 0.07, 0.06, [[0, 600 + i * 60], [1, 1300]], { pegel: 0.13, aus: 0.04 }); } },
  regen: { name: "Regen", f: (t) => { rausche(t, 1.8, 5200, { pegel: 0.2, q: 0.5, an: 0.25, aus: 0.7 }); for (let i = 0; i < 26; i++) ton(t + zufall(0, 1.6), 0.03, zufall(1500, 3600), { pegel: 0.07, aus: 0.02 }); } },
  donner: { name: "Donner", f: (t) => { rausche(t, 0.16, 1800, { pegel: 0.45, q: 0.4, aus: 0.12 }); rausche(t + 0.05, 1.9, [[0, 260], [0.3, 110], [1, 60]], { pegel: 1, q: 0.7, an: 0.03, aus: 1.4, art: "lowpass" }); for (let i = 0; i < 5; i++) ton(t + 0.1 + i * 0.22, 0.3, [[0, 95], [1, 42]], { pegel: 0.55 - i * 0.08, aus: 0.24 }); } },
  wind: { name: "Wind", f: (t) => rausche(t, 1.6, [[0, 350], [0.4, 1050], [0.7, 600], [1, 300]], { pegel: 0.55, q: 2.2, an: 0.4, aus: 0.7 }) },
  feuer: { name: "Feuer", f: (t) => { rausche(t, 1.4, 420, { pegel: 0.3, q: 0.6, an: 0.2, aus: 0.5 }); for (let i = 0; i < 26; i++) rausche(t + zufall(0, 1.3), 0.018, zufall(1200, 4200), { pegel: zufall(0.15, 0.5), q: 2, aus: 0.012, an: 0.002 }); } },
  blasen: { name: "Blasen (Blubb)", f: (t) => { for (let i = 0; i < 8; i++) { const h = zufall(260, 620); ton(t + i * 0.085 + zufall(0, 0.04), 0.09, [[0, h], [1, h * 2]], { pegel: 0.28, aus: 0.06 }); } } },
  /* Kind & Körper */
  lachen: { name: "Lachen", f: (t) => { const g = zufall(0.92, 1.12); for (let i = 0; i < 6; i++) stimme(t + i * 0.125, 0.095, [[0, 470 * g - i * 12], [0.3, 560 * g - i * 14], [1, 400 * g - i * 12]], [[1050, 4, 1], [1800, 5, 0.5], [3000, 6, 0.25]], { pegel: 0.5 - i * 0.03, an: 0.012, aus: 0.05 }); } },
  hurra: { name: "Hurra", f: (t) => { stimme(t, 0.7, [[0, 380], [0.3, 760], [1, 620]], [[[[0, 450], [0.5, 1100], [1, 1000]], 3, 1], [2100, 5, 0.4]], { pegel: 0.5, an: 0.04, aus: 0.3 }); [523, 659, 784].forEach((h, i) => stab(t + 0.12 + i * 0.09, h, 0.2)); } },
  oh: { name: "Oh", f: (t) => stimme(t, 0.55, [[0, 420], [0.3, 470], [1, 300]], [[520, 4, 1], [950, 5, 0.5]], { pegel: 0.65, an: 0.05, aus: 0.25 }) },
  hm: { name: "Hm", f: (t) => stimme(t, 0.5, [[0, 240], [0.5, 220], [1, 310]], [[280, 3, 1], [1100, 6, 0.12]], { pegel: 0.85, an: 0.06, aus: 0.2 }) },
  plapper: { name: "Plappern", f: (t) => { for (let i = 0; i < 5; i++) { const h = zufall(330, 520); stimme(t + i * 0.13, 0.11, [[0, h], [0.5, h * 1.15], [1, h * 0.9]], [[[[0, zufall(400, 700)], [0.5, zufall(800, 1200)], [1, 500]], 4, 1], [2000, 5, 0.4]], { pegel: 0.5, aus: 0.05 }); } } },
  kuss: { name: "Kuss", f: (t) => { rausche(t, 0.1, [[0, 1600], [1, 3400]], { pegel: 0.3, q: 3, an: 0.05, aus: 0.03 }); ton(t + 0.09, 0.07, [[0, 700], [1, 1700]], { pegel: 0.4, aus: 0.04 }); glocken(t + 0.2, 1568, 0.08, 0.6); } },
  klatschen: { name: "Klatschen", f: (t) => { for (let i = 0; i < 6; i++) { const z = t + i * 0.15 + zufall(0, 0.02); rausche(z, 0.07, 1500, { pegel: 0.9, q: 1.2, an: 0.002, aus: 0.055 }); rausche(z + 0.012, 0.05, 2600, { pegel: 0.35, q: 1, an: 0.002, aus: 0.04 }); } } },
  pusten: { name: "Pusten", f: (t) => rausche(t, 0.95, [[0, 900], [0.3, 1900], [1, 1100]], { pegel: 0.45, q: 0.9, an: 0.12, aus: 0.4 }) },
  schmatzen: { name: "Mampfen", f: (t) => { for (let i = 0; i < 5; i++) { rausche(t + i * 0.19, 0.08, [[0, 700], [1, 1700]], { pegel: 0.5, q: 2.4, aus: 0.05 }); ton(t + i * 0.19 + 0.06, 0.05, [[0, 240], [1, 430]], { pegel: 0.3, aus: 0.03 }); } } },
  knack: { name: "Knack (abbeißen)", f: (t) => { for (let i = 0; i < 9; i++) rausche(t + i * 0.022 + zufall(0, 0.01), 0.025, zufall(1400, 3800), { pegel: 0.8 - i * 0.05, q: 1.5, an: 0.001, aus: 0.02 }); ton(t, 0.06, [[0, 380], [1, 130]], { pegel: 0.35, aus: 0.04 }); } },
  schnarchen: { name: "Schnarchen", f: (t) => { for (let i = 0; i < 20; i++) rausche(t + i * 0.036, 0.032, 260 + i * 12, { pegel: 0.95 * Math.min(1, i / 8), q: 1.8, aus: 0.022 }); ton(t + 0.95, 0.75, [[0, 900], [0.3, 760], [1, 560]], { pegel: 0.1, an: 0.15, aus: 0.4 }); } },
  pups: { name: "Pups", f: (t) => { const l = zufall(0.45, 0.8); ton(t, l, [[0, 135], [0.4, 90], [0.7, 110], [1, 62]], { art: "sawtooth", pegel: 0.75, an: 0.01, aus: 0.12, filter: [[0, 620], [1, 330]], q: 3, vib: 32, vibHz: 34 }); rausche(t, l, 330, { pegel: 0.3, q: 1.4, aus: 0.12 }); } },
  herz: { name: "Herzklopfen", f: (t) => { for (const d of [0, 0.75]) { ton(t + d, 0.15, [[0, 190], [1, 70]], { pegel: 1, aus: 0.11, art: "triangle" }); ton(t + d + 0.2, 0.17, [[0, 150], [1, 58]], { pegel: 0.75, aus: 0.13, art: "triangle" }); } } },
  schritte: { name: "Schritte", f: (t) => { for (let i = 0; i < 4; i++) { ton(t + i * 0.19, 0.08, [[0, i % 2 ? 210 : 175], [1, 75]], { pegel: 0.6, aus: 0.06 }); rausche(t + i * 0.19, 0.03, 2100, { pegel: 0.16, aus: 0.02 }); } } },
  huepfen: { name: "Hüpfen", f: (t) => ton(t, 0.22, [[0, 240], [0.6, 720], [1, 560]], { art: "triangle", pegel: 0.45, aus: 0.12 }) },
  /* Haus & Sachen */
  klingel: { name: "Türklingel", f: (t) => { glocken(t, 784, 0.35, 1); glocken(t + 0.38, 622, 0.35, 1.4); } },
  tuer: { name: "Tür (Quietsch)", f: (t) => { ton(t, 0.7, [[0, 310], [0.3, 520], [0.55, 410], [1, 760]], { art: "sawtooth", pegel: 0.16, an: 0.05, aus: 0.15, filter: 1700, q: 6, filterArt: "bandpass", vib: 30, vibHz: 31 }); ton(t + 0.75, 0.14, [[0, 180], [1, 60]], { pegel: 0.75, aus: 0.11 }); } },
  klopfen: { name: "Klopfen", f: (t) => { for (const d of [0, 0.17, 0.34]) { ton(t + d, 0.09, [[0, 330], [1, 160]], { pegel: 0.8, aus: 0.07, an: 0.002 }); rausche(t + d, 0.025, 1500, { pegel: 0.3, aus: 0.018, an: 0.001 }); } } },
  klick: { name: "Klick (Schalter)", f: (t) => { rausche(t, 0.02, 3400, { pegel: 0.7, aus: 0.015, an: 0.001 }); ton(t + 0.005, 0.04, 1150, { pegel: 0.3, aus: 0.03, an: 0.001 }); rausche(t + 0.09, 0.02, 2500, { pegel: 0.45, aus: 0.015, an: 0.001 }); } },
  papier: { name: "Papier", f: (t) => { for (let i = 0; i < 13; i++) rausche(t + i * 0.035 + zufall(0, 0.02), 0.045, zufall(2400, 6000), { pegel: zufall(0.12, 0.4), q: 0.9, aus: 0.03 }); } },
  spuelung: { name: "Klospülung", f: (t) => { rausche(t, 1.9, [[0, 1900], [0.35, 1100], [0.75, 520], [1, 260]], { pegel: 0.85, q: 0.7, an: 0.06, aus: 0.7 }); for (let i = 0; i < 9; i++) ton(t + 1.15 + i * 0.07, 0.08, [[0, 220 + 20 * i], [1, 480]], { pegel: 0.3, aus: 0.05 }); } },
  plumps: { name: "Plumps (ins Wasser)", f: (t) => { ton(t, 0.3, [[0, 950], [1, 320]], { pegel: 0.16, aus: 0.06 }); ton(t + 0.3, 0.17, [[0, 190], [0.4, 120], [1, 640]], { pegel: 0.85, aus: 0.08 }); rausche(t + 0.31, 0.32, [[0, 1900], [1, 600]], { pegel: 0.38, q: 0.8, aus: 0.26 }); } },
  quietsch: { name: "Quietsch (Kuscheltier)", f: (t) => { ton(t, 0.13, [[0, 820], [1, 1500]], { art: "triangle", pegel: 0.3, aus: 0.05 }); ton(t + 0.17, 0.18, [[0, 1500], [1, 760]], { art: "triangle", pegel: 0.28, aus: 0.09 }); } },
  plopp: { name: "Plopp", f: (t) => plopp(t, zufall(0.9, 1.25), 0.6) },
  boing: { name: "Boing (Ball)", f: (t) => { for (const [d, h, p] of [[0, 1, 0.55], [0.3, 1.1, 0.4], [0.52, 1.2, 0.25]]) ton(t + d, 0.24, [[0, 150 * h], [0.25, 330 * h], [1, 210 * h]], { art: "triangle", pegel: p, aus: 0.17, vib: 16, vibHz: 21 }); } },
  huiii: { name: "Huiii (Rutsche)", f: (t) => ton(t, 0.95, [[0, 420], [0.35, 1250], [1, 310]], { art: "triangle", pegel: 0.34, an: 0.05, aus: 0.25, vib: 12, vibHz: 7 }) },
  trommel: { name: "Trommel", f: (t) => { for (const [d, p] of [[0, 1], [0.2, 0.6], [0.3, 0.6], [0.45, 1]]) { ton(t + d, 0.24, [[0, 170], [1, 62]], { pegel: p, aus: 0.19, an: 0.002 }); rausche(t + d, 0.05, 900, { pegel: 0.22 * p, aus: 0.04 }); } } },
  /* Musik & Zauber */
  glocke: { name: "Glocke", f: (t) => glocken(t, 1046.5, 0.4, 1.7) },
  xylophon: { name: "Xylophon", f: (t) => { const m = [0, 2, 4, 3, 2, 4, 5, 7, 5, 4, 2, 0]; stab(t, PENTA[m[melodieSchritt++ % m.length]], 0.5); } },
  melodie: { name: "Melodie", f: (t) => [0, 2, 4, 2, 5, 4, 2, 0].forEach((n, i) => stab(t + i * 0.17, PENTA[n], 0.4)) },
  spieluhr: { name: "Spieluhr", f: (t) => [[0, 783.99], [0.3, 659.25], [0.6, 523.25], [0.9, 587.33], [1.2, 783.99], [1.5, 659.25], [1.8, 1046.5]].forEach(([d, h]) => glocken(t + d, h * 2, 0.15, 1)) },
  zauber: { name: "Zauber", f: (t) => { for (let i = 0; i < 9; i++) glocken(t + i * 0.055, PENTA[i % 8] * (i > 7 ? 2 : 1.5), 0.13, 0.7); } },
  stern: { name: "Stern (Pling)", f: (t) => { glocken(t, 1568, 0.28, 0.9); glocken(t + 0.09, 2093, 0.2, 1); } },
  tada: { name: "Tadaa!", f: (t) => { for (const [d, l, hs] of [[0, 0.14, [392, 523, 659]], [0.2, 0.75, [523, 659, 784, 1046]]]) for (const h of hs) ton(t + d, l, h, { art: "sawtooth", pegel: 0.12, an: 0.02, aus: l * 0.55, filter: 2600 }); glocken(t + 0.22, 2093, 0.1, 1); } },
  /* nur für die App selbst */
  _blaettern: { f: (t) => { rausche(t, 0.62, [[0, 700], [0.45, 3400], [0.8, 1900], [1, 800]], { pegel: 0.3, q: 0.7, an: 0.16, aus: 0.3 }); for (let i = 0; i < 9; i++) rausche(t + 0.05 + i * 0.05 + zufall(0, 0.02), 0.03, zufall(2600, 5600), { pegel: zufall(0.05, 0.16), q: 1, aus: 0.02 }); rausche(t + 0.6, 0.09, 420, { pegel: 0.4, q: 0.8, aus: 0.07 }); } },
  _tippen: { f: (t) => plopp(t, 1.1, 0.25) },
  _daneben: { f: (t) => ton(t, 0.16, [[0, 330], [1, 250]], { pegel: 0.16, aus: 0.1, art: "triangle" }) },
  _zaehl: { f: (t, n = 1) => stab(t, PENTA[Math.min(7, n - 1)], 0.5) },
  _geschafft: { f: (t) => { [0, 2, 3, 5].forEach((n, i) => stab(t + i * 0.1, PENTA[n], 0.42)); for (let i = 0; i < 4; i++) glocken(t + 0.42 + i * 0.05, PENTA[4 + i] * 2, 0.08, 0.8); } },
  _ei: { f: (t) => { for (let i = 0; i < 6; i++) rausche(t + i * 0.02, 0.022, zufall(1900, 4200), { pegel: 0.7, q: 2, an: 0.001, aus: 0.017 }); ton(t, 0.07, [[0, 520], [1, 240]], { pegel: 0.3, aus: 0.05 }); } },
  _grillen: { f: (t) => { for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) ton(t + k * 0.5 + i * 0.045, 0.03, 4300, { pegel: 0.025, aus: 0.015 }); } }
};

/* Lautstärke-Ausgleich, damit alle Klänge etwa gleich laut sind (gemessen) */
const PEGEL = { loewe: 1, tiger: 0.95, affe: 1.12, baer: 1.25, pferd: 1.25, esel: 1.05, hahn: 1.05, kueken: 1, papagei: 1.2, pinguin: 1.15, schlange: 0.8, wal: 0.5, delfin: 0.7, nilpferd: 1.3, fledermaus: 2.2, schnapp: 0.9, hund: 1.49, katze: 1.77, schnurren: 6, maus: 2.2, ente: 2.75, vogel: 2.24, eule: 0.83, kuh: 1.06, schaf: 1.59, schwein: 1.64, frosch: 2.34, igel: 6, hase: 1.08, reh: 3.44, fuchs: 2.62, elefant: 1.11, drache: 1.25, biene: 1.26, sirene: 1.08, alarm: 1.93, hubschrauber: 0.63, auto: 0.6, hupe: 0.99, zug: 2.04, rakete: 1.01, flugzeug: 1.64, wasser: 1.77, platsch: 1.59, regen: 2.16, donner: 0.81, wind: 3.44, feuer: 3.55, blasen: 1.2, lachen: 3.06, hurra: 0.97, oh: 1.0, hm: 0.82, plapper: 2.62, kuss: 2.08, klatschen: 1.55, pusten: 1.86, schmatzen: 2.0, knack: 2.68, schnarchen: 3.79, pups: 0.5, herz: 0.63, schritte: 1.04, huepfen: 1.0, klingel: 1.2, tuer: 1.33, klopfen: 0.7, klick: 4.07, papier: 3.44, spuelung: 0.87, plumps: 0.52, quietsch: 1.29, plopp: 1.0, boing: 1.18, huiii: 0.76, trommel: 0.5, glocke: 1.28, xylophon: 1.67, melodie: 0.92, spieluhr: 2.04, zauber: 1.55, stern: 1.62, tada: 1.51, _blaettern: 2.41, _tippen: 1.46, _daneben: 2.19, _zaehl: 1.06, _geschafft: 0.69, _ei: 1.59 };

export const KLANG_LISTE = Object.keys(KLAENGE).filter((k) => !k.startsWith("_"));

/** Während fn läuft, hängen alle Töne an einem eigenen Lautstärkeregler. */
function mitPegel(k, fn) {
  const echt = master;
  master = ctx.createGain();
  master.gain.value = PEGEL[k] || 1;
  master.connect(echt);
  try { fn(); } finally { master = echt; }
}

/** Klang abspielen. Unbekannte Namen (Tippfehler im Buch) klingen wie „zauber“. */
export function spiele(name, arg) {
  try {
    starteAudio();
    if (!ctx) return;
    const k = KLAENGE[name] ? name : "zauber";
    mitPegel(k, () => KLAENGE[k].f(A(), arg));
  } catch (e) { console.warn("Klang:", name, e); }
}

/** Nur für Tests: Klang offline berechnen. */
export async function berechne(name, sek = 2.6) {
  const echt = [ctx, master, rausch];
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const o = new C(1, 44100 * sek, 44100);
  ctx = o;
  baueMaster(o);
  mitPegel(name, () => KLAENGE[name].f(0.02));
  const p = o.startRendering();
  [ctx, master, rausch] = echt;
  return (await p).getChannelData(0);
}
