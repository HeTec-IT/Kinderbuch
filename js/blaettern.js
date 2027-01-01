/* Umblättern wie in einem echten Buch.
   Der Buchrücken ist links. Die Ecke der Seite wandert von rechts nach links, das Papier knickt genau
   in der Mitte zwischen alter und neuer Ecke. Rechts vom Knick sieht man schon die nächste Seite,
   links davon die Rückseite des Papiers (gespiegelt, das Bild scheint leicht durch).
   t = 0: Seite liegt flach, t = 1: Seite ist ganz umgeblättert.

   Damit nichts flackert, wird während des Blätterns nichts neu gezeichnet und die alte Seite nicht bewegt:
   Jede Seite liegt fertig gezeichnet auf der Grafikkarte in einer Hülle (.falz). Nur die Hülle wird am Knick
   abgeschnitten. Das umgeklappte Papier steckt in einem großen Kasten (.b-klappe), dessen Kante auf dem Knick liegt. */
import { el, klemme } from "./hilfe.js";

const weich = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const auslauf = (k) => 1 - Math.pow(1 - k, 3);

/** Kantenlänge des Kastens für das umgeklappte Papier: groß genug für jede Drehung */
export const klappGroesse = (w, h) => 2 * Math.ceil(Math.hypot(w, h));

/** Der Teil der Seite links vom Knick, als clip-path */
function rest(w, h, m, n) {
  const ecken = [[0, 0], [w, 0], [w, h], [0, h]], seite = ([x, y]) => (x - m[0]) * n[0] + (y - m[1]) * n[1], aus = [];
  ecken.forEach((a, i) => {
    const b = ecken[(i + 1) % 4], sa = seite(a), sb = seite(b);
    if (sa <= 0) aus.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) { const k = sa / (sa - sb); aus.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  });
  return aus.length > 2 ? `polygon(${aus.map(([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(",")})` : "inset(100%)";
}

/** Wie weit reicht der umgeknickte Teil der Seite vom Knick weg? */
const tiefster = (w, h, m, n) => Math.max(0, ...[[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => (x - m[0]) * n[0] + (y - m[1]) * n[1]));

export class Blatt {
  /** seite = wird umgeblättert, darunter = kommt zum Vorschein (beide liegen schon fertig gezeichnet im Rahmen) */
  constructor(rahmen, seite, darunter, vonOben = false) {
    this.W = rahmen.clientWidth;
    this.H = rahmen.clientHeight;
    this.S = klappGroesse(this.W, this.H);
    this.seite = seite;
    this.darunter = darunter;
    this.ey = vonOben ? 0 : this.H;
    this.t = 0;
    this.hebung = 0;
    this.glanz = el("div", { class: "b-glanz" });
    this.ruecken = el("div", { class: "b-ruecken" }, [seite.schein || null, this.glanz]);
    this.schatten = el("div", { class: "b-schatten" });
    this.klappe = el("div", { class: "b-klappe", "aria-hidden": "true" }, [this.schatten, this.ruecken]);
    this.tiefe = el("div", { class: "b-tiefe", "aria-hidden": "true" });
    darunter.falz.style.zIndex = 4;
    this.tiefe.style.zIndex = 5;
    seite.falz.style.zIndex = 6;
    this.klappe.style.zIndex = 7;
    rahmen.append(this.tiefe, this.klappe);
    this.male();
  }

  /** Seite auf Stand t bringen; hebung = zusätzliche Auslenkung der Ecke nach oben/unten (Finger) */
  setze(t, hebung = 0) { this.t = klemme(t, 0, 1); this.hebung = hebung; this.male(); }

  male() {
    const { W, H, S, ey, seite } = this;
    const innen = ey ? -1 : 1;
    let x = W * Math.cos(Math.PI * this.t);
    let y = ey + innen * Math.sin(Math.PI * this.t) * Math.min(H * 0.17, W * 0.3) + this.hebung * Math.sin(Math.PI * this.t);
    // Papier reißt nicht: Abstand zum Buchrücken bleibt höchstens so groß wie die Seite
    for (const [fy, lang] of [[ey, W], [H - ey, Math.hypot(W, H)]]) {
      const d = Math.hypot(x, y - fy);
      if (d > lang) { x *= lang / d; y = fy + (y - fy) * (lang / d); }
    }
    const dx = W - x, dy = ey - y, d = Math.hypot(dx, dy);
    const flach = d < 1;
    this.klappe.style.visibility = this.tiefe.style.visibility = flach ? "hidden" : "visible";
    if (flach) { seite.falz.style.clipPath = ""; return; }
    const n = [dx / d, dy / d], m = [(W + x) / 2, (ey + y) / 2], w = Math.atan2(n[1], n[0]);
    const hin = `translate(${m[0]}px,${m[1]}px) rotate(${w}rad) translate(${-S}px,${-S / 2}px)`;
    const her = `translate(${S}px,${S / 2}px) rotate(${-w}rad) translate(${-m[0]}px,${-m[1]}px)`;
    seite.falz.style.clipPath = rest(W, H, m, n);
    // Rückseite: dieselbe Seite, an der Knicklinie gespiegelt
    const mn = 2 * (m[0] * n[0] + m[1] * n[1]), b = -2 * n[0] * n[1];
    const um = `${her} matrix(${1 - 2 * n[0] * n[0]},${b},${b},${1 - 2 * n[1] * n[1]},${mn * n[0]},${mn * n[1]})`;
    this.klappe.style.transform = hin;
    this.ruecken.style.transform = this.schatten.style.transform = um;
    const breit = tiefster(W, H, m, n);
    // Schatten wächst sanft an und ist weg, bevor die Seite am Buchrücken ankommt – sonst gäbe es am Ende einen Ruck
    const nah = Math.min(1, m[0] / (W * 0.16));
    this.schatten.style.opacity = Math.min(nah, breit / 110).toFixed(3);
    this.tiefe.style.opacity = nah.toFixed(3);
    const streifen = (s) => `translate(${m[0]}px,${m[1] - S / 2}px) rotate(${w}rad) scaleX(${s / 100})`;
    this.glanz.style.transform = streifen(Math.min(breit, W * 0.42));
    this.tiefe.style.transform = streifen(Math.min(breit * 0.8, W * 0.2));
  }

  /** Am Finger führen: weich nachziehen, damit ein zittriger Finger die Seite nicht zittern lässt. */
  fuehre(t, hebung) {
    this.ziel = [t, hebung];
    if (this.fuehrt) return;
    this.fuehrt = true;
    const schritt = () => {
      if (!this.fuehrt || !this.klappe.isConnected) return;
      const [zt, zh] = this.ziel, a = zt - this.t, b = zh - this.hebung;
      if (Math.abs(a) > 0.0004 || Math.abs(b) > 0.3) this.setze(this.t + a * 0.32, this.hebung + b * 0.18);
      requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
  }

  /** Von selbst zu Ende blättern (oder zurückfallen). */
  fahre(ziel, ms, anlauf = true) {
    this.fuehrt = false;
    const von = this.t, h = this.hebung, kurve = anlauf ? weich : auslauf;
    return new Promise((ok) => {
      let start = 0;
      const schritt = (jetzt) => {
        if (!this.klappe.isConnected) return ok();
        start = start || jetzt;
        const k = klemme((jetzt - start) / ms, 0, 1), f = kurve(k);
        this.setze(von + (ziel - von) * f, h * (1 - f));
        if (k < 1) requestAnimationFrame(schritt); else ok();
      };
      requestAnimationFrame(schritt);
    });
  }

  ende() {
    this.fuehrt = false;
    this.klappe.remove();
    this.tiefe.remove();
    this.darunter.falz.style.zIndex = this.seite.falz.style.zIndex = "";
    this.seite.falz.style.clipPath = "";
  }
}
