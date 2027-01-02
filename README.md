# Unsere Bücherwelt

Ein Erlebnisbuch für kleine Kinder: eine Papierwelt zum Schieben, Bücher zum Vorlesen, Antippen und Mitmachen.
Läuft als App auf iPad, Tablet und Handy, auch ohne Internet. Alles bleibt auf dem Gerät.

## Für Eltern

- **Elternbereich:** oben rechts das Schloss gedrückt halten, kleine Rechenaufgabe lösen.
- **Neues Buch:** „Neues Buch“ → Auftrag für ChatGPT kopieren → in ChatGPT einfügen → ZIP-Datei herunterladen → „Datei auswählen“.
  Einzelne Bilder plus Text oder eine PDF gehen auch.
- **Ansicht:** im Querformat immer links das Bild und rechts der Text, im Hochformat oben das Bild und unten der Text.
- **Tipp-Punkte:** Buch antippen → „Texte und Tipp-Punkte“, dann ins Bild tippen, Geräusch und Wort wählen, mit dem Finger verschieben.
- **Memory-Haus:** steht ganz links in der Welt. Eier antippen, bis sie kaputtgehen, und gleiche Tierchen finden. Bei jedem falschen Paar sieht man kurz alle Tiere. Jede Runde bringt andere Tiere. Unter jedem offenen Tier steht klein sein Name auf brasilianischem Portugiesisch.
- **Sichern:** „Sichern und Einstellungen“ → „Alles sichern“. Sicherungen der früheren App lassen sich ebenfalls zurückholen.
- **Aus dem Buch heraus:** Haus-Knopf oben links gedrückt halten.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `index.html`, `css/app.css`, `js/` | die App, ohne Build-Schritt |
| `img/` | Papier-Zeichnungen, erzeugt mit `werkzeug/kunst.py` |
| `buecher/` | die mitgelieferten Bücher im Format `erlebnisbuch-1` |
| `library/` | Original-Seiten der früheren App, von der neuen App nicht mehr benutzt |

| Datei | Aufgabe |
| --- | --- |
| `js/start.js` | Start, Einstellungen, Schutz vor versehentlichem Verlassen |
| `js/welt.js` | Startwelt mit Tag und Nacht |
| `js/leser.js` | Szene anzeigen, Tipp-Punkte, Ei am Ende |
| `js/memory.js` | Memory-Haus: 15 Eier, 7 Tierpaare und ein Zauberstern |
| `js/tiere.js` | alle 50 Tiere mit Namen und Geräusch |
| `js/blaettern.js` | Umblättern wie eine echte Buchseite |
| `js/spiele.js` | Mitmach-Spiele |
| `js/klang.js` | alle Geräusche, live erzeugt |
| `js/teilchen.js` | Sterne, Regen, Konfetti … |
| `js/eltern.js`, `js/import.js`, `js/auftrag.js` | Elternbereich, Import und Sicherung, Auftrag für ChatGPT |
| `js/daten.js` | Speicher auf dem Gerät (IndexedDB) |

## Ein Buch fest mitliefern

1. Ordner `buecher/<name>/` mit `buch.json` und den Bildern anlegen (Bilder höchstens 1600 Pixel, JPG).
2. In `buecher/liste.json` eintragen: `id`, `ordner`, `stand` (1), `reihe`, `titel`, `szenen`.
3. Ein vorhandenes Buch geändert? `stand` um 1 erhöhen, dann laden die Geräte es neu.

Der genaue Aufbau von `buch.json` steht in `js/auftrag.js`. Koordinaten sind Prozent vom Bild, `r` ist Prozent der Bildbreite.

## App ändern

In `service-worker.js` `VERSION` erhöhen und neue Dateien in die Liste eintragen. Die Geräte holen sich die neue Fassung beim übernächsten Start.

Schriften: Grandstander und Andika (SIL Open Font License). PDF-Import: PDF.js (Apache 2.0).
