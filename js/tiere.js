/* Alle Tiere der App: Bild img/tier-<name>.webp, Name auf Deutsch und Portugiesisch, Geräusch aus js/klang.js */
export const TIERE = {
  fuchs: ["ein Fuchs", "uma raposa", "fuchs"], hase: ["ein Hase", "um coelho", "hase"], igel: ["ein Igel", "um ouriço", "igel"], eule: ["eine Eule", "uma coruja", "eule"],
  schaf: ["ein Schaf", "uma ovelha", "schaf"], kuh: ["eine Kuh", "uma vaca", "kuh"], frosch: ["ein Frosch", "um sapo", "frosch"], ente: ["eine Ente", "um pato", "ente"],
  schwein: ["ein Schwein", "um porquinho", "schwein"], elefant: ["ein Elefant", "um elefante", "elefant"], katze: ["eine Katze", "um gato", "katze"], dino: ["ein Dino", "um dinossauro", "drache"],
  hund: ["ein Hund", "um cachorro", "hund"], loewe: ["ein Löwe", "um leão", "loewe"], tiger: ["ein Tiger", "um tigre", "tiger"], affe: ["ein Affe", "um macaco", "affe"],
  baer: ["ein Bär", "um urso", "baer"], panda: ["ein Panda", "um panda", "schmatzen"], koala: ["ein Koala", "um coala", "schnarchen"], maus: ["eine Maus", "um ratinho", "maus"],
  pferd: ["ein Pferd", "um cavalo", "pferd"], zebra: ["ein Zebra", "uma zebra", "pferd"], giraffe: ["eine Giraffe", "uma girafa", "hm"], esel: ["ein Esel", "um burrinho", "esel"],
  krokodil: ["ein Krokodil", "um jacaré", "schnapp"], schildkroete: ["eine Schildkröte", "uma tartaruga", "schritte"], schlange: ["eine Schlange", "uma cobra", "schlange"], pinguin: ["ein Pinguin", "um pinguim", "pinguin"],
  flamingo: ["ein Flamingo", "um flamingo", "ente"], papagei: ["ein Papagei", "um papagaio", "papagei"], hahn: ["ein Hahn", "um galo", "hahn"], kueken: ["ein Küken", "um pintinho", "kueken"],
  wal: ["ein Wal", "uma baleia", "wal"], delfin: ["ein Delfin", "um golfinho", "delfin"], hai: ["ein Hai", "um tubarão", "platsch"], fisch: ["ein Fisch", "um peixe", "blasen"],
  krake: ["ein Krake", "um polvo", "boing"], krabbe: ["eine Krabbe", "um caranguejo", "schnapp"], schnecke: ["eine Schnecke", "um caracol", "quietsch"], biene: ["eine Biene", "uma abelha", "biene"],
  marienkaefer: ["ein Marienkäfer", "uma joaninha", "biene"], schmetterling: ["ein Schmetterling", "uma borboleta", "glocke"], raupe: ["eine Raupe", "uma lagarta", "knack"], nilpferd: ["ein Nilpferd", "um hipopótamo", "nilpferd"],
  nashorn: ["ein Nashorn", "um rinoceronte", "nilpferd"], waschbaer: ["ein Waschbär", "um guaxinim", "wasser"], eichhoernchen: ["ein Eichhörnchen", "um esquilo", "knack"], reh: ["ein Reh", "um cervo", "reh"],
  einhorn: ["ein Einhorn", "um unicórnio", "zauber"], fledermaus: ["eine Fledermaus", "um morcego", "fledermaus"]
};
/** Reihenfolge, in der neue Bücher ihr Ei-Tier bekommen: erst die zwölf ersten, dann alle anderen */
const ERSTE = ["dino", "fuchs", "schwein", "eule", "schaf", "elefant", "frosch", "ente", "hase", "igel", "kuh", "katze"];
export const NEUERE = Object.keys(TIERE).filter((t) => !ERSTE.includes(t));
export const TIER_FOLGE = [...ERSTE, ...NEUERE];

const ES = ["schaf", "schwein", "pferd", "zebra", "krokodil", "kueken", "nilpferd", "nashorn", "eichhoernchen", "reh", "einhorn"];
const hole = (t) => TIERE[t] || TIERE.fuchs;
export const tierWort = (t, s) => hole(t)[s === "pt" ? 1 : 0];
export const tierKlang = (t) => hole(t)[2];
export const tierEr = (t) => (ES.includes(t) ? "es" : /^eine /.test(hole(t)[0]) ? "sie" : "er");

/* Sehen sich ähnlich und kommen deshalb nicht in dieselbe Memory-Runde */
const AEHNLICH = [["hund", "fuchs", "eichhoernchen", "reh"], ["loewe", "tiger", "katze"], ["baer", "affe"], ["panda", "koala", "waschbaer", "maus"], ["pferd", "zebra", "esel", "einhorn", "kuh"], ["ente", "kueken"], ["hahn", "papagei"],
  ["wal", "delfin", "hai"], ["krabbe", "marienkaefer"], ["frosch", "krokodil", "dino"], ["schlange", "raupe"], ["nilpferd", "nashorn", "elefant"], ["flamingo", "krake"], ["eule", "fledermaus"]];
export const aehnlich = (a, b) => AEHNLICH.some((g) => g.includes(a) && g.includes(b));
