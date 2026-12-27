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
