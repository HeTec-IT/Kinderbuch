/* Kleine Papier-Teilchen über dem Bild: Sterne, Herzen, Regen, Blasen … */

const FARBEN = ["#E9493B", "#FFC72C", "#3FA58C", "#2F7FB8", "#F58FA8", "#8A5FC4"];
const z = (a, b) => a + Math.random() * (b - a);
const wahl = (l) => l[(Math.random() * l.length) | 0];
const RUHIG = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Formen, gezeichnet um den Nullpunkt mit Radius 1 */
const FORM = {
  stern: (x) => { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.48 : 1, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(r * Math.cos(a), r * Math.sin(a)); } x.closePath(); x.fill(); },
  herz: (x) => { x.beginPath(); x.moveTo(0, 0.95); x.bezierCurveTo(-1.5, -0.1, -0.8, -1.2, 0, -0.45); x.bezierCurveTo(0.8, -1.2, 1.5, -0.1, 0, 0.95); x.fill(); },
  note: (x) => { x.beginPath(); x.ellipse(-0.35, 0.65, 0.42, 0.3, -0.3, 0, 7); x.fill(); x.fillRect(-0.02, -1, 0.16, 1.65); x.beginPath(); x.moveTo(0.1, -1); x.quadraticCurveTo(0.8, -0.7, 0.65, 0); x.quadraticCurveTo(0.55, -0.45, 0.1, -0.5); x.fill(); },
  tropfen: (x) => { x.beginPath(); x.moveTo(0, -1); x.quadraticCurveTo(0.75, 0.1, 0.55, 0.5); x.arc(0, 0.45, 0.55, 0, Math.PI); x.quadraticCurveTo(-0.75, 0.1, 0, -1); x.fill(); },
  blase: (x) => { x.globalAlpha *= 0.85; x.lineWidth = 0.12; x.beginPath(); x.arc(0, 0, 0.92, 0, 7); x.fillStyle = "rgba(255,255,255,.22)"; x.fill(); x.strokeStyle = "rgba(255,255,255,.95)"; x.stroke(); x.beginPath(); x.arc(-0.35, -0.38, 0.17, 0, 7); x.fillStyle = "#fff"; x.fill(); },
  schale: (x) => { x.beginPath(); x.moveTo(-1, 0.3); x.lineTo(-0.35, -0.75); x.lineTo(0.15, -0.35); x.lineTo(0.85, -0.6); x.lineTo(0.6, 0.55); x.lineTo(-0.2, 0.75); x.closePath(); x.fill(); },
  schnipsel: (x) => x.fillRect(-0.8, -0.45, 1.6, 0.9),
  blatt: (x) => { x.beginPath(); x.moveTo(-1, 0); x.quadraticCurveTo(0, -0.95, 1, 0); x.quadraticCurveTo(0, 0.95, -1, 0); x.fill(); },
  punkt: (x) => { x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); },
  strich: (x) => { x.lineWidth = 0.28; x.lineCap = "round"; x.strokeStyle = x.fillStyle; x.beginPath(); x.moveTo(-4, 0); x.quadraticCurveTo(-1, -0.8, 1.4, 0); x.stroke(); },
  falter: (x, p) => { const f = 0.35 + 0.65 * Math.abs(Math.sin(p.t * 9 + p.ph)); x.save(); x.scale(f, 1); x.beginPath(); x.ellipse(-0.6, -0.3, 0.6, 0.5, 0.5, 0, 7); x.ellipse(0.6, -0.3, 0.6, 0.5, -0.5, 0, 7); x.ellipse(-0.45, 0.45, 0.4, 0.38, 0, 0, 7); x.ellipse(0.45, 0.45, 0.4, 0.38, 0, 0, 7); x.fill(); x.restore(); x.fillStyle = "#1F2A56"; x.fillRect(-0.09, -0.6, 0.18, 1.25); }
};

/* Stoß: kommt aus einem Punkt */
const STOSS = {
  sterne: () => ({ form: "stern", farbe: wahl(["#FFC72C", "#FFDF6E", "#FFFDF7"]), g: 9, leben: z(0.6, 1.1), s: z(0.6, 1.3) }),
  herzen: () => ({ form: "herz", farbe: wahl(["#E9493B", "#F58FA8", "#FF6F7F"]), g: -14, leben: z(0.9, 1.6), s: z(0.7, 1.5) }),
  noten: () => ({ form: "note", farbe: wahl(FARBEN), g: -12, leben: z(0.9, 1.5), s: z(0.9, 1.5) }),
  tropfen: () => ({ form: "tropfen", farbe: wahl(["#4FB0D8", "#8FD3EE", "#2F7FB8"]), g: 60, leben: z(0.6, 1), s: z(0.6, 1.2), auf: 1 }),
  blasen: () => ({ form: "blase", farbe: "#fff", g: -16, leben: z(1, 1.9), s: z(0.8, 2) }),
  funken: () => ({ form: "punkt", farbe: wahl(["#FFC72C", "#FF9F2E", "#E9493B"]), g: -10, leben: z(0.4, 0.9), s: z(0.25, 0.6) }),
  konfetti: () => ({ form: wahl(["schnipsel", "schnipsel", "stern", "punkt"]), farbe: wahl(FARBEN), g: 42, leben: z(1.1, 2), s: z(0.5, 0.95), dreh: z(-9, 9) }),
  schalen: () => ({ form: "schale", farbe: wahl(["#FFFDF7", "#FFFDF7", "#FFFDF7", "#E9493B", "#2F9FC8", "#FFC72C"]), g: 64, leben: z(0.6, 1.1), s: z(0.55, 1.25), dreh: z(-11, 11) }),
  rauch: () => ({ form: "punkt", farbe: wahl(["rgba(150,190,90,.5)", "rgba(180,210,120,.5)"]), g: -12, leben: z(0.7, 1.3), s: z(1.4, 2.8), wachs: 1.3 })
};

/* Stimmung: fällt/schwebt dauernd durchs Bild. rate = Stück pro Sekunde */
const STIMMUNG = {
  sterne: { rate: 2.2, neu: (w, h) => ({ form: "stern", farbe: wahl(["#FFE48A", "#FFFDF7"]), x: z(0, w), y: z(0, h * 0.75), vx: 0, vy: 0, leben: z(1.6, 3), s: z(0.25, 0.7), blink: 1 }) },
  herzen: { rate: 1.6, neu: (w, h) => ({ form: "herz", farbe: wahl(["#F58FA8", "#E9493B"]), x: z(0, w), y: h + 20, vx: z(-6, 6), vy: z(-55, -30), leben: 9, s: z(0.5, 1.1), pendel: 1 }) },
  noten: { rate: 2, neu: (w, h) => ({ form: "note", farbe: wahl(FARBEN), x: z(0, w), y: h + 20, vx: z(-8, 8), vy: z(-75, -45), leben: 8, s: z(0.8, 1.4), pendel: 1 }) },
  blasen: { rate: 2.4, neu: (w, h) => ({ form: "blase", farbe: "#fff", x: z(0, w), y: h + 20, vx: z(-5, 5), vy: z(-60, -28), leben: 10, s: z(0.7, 2.2), pendel: 1 }) },
  blaetter: { rate: 1.3, neu: (w) => ({ form: "blatt", farbe: wahl(["#7CC653", "#FFC72C", "#F0762B", "#57B558"]), x: z(-w * 0.1, w), y: -20, vx: z(14, 34), vy: z(26, 48), leben: 14, s: z(0.7, 1.3), dreh: z(-1.6, 1.6), pendel: 1 }) },
  schmetterlinge: { rate: 0.55, neu: (w, h) => ({ form: "falter", farbe: wahl(["#F58FA8", "#FFC72C", "#8A5FC4", "#4FB0D8"]), x: -20, y: z(h * 0.15, h * 0.85), vx: z(40, 75), vy: 0, leben: 20, s: z(0.9, 1.5), pendel: 2.4 }) },
  tropfen: { rate: 9, neu: (w) => ({ form: "tropfen", farbe: "rgba(143,211,238,.85)", x: z(0, w), y: -20, vx: -8, vy: z(300, 420), leben: 4, s: z(0.4, 0.8) }) },
  funken: { rate: 4, neu: (w, h) => ({ form: "punkt", farbe: wahl(["#FFDF6E", "#FFC72C", "#FFFDF7"]), x: z(0, w), y: z(h * 0.3, h), vx: z(-6, 6), vy: z(-26, -8), leben: z(1.4, 2.8), s: z(0.13, 0.32), blink: 1 }) },
  konfetti: { rate: 5, neu: (w) => ({ form: "schnipsel", farbe: wahl(FARBEN), x: z(0, w), y: -20, vx: z(-12, 12), vy: z(50, 100), leben: 12, s: z(0.45, 0.8), dreh: z(-5, 5), pendel: 1 }) },
  wind: { rate: 1.6, neu: (w, h) => ({ form: "strich", farbe: "rgba(255,255,255,.75)", x: -60, y: z(h * 0.05, h * 0.9), vx: z(240, 380), vy: 0, leben: 6, s: z(0.9, 1.8), pendel: 0.5 }) },
  rauch: { rate: 1.5, neu: (w, h) => ({ form: "punkt", farbe: "rgba(120,124,140,.22)", x: z(w * 0.3, w), y: h * 0.55, vx: z(-10, 10), vy: z(-36, -18), leben: 5, s: z(2.4, 5), wachs: 0.5, blink: 1 }) },
  gewitter: { rate: 5, neu: (w) => ({ form: "tropfen", farbe: "rgba(120,160,200,.55)", x: z(0, w * 1.1), y: -20, vx: -40, vy: z(320, 440), leben: 4, s: z(0.35, 0.65) }), blitz: 1 }
};
STIMMUNG.regen = STIMMUNG.tropfen;
STIMMUNG.nacht = STIMMUNG.sterne;
STIMMUNG.schnee = { rate: 6, neu: (w) => ({ form: "punkt", farbe: "#fff", x: z(0, w), y: -10, vx: z(-10, 10), vy: z(30, 65), leben: 14, s: z(0.25, 0.6), pendel: 1 }) };
STIMMUNG.sonne = STIMMUNG.funken;

export const STIMMUNGEN = Object.keys(STIMMUNG);

export class Teilchen {
  constructor(canvas) {
    this.c = canvas;
    this.x = canvas.getContext("2d");
    this.l = [];
    this.rest = 0;
    this.art = null;
    this.an = true;
    this.zeit = 0;
    this._f = this._bild.bind(this);
  }
  groesse(w, h) {
    this.w = w; this.h = h;
    this.d = Math.min(2, window.devicePixelRatio || 1);
    this.c.width = Math.round(w * this.d);
    this.c.height = Math.round(h * this.d);
    this.e = Math.max(9, Math.min(w, h) / 48);   // Grundgröße der Teilchen
  }
  stimmung(art) { this.art = RUHIG() ? null : STIMMUNG[art] || null; this.start(); }
  stoss(art, x, y, n = 12) {
    const f = STOSS[art] || STOSS.sterne;
    if (RUHIG()) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const p = f();
      const a = p.auf ? z(-Math.PI, 0) : z(0, Math.PI * 2);
      const v = z(5, 17) * this.e;
      this.l.push({ ...p, g: p.g * this.e, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (p.g > 20 ? 7 * this.e : 0), t: 0, brems: p.g > 20 ? 0.9 : 2.6, ph: z(0, 6) });
    }
    if (this.l.length > 220) this.l.splice(0, this.l.length - 220);
    this.start();
  }
  start() { if (!this.laeuft && this.an) { this.laeuft = true; this.vor = performance.now(); requestAnimationFrame(this._f); } }
  ende() { this.an = false; this.l = []; }
  /** Beim Umblättern stehen bleiben, damit alle Kraft in die Seite geht. */
  pause(ja) { this.ruht = ja; if (!ja) this.start(); }
  _bild(jetzt) {
    if (!this.an || this.ruht || !this.c.isConnected) { this.laeuft = false; return; }
    const dt = Math.min(0.05, (jetzt - this.vor) / 1000);
    this.vor = jetzt;
    this.zeit += dt;
    const x = this.x;
    if (this.art && !document.hidden) {
      this.rest += dt * this.art.rate;
      while (this.rest > 1) { this.rest--; if (this.l.length < 90) this.l.push({ g: 0, t: 0, brems: 0, ph: z(0, 6), ...this.art.neu(this.w, this.h) }); }
    }
    x.setTransform(this.d, 0, 0, this.d, 0, 0);
    x.clearRect(0, 0, this.w, this.h);
    if (this.art && this.art.blitz) { const k = this.zeit % 5.2; if (k > 4.9) { x.fillStyle = `rgba(255,250,210,${0.4 * Math.abs(Math.sin(k * 42))})`; x.fillRect(0, 0, this.w, this.h); } }
    for (let i = this.l.length - 1; i >= 0; i--) {
      const p = this.l[i];
      p.t += dt;
      p.vx -= p.vx * p.brems * dt;
      p.vy += p.g * dt - p.vy * p.brems * dt;
      p.x += (p.vx + (p.pendel ? Math.sin(p.t * 1.7 + p.ph) * 22 * p.pendel : 0)) * dt;
      p.y += (p.vy + (p.pendel > 2 ? Math.cos(p.t * 2.3 + p.ph) * 46 : 0)) * dt;
      if (p.t > p.leben || p.y > this.h + 40 || p.y < -90 || p.x > this.w + 120) { this.l.splice(i, 1); continue; }
      const rest = p.leben - p.t;
      x.save();
      x.globalAlpha = p.blink ? Math.sin(Math.PI * p.t / p.leben) : Math.min(1, rest / 0.35);
      x.translate(p.x, p.y);
      if (p.dreh) x.rotate(p.dreh * p.t + p.ph);
      const s = p.s * this.e * (1 + (p.wachs || 0) * p.t);
      x.scale(s, s);
      x.fillStyle = p.farbe;
      FORM[p.form](x, p);
      x.restore();
    }
    if (!this.l.length && !this.art) { this.laeuft = false; x.clearRect(0, 0, this.w, this.h); return; }
    requestAnimationFrame(this._f);
  }
}
