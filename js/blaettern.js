/* Umblättern wie in einem echten Buch.
   Der Buchrücken ist links. Die Ecke der Seite wandert von rechts nach links, das Papier knickt genau
   in der Mitte zwischen alter und neuer Ecke. Rechts vom Knick sieht man schon die nächste Seite,
   links davon die Rückseite des Papiers (gespiegelt, das Bild scheint leicht durch).
   t = 0: Seite liegt flach, t = 1: Seite ist ganz umgeblättert. */
import { el, klemme } from "./hilfe.js";

const RAND = [[4, 0.1], [10, 0.07], [18, 0.045], [28, 0.025]];      // weicher Schatten: [Abstand, Deckkraft]
const weich = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const auslauf = (k) => 1 - Math.pow(1 - k, 3);

/** Teil eines Vielecks, der auf der Seite der Normalen n liegt (Gerade durch m). */
function schneide(ecken, m, n) {
  const r = [], ab = (p) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1];
  for (let i = 0; i < ecken.length; i++) {
    const a = ecken[i], b = ecken[(i + 1) % ecken.length], da = ab(a), db = ab(b);
    if (da >= 0) r.push(a);
    if (da >= 0 !== db >= 0) { const k = da / (da - db); r.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  }
  return r;
}
const vieleck = (p, d = 0) => (p.length > 2 ? `polygon(${p.map(([x, y]) => `${(x + d).toFixed(1)}px ${(y + d).toFixed(1)}px`).join(",")})` : "polygon(0 0,0 0,0 0)");

export class Blatt {
  /** seite = die Seite, die umgeblättert wird; darunter = die Seite, die zum Vorschein kommt (beide schon im Rahmen) */
  constructor(rahmen, seite, darunter, vonOben = false) {
    this.W = rahmen.clientWidth;
    this.H = rahmen.clientHeight;
    this.seite = seite;
    this.darunter = darunter;
    this.ey = vonOben ? 0 : this.H;
    this.t = 0;
    this.hebung = 0;
    const bild = seite.querySelector(".bild");
    let schein = null;
    if (bild && bild.firstChild) {
      schein = el("div", { class: "b-schein" }, [bild.firstChild.cloneNode()]);
      for (const k of ["left", "top", "width", "height"]) schein.style[k] = bild.style[k];
    }
    this.glanz = el("div", { class: "b-glanz" });
    this.ruecken = el("div", { class: "b-ruecken" }, [schein, this.glanz]);
    this.tiefe = el("div", { class: "b-tiefe" });
    this.schatten = RAND.map(([k, o]) => el("div", { class: "b-schatten", style: { left: -k + "px", top: -k + "px", width: this.W + 2 * k + "px", height: this.H + 2 * k + "px", opacity: o } }));
    this.huelle = el("div", { class: "blatt", "aria-hidden": "true" }, [this.tiefe, ...this.schatten, this.ruecken]);
    this.lang = 2 * Math.hypot(this.W, this.H);
    for (const n of [this.glanz, this.tiefe]) n.style.height = this.lang + "px";
    seite.style.zIndex = 1;
    darunter.style.zIndex = 2;
    rahmen.append(this.huelle);
    this.male();
  }

  /** Seite auf Stand t bringen; hebung = zusätzliche Auslenkung der Ecke nach oben/unten (Finger) */
  setze(t, hebung = 0) { this.t = klemme(t, 0, 1); this.hebung = hebung; this.male(); }

  male() {
    const { W, H, ey } = this;
    const innen = ey ? -1 : 1;
    let x = W * Math.cos(Math.PI * this.t);
    let y = ey + innen * Math.sin(Math.PI * this.t) * Math.min(H * 0.17, W * 0.3) + this.hebung;
    // Papier reißt nicht: Abstand zum Buchrücken bleibt höchstens so groß wie die Seite
    for (const [fy, lang] of [[ey, W], [H - ey, Math.hypot(W, H)]]) {
      const d = Math.hypot(x, y - fy);
      if (d > lang) { x *= lang / d; y = fy + (y - fy) * (lang / d); }
    }
    const dx = W - x, dy = ey - y, d = Math.hypot(dx, dy);
    const flach = d < 1.5;
    this.huelle.style.visibility = flach ? "hidden" : "visible";
    if (flach) { this.darunter.style.clipPath = this.darunter.style.webkitClipPath = vieleck([]); return; }
    const n = [dx / d, dy / d], m = [(W + x) / 2, (ey + y) / 2];
    const weg = schneide([[0, 0], [W, 0], [W, H], [0, H]], m, n);
    this.darunter.style.clipPath = this.darunter.style.webkitClipPath = vieleck(weg);
    // Spiegelung an der Knicklinie
    const mn = m[0] * n[0] + m[1] * n[1];
    const a = 1 - 2 * n[0] * n[0], b = -2 * n[0] * n[1], e = 1 - 2 * n[1] * n[1];
    const spiegel = (k) => `matrix(${a},${b},${b},${e},${2 * mn * n[0] - k * (a + b) + k},${2 * mn * n[1] - k * (b + e) + k})`;
    this.ruecken.style.transform = spiegel(0);
    this.ruecken.style.clipPath = this.ruecken.style.webkitClipPath = vieleck(weg);
    this.schatten.forEach((s, i) => {
      const k = RAND[i][0];
      s.style.transform = spiegel(k);
      s.style.clipPath = s.style.webkitClipPath = vieleck(schneide([[-k, -k], [W + k, -k], [W + k, H + k], [-k, H + k]], m, n), k);
    });
    const breit = Math.max(0, ...weg.map((p) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1]));
    const wink = Math.atan2(n[1], n[0]);
    const streifen = (s) => `translate(${m[0].toFixed(1)}px,${(m[1] - this.lang / 2).toFixed(1)}px) rotate(${wink}rad) scaleX(${(s / 100).toFixed(4)})`;
    this.glanz.style.transform = streifen(Math.min(breit, W * 0.42));
    this.tiefe.style.transform = streifen(Math.min(breit * 0.8, W * 0.2));
  }

  /** Von selbst zu Ende blättern (oder zurückfallen). */
  fahre(ziel, ms, anlauf = true) {
    const von = this.t, h = this.hebung, kurve = anlauf ? weich : auslauf;
    return new Promise((ok) => {
      let start = 0;
      const schritt = (jetzt) => {
        if (!this.huelle.isConnected) return ok();
        start = start || jetzt;
        const k = klemme((jetzt - start) / ms, 0, 1), f = kurve(k);
        this.setze(von + (ziel - von) * f, h * (1 - f));
        if (k < 1) requestAnimationFrame(schritt); else ok();
      };
      requestAnimationFrame(schritt);
    });
  }

  ende() {
    this.huelle.remove();
    for (const n of [this.seite, this.darunter]) { n.style.zIndex = ""; n.style.clipPath = n.style.webkitClipPath = ""; }
  }
}
