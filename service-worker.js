/* Service Worker: hält die App selbst offline bereit. Die Bücher liegen in der Datenbank des Geräts
   (IndexedDB) und werden hier weder gespeichert noch gelöscht.
   Bei jeder Änderung an der App: VERSION erhöhen. Neue Dateien unten eintragen. */
const VERSION = "3.4.0";
const LAGER = "buecherwelt-" + VERSION;
const APP = [
  "./",
  "index.html",
  "manifest.json",
  "css/app.css",
  "js/start.js",
  "js/auftrag.js",
  "js/blaettern.js",
  "js/daten.js",
  "js/eltern.js",
  "js/hilfe.js",
  "js/import.js",
  "js/klang.js",
  "js/leser.js",
  "js/memory.js",
  "js/pdf-tools.js",
  "js/spiele.js",
  "js/teilchen.js",
  "js/tiere.js",
  "js/welt.js",
  "js/zip.js",
  "fonts/andika-latin-400-normal.woff2",
  "fonts/andika-latin-700-normal.woff2",
  "fonts/grandstander-latin-700-normal.woff2",
  "fonts/grandstander-latin-800-normal.woff2",
  "img/ei-0.webp",
  "img/ei-1.webp",
  "img/ei-2.webp",
  "img/ei-3.webp",
  "img/ei-oben.webp",
  "img/ei-unten.webp",
  "img/land-berge.webp",
  "img/land-gras.webp",
  "img/land-huegel.webp",
  "img/land-wiese.webp",
  "img/memory-fenster.webp",
  "img/mond.webp",
  "img/nest.webp",
  "img/ort-ballon.webp",
  "img/ort-baum.webp",
  "img/ort-haus.webp",
  "img/ort-memory.webp",
  "img/ort-pilz.webp",
  "img/ort-rakete.webp",
  "img/schnecke.webp",
  "img/sonne.webp",
  "img/stall.webp",
  "img/tier-affe.webp",
  "img/tier-baer.webp",
  "img/tier-biene.webp",
  "img/tier-delfin.webp",
  "img/tier-dino.webp",
  "img/tier-eichhoernchen.webp",
  "img/tier-einhorn.webp",
  "img/tier-elefant.webp",
  "img/tier-ente.webp",
  "img/tier-esel.webp",
  "img/tier-eule.webp",
  "img/tier-fisch.webp",
  "img/tier-flamingo.webp",
  "img/tier-fledermaus.webp",
  "img/tier-frosch.webp",
  "img/tier-fuchs.webp",
  "img/tier-giraffe.webp",
  "img/tier-hahn.webp",
  "img/tier-hai.webp",
  "img/tier-hase.webp",
  "img/tier-hund.webp",
  "img/tier-igel.webp",
  "img/tier-katze.webp",
  "img/tier-koala.webp",
  "img/tier-krabbe.webp",
  "img/tier-krake.webp",
  "img/tier-krokodil.webp",
  "img/tier-kueken.webp",
  "img/tier-kuh.webp",
  "img/tier-loewe.webp",
  "img/tier-marienkaefer.webp",
  "img/tier-maus.webp",
  "img/tier-nashorn.webp",
  "img/tier-nilpferd.webp",
  "img/tier-panda.webp",
  "img/tier-papagei.webp",
  "img/tier-pferd.webp",
  "img/tier-pinguin.webp",
  "img/tier-raupe.webp",
  "img/tier-reh.webp",
  "img/tier-schaf.webp",
  "img/tier-schildkroete.webp",
  "img/tier-schlange.webp",
  "img/tier-schmetterling.webp",
  "img/tier-schnecke.webp",
  "img/tier-schwein.webp",
  "img/tier-stern.webp",
  "img/tier-tiger.webp",
  "img/tier-wal.webp",
  "img/tier-waschbaer.webp",
  "img/tier-zebra.webp",
  "img/wolke-1.webp",
  "img/wolke-2.webp",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png"
];
/* nur für den PDF-Import, darf beim ersten Start fehlen */
const SPAETER = [
  "vendor/pdfjs/pdf.min.js",
  "vendor/pdfjs/pdf.worker.min.js",
  "vendor/pdfjs/standard_fonts/FoxitDingbats.pfb",
  "vendor/pdfjs/standard_fonts/FoxitFixed.pfb",
  "vendor/pdfjs/standard_fonts/FoxitFixedBold.pfb",
  "vendor/pdfjs/standard_fonts/FoxitFixedBoldItalic.pfb",
  "vendor/pdfjs/standard_fonts/FoxitFixedItalic.pfb",
  "vendor/pdfjs/standard_fonts/FoxitSerif.pfb",
  "vendor/pdfjs/standard_fonts/FoxitSerifBold.pfb",
  "vendor/pdfjs/standard_fonts/FoxitSerifBoldItalic.pfb",
  "vendor/pdfjs/standard_fonts/FoxitSerifItalic.pfb",
  "vendor/pdfjs/standard_fonts/FoxitSymbol.pfb",
  "vendor/pdfjs/standard_fonts/LICENSE_FOXIT",
  "vendor/pdfjs/standard_fonts/LICENSE_LIBERATION",
  "vendor/pdfjs/standard_fonts/LiberationSans-Bold.ttf",
  "vendor/pdfjs/standard_fonts/LiberationSans-BoldItalic.ttf",
  "vendor/pdfjs/standard_fonts/LiberationSans-Italic.ttf",
  "vendor/pdfjs/standard_fonts/LiberationSans-Regular.ttf"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(LAGER);
    await c.addAll(APP.map((u) => new Request(u, { cache: "reload" })));
    await Promise.allSettled(SPAETER.map((u) => c.add(new Request(u, { cache: "reload" }))));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    // Nur eigene Lager aufräumen: unter derselben Adresse liegen auch andere Apps.
    for (const k of await caches.keys()) if (/^(buecherwelt|kb)-/.test(k) && k !== LAGER) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/buecher/") || u.pathname.includes("/library/")) return;
  e.respondWith((async () => {
    const c = await caches.open(LAGER);
    const da = await c.match(r, { ignoreSearch: true });
    if (da) return da;
    try { return await fetch(r); } catch (_) { return (r.mode === "navigate" && (await c.match("index.html"))) || Response.error(); }
  })());
});
