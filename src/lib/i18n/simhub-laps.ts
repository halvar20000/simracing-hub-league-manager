import type { CrLang } from "./cas-rating";

const de = {
  mine: "Meine Runden",
  team: "Team-Runden",
  mineIntro: "Deine schnellste saubere Runde pro Strecke und Auto, trocken und nass getrennt. Das SimHub-Plugin speichert sie, wenn es mit CLS verbunden ist, und richtet den Pedal-Pfeil danach.",
  teamIntro: "Runden aller Fahrer von CAS-Tech Performance und CAS-Tech Endurance. Mit „Als Vorlage“ fährst du nach der Runde eines Teamkollegen: Der Pfeil und der Renningenieur im SimHub-Plugin nehmen dann sie statt deiner eigenen. Im Auto ist sie nach spätestens einer Minute da.",
  noneMine: "Noch keine Runde. Verbinde das SimHub-Plugin mit CLS und fahr eine ganze saubere Runde.",
  noneTeam: "Noch keine Runden im Team.",
  noTeam: "Dieser Bereich ist für Fahrer, die in einer laufenden Saison für CAS-Tech Performance oder CAS-Tech Endurance gemeldet sind.",
  plugin: "Zum SimHub-Plugin",
  track: "Strecke", car: "Auto", cond: "Bedingung", time: "Zeit", gap: "Abstand", driver: "Fahrer", setup: "Setup", fuel: "Sprit", temp: "Strecke °C", date: "Datum",
  dry: "trocken", wet: "nass", modified: "geändert",
  wetness: ["", "trocken", "fast trocken", "ganz leicht nass", "leicht nass", "mäßig nass", "sehr nass", "extrem nass"],
  view: "Ansehen", compare: "Mit meiner vergleichen", del: "Löschen", delSure: "Diese Runde löschen? Auch auf deinen PCs wird sie dann entfernt.",
  use: "Als Vorlage", using: "Vorlage aktiv", stop: "Vorlage beenden", template: "Vorlage",
  you: "du", shareOn: "Dein Team (CAS-Tech Performance / Endurance) sieht deine Runden.", shareOff: "Deine Runden sieht nur du.",
  shareStop: "Nicht mehr teilen", shareStart: "Mit dem Team teilen",
  filter: "Filtern", all: "alle",
  speed: "Tempo (km/h)", pedal: "Gas (+) / Bremse (−) in %", delta: "Zeit gegenüber {ref} (s) – oben = langsamer", distance: "Meter ab Start/Ziel",
  zones: "Bremszonen", wholeLap: "Ganze Runde",
  zonesSolo: "Tipp auf eine Zone in der Karte oder Tabelle, dann siehst du sie darunter groß. Beim Rollen stehst du weder auf der Bremse noch auf dem Gas: Das ist fast immer verschenkte Zeit.",
  zonesVs: "Tipp auf eine Zone, dann siehst du sie darunter groß. In Klammern steht der Unterschied zu {ref}. Alle Zonen zusammen ergeben den ganzen Abstand der beiden Runden.",
  zone: "Zone", zTime: "Zeit", zBrake: "Bremspunkt", zEntry: "Tempo davor", zLen: "Bremsweg", zMin: "langsamste Stelle", zCoast: "Rollen", zGas: "wieder Gas",
  zNo: "bremst hier nicht", zMe: "du bremst hier nicht", zNone: "In dieser Runde gibt es keine Bremszone.", right: "rechts", left: "links",
  zDelta: "Zeit in dieser Zone gegenüber {ref} (s) – oben = langsamer", start: "Start/Ziel", mapNote: "Form aus deinen Fahrdaten, Norden ist nicht unbedingt oben.",
  compareWith: "Vergleichen mit", onlyMine: "nur meine Runde", most: "Am meisten Zeit", mostLost: "verlierst du in", mostRoll: "Am längsten rollst du in",
  why: {
    brakeEarly: "{x} m früher gebremst", brakeLate: "{x} m später gebremst, dadurch langsam in der Kurve", slowMid: "{x} km/h langsamer in der Kurve", gasLate: "{x} m später am Gas",
    brakedLater: "{x} m später gebremst", fastMid: "{x} km/h schneller in der Kurve", gasEarly: "{x} m früher am Gas", slowIn: "{x} km/h langsamer angekommen", fastIn: "{x} km/h schneller angekommen",
  },
  notFound: "Diese Runde gibt es nicht (mehr) oder du darfst sie nicht sehen.", back: "Zurück", table: "Werte als Tabelle",
};
type Dict = typeof de;
const en: Dict = {
  mine: "My laps",
  team: "Team laps",
  mineIntro: "Your fastest clean lap per track and car, dry and wet separately. The SimHub plugin stores it when it is connected to CLS, and the pedal arrow follows it.",
  teamIntro: "Laps of all drivers of CAS-Tech Performance and CAS-Tech Endurance. \"Use as template\" makes you drive by a team mate's lap: the arrow and the race engineer in the SimHub plugin then use it instead of your own. It is in the car within a minute.",
  noneMine: "No lap yet. Connect the SimHub plugin to CLS and drive one full clean lap.",
  noneTeam: "No team laps yet.",
  noTeam: "This area is for drivers entered with CAS-Tech Performance or CAS-Tech Endurance in a running season.",
  plugin: "To the SimHub plugin",
  track: "Track", car: "Car", cond: "Conditions", time: "Time", gap: "Gap", driver: "Driver", setup: "Setup", fuel: "Fuel", temp: "Track °C", date: "Date",
  dry: "dry", wet: "wet", modified: "modified",
  wetness: ["", "dry", "mostly dry", "very lightly wet", "lightly wet", "moderately wet", "very wet", "extremely wet"],
  view: "View", compare: "Compare with mine", del: "Delete", delSure: "Delete this lap? It is then removed from your PCs too.",
  use: "Use as template", using: "Template active", stop: "Stop template", template: "Template",
  you: "you", shareOn: "Your team (CAS-Tech Performance / Endurance) sees your laps.", shareOff: "Only you see your laps.",
  shareStop: "Stop sharing", shareStart: "Share with the team",
  filter: "Filter", all: "all",
  speed: "Speed (km/h)", pedal: "Throttle (+) / brake (−) in %", delta: "Time against {ref} (s) - up = slower", distance: "Metres from start/finish",
  zones: "Braking zones", wholeLap: "Whole lap",
  zonesSolo: "Tap a zone on the map or in the table to see it enlarged below. While coasting you are neither on the brake nor on the throttle: that is nearly always time given away.",
  zonesVs: "Tap a zone to see it enlarged below. The difference to {ref} is in brackets. All zones together add up to the whole gap between the two laps.",
  zone: "Zone", zTime: "Time", zBrake: "Braking point", zEntry: "Speed before", zLen: "Braking distance", zMin: "Slowest point", zCoast: "Coasting", zGas: "Back on throttle",
  zNo: "does not brake here", zMe: "you do not brake here", zNone: "This lap has no braking zone.", right: "right", left: "left",
  zDelta: "Time in this zone against {ref} (s) - up = slower", start: "Start/finish", mapNote: "Shape from your driving data, north is not necessarily up.",
  compareWith: "Compare with", onlyMine: "my lap only", most: "Most time", mostLost: "is lost in", mostRoll: "You coast longest in",
  why: {
    brakeEarly: "braked {x} m earlier", brakeLate: "braked {x} m later, then slow in the corner", slowMid: "{x} km/h slower in the corner", gasLate: "{x} m later on the throttle",
    brakedLater: "braked {x} m later", fastMid: "{x} km/h faster in the corner", gasEarly: "{x} m earlier on the throttle", slowIn: "arrived {x} km/h slower", fastIn: "arrived {x} km/h faster",
  },
  notFound: "This lap does not exist (any more) or you may not see it.", back: "Back", table: "Values as a table",
};
export const LAP_DICTS: Record<CrLang, Dict> = { de, en };
export type LapDict = Dict;

export const nice = (slug: string) => slug.replace(/[_-]+/g, " ");
export const fmtLap = (s: number) => {
  const ms = Math.round(s * 1000);
  return `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(3).padStart(6, "0")}`;
};
export const fmtDay = (iso: string, lang: CrLang) =>
  iso ? new Date(iso).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }) : "–";
