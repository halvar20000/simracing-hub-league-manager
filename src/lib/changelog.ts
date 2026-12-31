/**
 * Site changelog — single source of truth for the version number and the
 * public /changelog page.
 *
 * HOW TO UPDATE (do this with EVERY user-visible change):
 *   1. Add a new entry at the TOP of the array.
 *   2. Bump the version: new feature → minor (1.1.0 → 1.2.0),
 *      fix/small tweak → patch (1.1.0 → 1.1.1), big rework → major.
 *   3. Date format: YYYY-MM-DD (deploy date).
 *
 * The newest entry's version is shown in the footer.
 */

export type ChangelogEntry = {
  version: string;
  date: string; // YYYY-MM-DD
  changes: string[];
};

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "2.98.1",
    date: "2026-12-31",
    changes: ["Circuit Paul Ricard (all ten layouts) can be picked in the stint planner and when a round is created."],
  },
  {
    version: "2.98.0",
    date: "2026-12-30",
    changes: ["SimHub laps: every lap now shows its braking zones on a track map, with braking point, slowest point, coasting and throttle point. Compared with a team mate you see in which zone you lose time and why."],
  },
  {
    version: "2.97.0",
    date: "2026-12-30",
    changes: ["Groundwork for the coming CAS app for iPhone and Android: sign-in with a code, RSVP and notifications."],
  },
  {
    version: "2.96.0",
    date: "2026-12-30",
    changes: ["My CAS Rating: races you streamed on the official CAS stream are now listed in the history, with the CR each stream brought."],
  },
  {
    version: "2.95.1",
    date: "2026-12-29",
    changes: ["Roster: retired drivers are no longer included in the number of drivers, they are shown separately."],
  },
  {
    version: "2.95.0",
    date: "2026-12-28",
    changes: ["Penalty pool: penalty points for start zone offences can be registered directly by race control (iCASControl) at the green flag. They are listed with the reason under Incident Reports & Decisions."],
  },
  {
    version: "2.94.0",
    date: "2026-12-28",
    changes: ["SimHub page: plugin 0.11.0 brings the overlay CAS Start Zones for the formation lap (zone, distance to the next one, rules, your place and speed)."],
  },
  {
    version: "2.93.1",
    date: "2026-12-27",
    changes: ["SimHub page: the race engineer of plugin 0.10.0 gives tips before the corners and the result right after them."],
  },
  {
    version: "2.93.0",
    date: "2026-12-27",
    changes: [
      "My laps: your stored SimHub reference laps with conditions and a chart of speed, throttle and brake; delete them there.",
      "Team laps for the drivers of CAS-Tech Performance and CAS-Tech Endurance: compare your lap with a team mate's and use it as the template for the pedal arrow and the race engineer in the SimHub plugin. Sharing can be switched off under My laps.",
    ],
  },
  {
    version: "2.92.0",
    date: "2026-12-27",
    changes: [
      "SimHub plugin: the reference laps of the new pedal arrow are kept in your CLS account (one per track and car, dry and wet separately, with setup, fuel and temperature), so every PC you connect uses the same lap.",
    ],
  },
  {
    version: "2.91.0",
    date: "2026-12-24",
    changes: [
      "Event format per season (and per round if a round differs): session start, practice, qualifying (lone / open, split like AM 15 · PRO 15), warm-up and the races with their grid rule. Set on the season edit page; the stream tools read it from the overlay feed.",
    ],
  },
  {
    version: "2.90.2",
    date: "2026-12-22",
    changes: [
      "Driver of the Day: places lost while a car sits in a repair stop now count for its recovery too (only strategy stops are skipped).",
    ],
  },
  {
    version: "2.90.1",
    date: "2026-12-22",
    changes: [
      "Driver of the Day: repair stops after a start crash no longer hide the race's positions. A car that stopped with the field keeps only those stops for the pit-cycle check, so a driver who fell back in a crash and fought through the field gets his recovery (WCT Monza: the whole race had been skipped).",
    ],
  },
  {
    version: "2.90.0",
    date: "2026-12-22",
    changes: [
      "Admin › SimHub: which drivers connected the CAS SimHub plugin (connected, last seen, plugin version).",
      "Pit stops with tire readings (Race Logger and SimHub plugin) are now kept per race, not only for the 6 live hours: list per race in Admin › SimHub and as JSON at /api/overlay/pit-stops for race summaries.",
    ],
  },
  {
    version: "2.89.1",
    date: "2026-12-21",
    changes: [
      "Header: the CAS Rating badge no longer gets squeezed when the menu row is full (the number stuck out of its border into the profile picture).",
    ],
  },
  {
    version: "2.89.0",
    date: "2026-12-21",
    changes: [
      "SimHub plugin page (/simhub) in German and English (DE / EN switch, German by default like the CAS Rating pages), with a step-by-step picture of \"Connect to CLS\" and the plugin's newer features (penalty box, championship and CAS Rating if the race ended now).",
    ],
  },
  {
    version: "2.88.0",
    date: "2026-12-19",
    changes: [
      "SimHub plugin 0.5.0: the driver overlay shows your CAS Rating if the race ended now (and what one more incident costs) - /api/simhub/me sends the inputs of the CR formula.",
    ],
  },
  {
    version: "2.87.0",
    date: "2026-12-19",
    changes: [
      "SimHub plugin 0.4.0: once connected, the plugin page shows your CAS Rating (rating, place in the ranking, change since your last race) next to the CLS logo.",
    ],
  },
  {
    version: "2.86.0",
    date: "2026-12-19",
    changes: [
      "Admin result import: \"Aus Race-Log übernehmen\" - the race result of a round can be built from the Race Logger logs uploaded to it instead of the iRacing eventresult JSON (preview, then import & replace). Solo races only; team events still need the JSON. Checked against 64 imported races: positions, laps, incidents, status and best laps identical.",
    ],
  },
  {
    version: "2.85.0",
    date: "2026-12-19",
    changes: [
      "SimHub plugin: \"Connect to CLS\" - the plugin shows a code, you confirm it on /simhub/pair (signed in), done; no key to copy. Connected, it sends your tire wear after each pit stop (like the Race Logger) for the live stream - only for your own iRacing ID.",
      "Live pit stops: a stop sent by both the Race Logger and the SimHub plugin is kept once; a stop for another driver's iRacing ID is refused.",
      "SimHub page: select iRacing as the game in SimHub.",
    ],
  },
  {
    version: "2.84.0",
    date: "2026-12-19",
    changes: [
      "New page /simhub (menu \"SimHub Plugin\"): download of the CAS Community SimHub plugin for every driver - Race Control messages of the stewards on your dash, overlay or in VR, car ahead / behind with PRO / AM, incidents to the next penalty - with install steps. No login needed.",
    ],
  },
  {
    version: "2.83.0",
    date: "2026-12-19",
    changes: [
      "Race Control for the drivers: iCASControl (the stewards' tool) can send its race control messages here (POST /api/race-control/message, CLS race-logger token of an admin or steward), and the new CAS Community SimHub plugin shows them on the drivers' dash / overlay / VR - messages to all, private messages and penalties for the driver's own car (GET /api/overlay/race-control?subsession=&car=&cust=). Kept in memory for 6 hours only.",
    ],
  },
  {
    version: "2.82.2",
    date: "2026-12-19",
    changes: [
      "Admin roster: the waiting-list box also shows start number, iRacing ID, team, Pro/Am class (or \"not rated\") and car.",
    ],
  },
  {
    version: "2.82.1",
    date: "2026-12-19",
    changes: [
      "Roster: the waiting list now shows the same details as the grid (start number, iRacing ID, team, Pro/Am class, car), so drivers on it can see how they are classified.",
    ],
  },
  {
    version: "2.82.0",
    date: "2026-12-17",
    changes: [
      "Admin liveries: new Non-Team switch next to the CTP team liveries. Admins create colour variants of the GT3 cars for drivers outside the team (with the Pro/Am number box, without CAS TECH Performance), each with its own colours and logos, built on the same build server into Google Drive (Non-Team/<variant>).",
    ],
  },
  {
    version: "2.81.5",
    date: "2026-12-16",
    changes: [
      "iCASControl start ban: CLS now tells iCASControl which drivers may not start the race (GT3 WCT Round 1: \"Eligible R1\" not set). iCASControl removes them from the iRacing session as soon as they join, practice included.",
    ],
  },
  {
    version: "2.81.4",
    date: "2026-12-16",
    changes: [
      "GT3 WCT roster: until Round 1 has been raced, drivers who may not start Round 1 (no classification event driven) are marked \"Not eligible for R1\", with a note above the table listing them. On the waiting list, drivers who got a Round 1 place show \"R1 place offered\" / \"Starts R1\". The marks appear once the admins have set the Eligible R1 flag in the admin roster.",
    ],
  },
  {
    version: "2.81.3",
    date: "2026-12-15",
    changes: [
      "iPhone app: signing in now works in the app installed on the home screen. iOS kept the Discord login in Safari, so the app stayed signed out. Now the app opens a window where you sign in with Discord and confirm a short code; the app then signs itself in. If no window opens, go to league.simracing-hub.com/app-login in Safari and enter the code shown in the app.",
    ],
  },
  {
    version: "2.81.2",
    date: "2026-12-15",
    changes: [
      "CAS Rating, GT3 WCT: the place points now come from your position within your own driver class (Pro or Am), no longer from the overall result — an Am driver finishing P3 in Am is scored as P3 of the Am field. Drivers not yet classified keep their overall place. Applies to all counting WCT races, so ratings were recalculated.",
    ],
  },
  {
    version: "2.81.1",
    date: "2026-12-14",
    changes: [
      "Phones: the Twitch stream button in the next-race strip sits on its own line instead of squeezing the race text next to it. On Mein CAS the strip is hidden — the screen shows the next race and the live stream itself.",
    ],
  },
  {
    version: "2.81.0",
    date: "2026-12-14",
    changes: [
      "New \"Mein CAS\" screen (/me), the start screen of the phone app: your CAS Rating with your ranking place and trend, your next race with countdown, car and start number and a one-tap RSVP, your positions in every running championship, your last result with its CR points, everything waiting for you (open report window, iRacing invitation, pending registration, RSVP, waiting list) and a banner while a CAS stream is live. German by default, English via the DE/EN switch.",
      "Phone tab bar: Mein CAS · Rennen · CR · Streams · Mehr. The new \"Mehr\" page collects everything else (leagues, Hall of Fame, my registrations and reports, profile, notifications, app install).",
      "The installed app now opens on Mein CAS instead of the general home page.",
    ],
  },
  {
    version: "2.80.4",
    date: "2026-12-11",
    changes: [
      "Stream calendar and next-race banner: AI streams of the SFL Cup and the Combined Cup show their real start, 19:45, instead of the 19:00 race time.",
    ],
  },
  {
    version: "2.80.3",
    date: "2026-12-11",
    changes: [
      "Waiting list (admin and public roster): drivers are listed by their real name, not their Discord name. The admin list shows the Discord name underneath.",
    ],
  },
  {
    version: "2.80.2",
    date: "2026-12-11",
    changes: [
      "Admin roster: a driver who is not on the CAS Discord can still be approved on purpose. Instead of the locked Approve button there is \"Approve anyway ⚠\", which asks first (e.g. the Discord DM cannot reach him but he is already invited in iRacing). The edit page has the same option as a checkbox. The normal Approve stays blocked.",
    ],
  },
  {
    version: "2.80.1",
    date: "2026-12-10",
    changes: [
      "Admin roster: the yellow note under Accepted now reads \"set by CLS (old rule) · check iRacing\". It only marks drivers whose Accepted CLS set by itself under the old Discord-role rule; it is not a live Discord check (that is the \"Not on Discord\" tag next to the name).",
    ],
  },
  {
    version: "2.80.0",
    date: "2026-12-10",
    changes: [
      "Being on the CAS Discord is now required. Registering for a season (solo, team leader or team manager) is refused until you have joined the CAS Discord; the registration page says so with the invite link.",
      "Admin roster: every driver who is not on the CAS Discord shows \"Not on Discord\" (or \"No Discord linked\" for teammates entered by their team leader who never logged in to CLS with Discord). Such a driver cannot be approved until he joins and, for teammates, logs in to CLS with Discord once.",
    ],
  },
  {
    version: "2.79.6",
    date: "2026-12-10",
    changes: [
      "Admin roster: Sent sets Accepted by itself only for a driver who raced an earlier season of the same league with an accepted invitation (he is in the iRacing league roster already). Holding the Discord driver role no longer counts - new drivers could have it too and jumped to Accepted without ever getting the invitation notice.",
      "Rows set to Accepted by the old Discord-role rule show \"⚠ auto (Discord role) · check\" under Accepted.",
    ],
  },
  {
    version: "2.79.5",
    date: "2026-12-10",
    changes: [
      "Admin roster: the Pro/Am column shows PRO in red and AM in green (the stream colours); a driver without a class yet (Auto) has a grey dashed box, so it no longer looks like AM.",
      "Admin roster: when Accepted was set automatically on Sent (the driver already had the league's Discord driver role), a note under Accepted says so.",
    ],
  },
  {
    version: "2.79.4",
    date: "2026-12-10",
    changes: [
      "Discord race events: when a round's track is filled in later (e.g. \"Not yet determined\" → the real track), the existing event is renamed instead of a second event being created next to the old one.",
    ],
  },
  {
    version: "2.79.3",
    date: "2026-12-09",
    changes: [
      "Stream announcements never go out while another CAS stream is still running, also when the announcement was saved late or its Post-at time has come. They wait until that stream is over (nobody live on Twitch any more, or its time limit), so the post stays at the bottom of the channel instead of scrolling away during the race.",
    ],
  },
  {
    version: "2.79.2",
    date: "2026-12-05",
    changes: [
      "Stint planner: a new plan no longer starts with the Garage 61 card folded away (and no Show button) because it was folded in another plan on this device. A fresh Garage 61 pull or upload always opens the card.",
    ],
  },
  {
    version: "2.79.1",
    date: "2026-12-03",
    changes: [
      "CAS Rating regulation (DE + EN): Special Events like the Advents Cup now count like any race for performance and attendance.",
    ],
  },
  {
    version: "2.79.0",
    date: "2026-12-03",
    changes: [
      "New league \"CAS Special Events\" for one-off cups, starting with the Advents Cup 2026 (4 races). No points, no standings and no registration: the admins upload the iRacing result and every driver in it is registered automatically, so the race counts for the CAS Rating.",
    ],
  },
  {
    version: "2.78.3",
    date: "2026-12-03",
    changes: [
      "CAS Rating ranking: the table now lists only drivers who already have a rating (a race driven or streamed). Registered drivers still at 50.0 without a counted race are listed below under \"No rating yet\".",
    ],
  },
  {
    version: "2.78.2",
    date: "2026-12-02",
    changes: [
      "Stream announcements: the next announcement now always waits until the previous CAS stream is over — counted from the time that stream goes live, not from the race start — and an earlier \"Post at\" time no longer lets it jump ahead of a stream in between.",
    ],
  },
  {
    version: "2.78.1",
    date: "2026-12-01",
    changes: [
      "Re-registration DMs: drivers of the previous season are now included even when that season is already archived.",
    ],
  },
  {
    version: "2.78.0",
    date: "2026-12-01",
    changes: [
      "Re-registration DMs: while a season is open for registration, drivers of the league's running and previous season who have not signed up yet can get one personal Discord message with the registration link, plus one optional reminder before the first race. Off by default; admins switch it on per league, edit the text, send themselves a test and see who got what under Admin → League → Re-registration DMs.",
    ],
  },
  {
    version: "2.77.1",
    date: "2026-12-01",
    changes: [
      "Season page: registrations still waiting for approval are now listed in the roster too, marked \"Pending\" below the approved drivers, so everyone can see who has signed up. Approval and iRacing invitations work as before.",
    ],
  },
  {
    version: "2.77.0",
    date: "2026-12-01",
    changes: [
      "Discord stream announcements now @-mention the league's driver role (e.g. @WCT-Driver, @SFL-Driver), the same role the RSVP post pings. Set per league on the league edit page (field renamed to \"Driver role ID\").",
    ],
  },
  {
    version: "2.76.4",
    date: "2026-11-29",
    changes: [
      "CAS Rating: the ranking and rating pages now show drivers by their real name (as on the standings) instead of their Discord name; the Discord name is only used when no real name is on file.",
    ],
  },
  {
    version: "2.76.3",
    date: "2026-11-29",
    changes: [
      "Team result import (IEC): when a car is driven only by drivers registered with another team, it now gets its own team's car class instead of theirs. IEC Road Atlanta: Alemannia Aachen eSport (LMP2) and Alemannia Aachen Yellow (Porsche Cup) were listed in each other's class and have been corrected.",
    ],
  },
  {
    version: "2.76.2",
    date: "2026-11-28",
    changes: [
      "Team result import (IEC): a car whose iRacing team name or known team id points at a CLS team now keeps that team, even when an earlier car's drivers are registered there. Fixes two cars disqualified for the wrong car after drivers swapped cars between their teams.",
    ],
  },
  {
    version: "2.76.1",
    date: "2026-11-28",
    changes: [
      "Stint planner: the Roster now sits inside the Event card, so the Event tab needs less scrolling.",
      "Stint planner: Porsche Mission R pit rules use the 820 s from the iRacing table. It is electric, so that is the battery recharge.",
    ],
  },
  {
    version: "2.76.0",
    date: "2026-11-27",
    changes: [
      "Stint planner: the fuel tank size can be saved per car (\"Save for this car\" under the tank field). Every plan that picks that car afterwards is pre-filled with it, so the pit rules can turn the full-tank time straight into a refuel rate.",
      "Stint planner: the Default pit rule set now names the iRacing rule sets it covers (Global, WSC2017, PMNA, Rookie, NOTC, NOABS, NOABSTC).",
    ],
  },
  {
    version: "2.75.1",
    date: "2026-11-27",
    changes: [
      "Stint planner: on the Event tab the Pit-stop model now sits next to Event, the Roster below.",
      "Stint planner guide: new section 9 lists the iRacing pit rules per class and rule set exactly as the planner uses them, to check against the forum table.",
    ],
  },
  {
    version: "2.75.0",
    date: "2026-11-27",
    changes: [
      "Stint planner: iRacing pit rules per car class and rule set (Default, IMSA, NEC, DTM) in the pit stop card, from the iRacing forum table for 2026 S4. The class is recognised from the car name, or can be picked. One click fills in the refuel rate, the tyre change time, fuel-and-tyres-together or one-after-the-other, and the 30 s driver swap.",
      "Stint planner: the pit adjustment rule of the chosen class and rule set (e.g. ARB and wing changes during the fuel and tyre service) is shown above the stint schedule.",
    ],
  },
  {
    version: "2.74.2",
    date: "2026-11-27",
    changes: [
      "Stint planner: the Garage 61 Hide button now sits on the right, where Show Garage 61 is.",
    ],
  },
  {
    version: "2.74.1",
    date: "2026-11-27",
    changes: [
      "Stint planner (Preparation): Fuel profiles and Pace corrections are now folded away in Advanced mode too, behind a \"Show fuel profiles & pace corrections\" button. The values keep counting and are always printed.",
    ],
  },
  {
    version: "2.74.0",
    date: "2026-11-27",
    changes: [
      "Stint planner (Pit-stop model): \"Save for future plans\" next to Pit lane loss stores the figure for that track configuration. Every plan that picks the same track afterwards is pre-filled with it and can still overwrite it. One value per track and layout, for all car classes.",
    ],
  },
  {
    version: "2.73.0",
    date: "2026-11-27",
    changes: [
      "Stint planner: Margin Laps moved from the Event card to the head of the stint schedule and is now a number (0, 1 or 2) instead of a tick box. 1 is iRacing's normal finish, 2 adds a lap of fuel as a safety margin.",
      "Stint planner: a timed race now always ends on a whole lap — the last stint is fuelled for full laps (e.g. 24 instead of 23.4).",
      "Stint planner: total laps, fuel, pit stops and the projected finish are shown right under the stint table, so switching a stint to fuel-save shows at once how far the plan gets.",
      "Stint planner (Preparation): the \"Enable a fuel-saving profile\" switch is now in the Fuel-save strategy card, next to Rain. Fuel profiles and Pace corrections only show in Advanced mode.",
      "Stint planner (Pit-stop model): Driver swap sits next to Tyre change, with \"Tyres after fuelling\" directly below.",
    ],
  },
  {
    version: "2.72.1",
    date: "2026-11-27",
    changes: [
      "Stream calendar: races streamed by the AI-Streamer now link to the SimRacing Broadcast Twitch channel (sim_racing_broadcast), and their VODs are matched from there.",
    ],
  },
  {
    version: "2.72.0",
    date: "2026-11-27",
    changes: [
      "Stream calendar: \"AI-Streamer\" can now be picked as the streamer of a race, next to Thomas and Andreas, with its own column in the counts.",
    ],
  },
  {
    version: "2.71.0",
    date: "2026-11-27",
    changes: [
      "Admin stream calendar: clicking a race opens its stream announcement page (poster upload) directly, and a line under each race shows the poster state: posted, ready, or still to upload.",
    ],
  },
  {
    version: "2.70.0",
    date: "2026-11-26",
    changes: [
      "CAS Rating now counts in every league from 26 November 2026 — GT3 WCT, IEC, Combined Cup, SFL Cup, Porsche Community Cup and Fun League — including seasons that are already running. The first race after that is the IEC race on 28 November. The regulation explains the CAS leadership's decision.",
    ],
  },
  {
    version: "2.69.2",
    date: "2026-11-25",
    changes: [
      "Race Logger: practice, qualifying and warm-up logs are no longer attached to a round automatically. One had been ticked by default in the Driver of the Day form, so the award refused to compute (one race, two logs).",
      "Race Logger: a log is only auto-matched to a round at the same track. Before, a log could land on a round of another league at a different circuit.",
    ],
  },
  {
    version: "2.69.1",
    date: "2026-11-22",
    changes: [
      "IEC multi-team drivers: the car is now stored per team. A driver entered with a second team showed his home team's car in that team's row (e.g. a Mercedes in a Porsche Cup crew); the roster now shows the car of the team he drives for there, and changing it no longer changes his home team's car.",
    ],
  },
  {
    version: "2.69.0",
    date: "2026-11-22",
    changes: [
      "Admin roster: new \"Download Excel\" button — the roster as a real .xlsx file (filters on, columns sized), no more converting the CSV.",
      "Roster export (Excel and CSV): now includes the Team column in solo leagues with teams (GT3 WCT) and a Fee column (Paid / Not paid / Free) where the league charges a fee.",
    ],
  },
  {
    version: "2.68.1",
    date: "2026-11-22",
    changes: [
      "Registration: leagues without PayPal (GT3 WCT) no longer show a registration-fee notice to drivers at all; the admin roster keeps its Fee column (Paid / Not paid / Free).",
    ],
  },
  {
    version: "2.68.0",
    date: "2026-11-22",
    changes: [
      "Registration: the team picker also lists the teams from the league's earlier seasons, so a new season no longer starts with an empty list — pick your team instead of typing it (no more near-duplicate teams from a typo).",
      "Admin registration edit: the Team dropdown offers the teams from earlier seasons too; choosing one creates it in this season under exactly that name.",
      "Roster: the Fee column has a third option, Free, for drivers who don't pay a fee.",
      "Registration fee: when a league has no PayPal set up, drivers no longer see PayPal instructions — just the fee and a note that the admin tells them how to pay.",
    ],
  },
  {
    version: "2.67.0",
    date: "2026-11-20",
    changes: [
      "Streams: new public Stream Calendar (/streams/calendar) — which upcoming race is streamed live and on which Twitch channel, read-only, no login needed.",
      "Stream Calendar for other websites: /embed/stream-calendar is the same calendar as a plain page for an iframe (?theme=light for a light background).",
    ],
  },
  {
    version: "2.66.0",
    date: "2026-11-17",
    changes: [
      "Admin: new Lackierungen page — colours and logos of the CTP community liveries, build them on the livery server and see the previews.",
    ],
  },
  {
    version: "2.65.3",
    date: "2026-11-17",
    changes: [
      "Streams: replays of finished, archived seasons are listed again — the Porsche Cup (4th + 5th Season) and the older GT3 WCT and IEC streams were missing.",
    ],
  },
  {
    version: "2.65.2",
    date: "2026-11-17",
    changes: [
      "Next-race banner: the stream time comes only from the stream announcement (\"Stream goes live at\"); without one the banner says \"Live stream\" without a time instead of showing the race start.",
    ],
  },
  {
    version: "2.65.1",
    date: "2026-11-17",
    changes: ["Next-race banner: no more doubled round label (\"R9 · Round 9\")."],
  },
  {
    version: "2.65.0",
    date: "2026-11-17",
    changes: [
      "Next-race banner: a strip under the menu on every page shows the next race of any league – track, date, time and a countdown – and switches to LIVE while the race is running.",
      "When the race is streamed, the banner shows the stream with its start time and a Twitch link (who streams it, from the stream calendar); it turns purple while the stream is live.",
    ],
  },
  {
    version: "2.64.1",
    date: "2026-11-17",
    changes: [
      "The rest of the iRLM history is in CLS too: Porsche Community Cup seasons 1–3, TSS GT4 seasons 1–2, Combined Cup seasons 2–9 and GT3 WCT seasons 1–11 – 306 races and over 7,000 results, as archived seasons with the final standings as iRLM scored them.",
      "264 drivers from those years now have a driver profile with their full career; they get linked to their account when they sign in with Discord.",
    ],
  },
  {
    version: "2.64.0",
    date: "2026-11-17",
    changes: [
      "SFL Cup history is complete: seasons 1 to 6 from the old iRLM league manager are now in CLS as archived seasons, with every race, result and the final standings exactly as iRLM scored them.",
      "Driver profiles and statistics now include those races. The Hall of Fame links the old seasons to their standings.",
    ],
  },
  {
    version: "2.63.0",
    date: "2026-11-16",
    changes: [
      "Championship stars: every driver profile now shows a gold star above the name for each championship won and a silver star for each class title (Pro, Am, Silver, car class) – iRLM-era titles included. Hover a star to see which title it is.",
      "Driver profiles get a Titles section listing every championship, and the Hall of Fame title table shows the stars and links to the driver profiles.",
    ],
  },
  {
    version: "2.62.0",
    date: "2026-11-16",
    changes: [
      "New Hall of Fame page (menu: Hall of Fame): every champion of every CAS league on one page – overall champions with the full podium, Pro/Am and class champions and the team champions, newest season first, with a filter per league.",
      "It reaches back before CLS: the seasons that ran on the old iRLM league manager (GT3 WCT 1–11, Combined Cup 2–9, SFL Cup 1–6, PCC 1–3, TSS GT4 1–2, IEC Season 2) are included.",
      "Two rankings at the top: the drivers and the teams with the most titles across all leagues. Drivers are matched by iRacing ID, so titles from the iRLM days and from CLS add up.",
    ],
  },
  {
    version: "2.61.1",
    date: "2026-11-16",
    changes: [
      "Admin, Discord stats: the joined / left chart now reads the moderation channel in steps and keeps its progress, so the first full count no longer gets lost when it takes too long.",
    ],
  },
  {
    version: "2.61.0",
    date: "2026-11-16",
    changes: [
      "Admin, Discord stats: new chart of how many members joined and left the CAS Discord server per month since February 2024, with the net growth and totals per year. Counted from the join and leave messages in the moderation channel and updated daily with the stats refresh.",
    ],
  },
  {
    version: "2.60.0",
    date: "2026-11-16",
    changes: [
      "Stream announcements: the Twitch link now follows the stream calendar — races Thomas streams link to twitch.tv/sim_racing_broadcast, races Andreas streams to twitch.tv/cas_sim_tv; the league's link is only the fallback for races still open. A link typed into an announcement still wins. The automatic race-video (VOD) linking looks in the same channel.",
      "Stream announcements go to Discord right after the previous CAS stream (any league) has ended — checked every 10 minutes on Twitch (both channels offline), at the latest 4 h after that race's start (IEC 7 h) or at the announcement's own \"Post at\" time, whichever comes first.",
    ],
  },
  {
    version: "2.59.1",
    date: "2026-11-16",
    changes: [
      "Overlay feed: each round in /api/overlay/round-info now says who streams it (stream calendar), so the streamer's own tools only put their own races in the Twitch schedule.",
    ],
  },
  {
    version: "2.59.0",
    date: "2026-11-16",
    changes: [
      "CAS Rating: attendance now counts all your races, not just the last 10. Everybody starts at 50 %; the first races add the most, each further one a little less — 78 % after 10 races, 90 % after 20, 98 % after 40, no upper limit. Missing a race still changes nothing. Rules page (German and English) updated with a table.",
    ],
  },
  {
    version: "2.58.0",
    date: "2026-11-16",
    changes: [
      "CAS Rating: missing a race no longer costs anything. Attendance now only counts what you drive: every race in any league (Fun League and fill-in drives included) and every race you stream on the official CAS stream — 50 % plus 5 % per race, 100 % after 10 races. Races you do not drive, with or without declining, change nothing, and there is no no-show deduction in the CAS Rating any more (league no-show rules are unchanged). Rules page (German and English) and \"My CAS Rating\" updated.",
    ],
  },
  {
    version: "2.57.0",
    date: "2026-11-16",
    changes: [
      "Pre-races and exhibition races: a round can be marked as not scored (round edit, untick \"Scored round\"). It earns no championship points, does not count for the CAS Rating (no race, no no-show), is left out of drop-week counting and gets no RSVP, protest or results post in Discord. It stays in the calendar, the stream calendar and keeps its race reminder. Shown as \"Not scored\" in the season schedule.",
    ],
  },
  {
    version: "2.56.0",
    date: "2026-11-15",
    changes: [
      "CAS Rating logo on the rules, the ranking, My CAS Rating and the CR badge in the top bar.",
      "Direct links per language: add ?lang=en (or ?lang=de) to /cas-rating, /cas-rating/ranking or /rating to open that page in English (or German), whatever language was chosen before. Links on an English page stay English.",
    ],
  },
  {
    version: "2.55.3",
    date: "2026-11-14",
    changes: [
      "CLS shown inside another website (e.g. the CAS homepage): Discord does not allow signing in inside such a frame, so \"Sign in with Discord\" now opens CLS in a new tab instead, where the login works.",
    ],
  },
  {
    version: "2.55.2",
    date: "2026-11-14",
    changes: [
      "CAS Rating rules now also in English (DE / EN switch at the top of the page).",
      "\"My CAS Rating\" when you are not signed in: the page itself now offers \"Sign in with Discord\" and brings you straight back to your rating afterwards.",
    ],
  },
  {
    version: "2.55.1",
    date: "2026-11-14",
    changes: [
      "CAS Rating in German and English: \"My CAS Rating\" and the ranking now open in German, with a DE / EN switch at the top right of both pages (your choice is remembered). The rules page is in German.",
    ],
  },
  {
    version: "2.55.0",
    date: "2026-11-14",
    changes: [
      "CAS Rating is now public: \"CAS Rating\" in the top menu opens the rules (in German) — how the rating is calculated, special cases and how it orders waiting lists.",
      "New CAS Rating ranking: every CAS driver with their CR, highest first, with performance, attendance and races. Everybody starts at 50. Your own row is highlighted.",
    ],
  },
  {
    version: "2.54.4",
    date: "2026-11-13",
    changes: ["Top bar: the menu now starts right next to the logo; your CR and picture stay at the far right."],
  },
  {
    version: "2.54.3",
    date: "2026-11-13",
    changes: [
      "No-show penalty: the official CAS streamer of a race (stream calendar) no longer gets a no-show penalty point for that race when streaming instead of driving — no need to click Decline. Same rule as in the CAS Rating.",
    ],
  },
  {
    version: "2.54.2",
    date: "2026-11-13",
    changes: [
      "Top bar tidied up: your personal pages (Profile, My Registrations, My Reports, Team Stats, Race Logger) and Sign out are now in a menu behind your round Discord picture at the top right, so the bar fits on a normal screen without zooming out. On smaller windows everything is in the ☰ menu.",
    ],
  },
  {
    version: "2.54.1",
    date: "2026-11-13",
    changes: [
      "CAS Rating: your rating page (link on My Profile) is open as a preview. The CR badge at the top right appears once the rating goes live with the new SFL Cup season.",
    ],
  },
  {
    version: "2.54.0",
    date: "2026-11-13",
    changes: [
      "CAS Rating for every driver: once you are signed in, your CR is shown at the top right (like the licence in iRacing). Click it for your rating page — the licence card, the curve of your rating over time, your last 10 races with place, clean and penalty points, your attendance per league and the full history of every race that counted.",
      "The CAS Rating starts with the new SFL Cup season (first race 25 November). Until your first counted race you are at 50.",
    ],
  },
  {
    version: "2.53.0",
    date: "2026-11-13",
    changes: [
      "Admin: the CAS Rating is now calculated. New admin page \"CAS Rating – Berechnung\" (linked from the regulation page): choose per league the season it counts from, map the stream-calendar names to their CLS accounts, and see the full ranking with every driver's last 10 races, penalties, no-shows and attendance per league. Only published races of the chosen seasons count; until then everybody is at 50. Still admins only — nothing public yet.",
      "Withdrawing from a season now records the date, so the CAS Rating attendance can be frozen there.",
    ],
  },
  {
    version: "2.52.4",
    date: "2026-11-12",
    changes: [
      "Roster: a driver who already has the league's driver role on Discord is treated as already in the iRacing league when the invitation is set to Sent. No \"Discord role failed\" warning, no DM, no chat message, no reminder, and Accepted is set automatically.",
    ],
  },
  {
    version: "2.52.3",
    date: "2026-11-12",
    changes: [
      "CAS Rating page: the Fun League counts too; its races count fully for performance and as a bonus for attendance.",
    ],
  },
  {
    version: "2.52.2",
    date: "2026-11-12",
    changes: [
      "CAS Rating page: only races recorded in CLS count (no pre-race or one-off events), and each race of a double-race round counts on its own for performance and attendance.",
    ],
  },
  {
    version: "2.52.1",
    date: "2026-11-12",
    changes: [
      "CAS Rating page: streaming a race in the official CAS stream counts as taking part, and counting starts with each league's next season.",
    ],
  },
  {
    version: "2.52.0",
    date: "2026-11-12",
    changes: [
      "Admin: new CAS Rating page with the draft regulation for the planned CAS Rating, for admins only for now.",
    ],
  },
  {
    version: "2.51.0",
    date: "2026-11-09",
    changes: [
      "GT3 WCT introduction races: a driver who is not yet classified Pro or Am keeps his place in the race result but scores no points and takes no class position from anyone.",
      "Once he is classified, his class counts from the next race on. The introduction race keeps scoring nothing, so already published Pro/Am results do not change.",
      "Standings: drivers who are not classified yet are listed under the Pro and Am tables instead of disappearing.",
      "Driver edit page: shows his introduction races, with a button to count them normally after all.",
    ],
  },
  {
    version: "2.50.0",
    date: "2026-11-08",
    changes: [
      "Admin roster: setting the iRacing invitation to Sent now also gives the driver the league's driver role on Discord and mentions them in the league chat with a request to accept the invitation.",
      "League edit page: new fields for that driver role and league chat channel. Without a role entry, the RSVP role is used.",
      "The driver's Manage window shows whether the role and the chat message went through.",
    ],
  },
  {
    version: "2.49.0",
    date: "2026-11-06",
    changes: [
      "Admin roster: every driver now has a Manage button right next to the name, in all leagues. It opens one popup with status, fee, iRacing invite, iRacing accepted, edit and the other actions, so there is no more scrolling sideways.",
      "iRacing invitation: when an admin sets Invite to Sent, the driver gets a Discord message asking them to accept it in iRacing. If Accepted is still not set 48 hours later, the driver gets one reminder. A DM that could not be delivered is flagged in the roster.",
      "The email about a new driver registration now links straight to that driver's Manage popup.",
    ],
  },
  {
    version: "2.48.0",
    date: "2026-11-06",
    changes: [
      "IEC stewards: penalties are now given to a team directly. Each row of the decision form picks the team (car); naming the driver at the wheel is optional, and a team-only penalty is published with the team name alone.",
      "Collective cases (e.g. a mass false start): “⚑ Alle beschuldigten Teams übernehmen” adds one penalty row per accused car of a league report in one click, with the category and comment of the first row.",
    ],
  },
  {
    version: "2.47.0",
    date: "2026-11-04",
    changes: [
      "Admin: new stream calendar. Shows week by week who streams which GT3 WCT, Combined Cup, SFL Cup, Porsche Cup and IEC race, with the number of streams per person. Every race has a dropdown to change the streamer.",
    ],
  },
  {
    version: "2.46.2",
    date: "2026-10-31",
    changes: [
      "Team events (IEC): drivers may race for another team and in another car than they registered with — the result import no longer warns about it and no longer disqualifies the driver. Only the TEAM must race its registered car; a team in another car is disqualified (team result and the crew's results of that race).",
    ],
  },
  {
    version: "2.46.1",
    date: "2026-10-28",
    changes: [
      "Fixed: when a driver linked his Discord login to an existing CLS account, a team he led lost its Teamchef — Manage Team then failed for him and for admins. The link now keeps team leadership (and Driver of the Day, stint-plan access and race logs) with the driver.",
      "Manage Team no longer crashes on a team whose Teamchef is missing.",
    ],
  },
  {
    version: "2.46.0",
    date: "2026-10-28",
    changes: [
      "CAS League as an app: on Android and iPhone you can now install CLS to your home screen (league.simracing-hub.com/app). It opens full screen with its own icon, no app store needed.",
      "Push notifications: switch them on per device under Profile → Notifications. You get a reminder about an hour before each of your races, a note when the RSVP opens, when results are published and when the incident-reporting window opens after a race you drove. Optionally the results of every CAS league. On iPhone, notifications work in the installed app (iOS 16.4 or newer).",
      "Phones: the menu now folds into a menu button, and a tab bar at the bottom takes you to Home, Leagues, Calendar, Streams and your profile.",
      "New site icon (CAS) in browser tabs and on the home screen.",
    ],
  },
  {
    version: "2.45.0",
    date: "2026-10-25",
    changes: [
      "Stream overlays: the team championship table can now be shown on the league stream, in the same look as the starting grid and the results.",
    ],
  },
  {
    version: "2.44.0",
    date: "2026-10-15",
    changes: [
      "Stream overlays: the overlay data can now show a season as it stood before a given round. Broadcasts made later from the replay of a round can show the previous round's results, the table and the schedule from before that round instead of today's.",
    ],
  },
  {
    version: "2.43.0",
    date: "2026-10-15",
    changes: [
      "Race Logger 1.4.1: please download it again. Version 1.4.0 did not send the finished log to the league site, had no setup page at localhost:5009/league, and the .exe could lose its log when it was closed. 1.4.1 brings all of that back, together with the tire data.",
      "Live tire wear on the league stream: with Race Logger 1.4.1 and your key set, your own pit stop (tread left per corner, fresh or used set, stop time) is sent the moment you leave the pit lane, so the broadcast can show it. Only your own car, nothing else. You can switch it off on the setup page (\"Send my pit stops live\").",
    ],
  },
  {
    version: "2.42.0",
    date: "2026-10-15",
    changes: [
      "Stint planner de-briefing: new \"Tires and setup\" section. For every pit stop it shows what came off the car and what it went back out on — tread remaining per corner in percent, fronts on top — whether that set was fresh or a used one, and what was ordered in the pit box (tires, fuel, tearoff, fast repair). The setup that was driven is named above the table, with a marker when it had been edited in the garage.",
      "Needs Race Logger 1.4.0 or newer — download it again from the Race Logger page. The data exists only in the log of the driver who ran the logger: iRacing publishes tire data for the own car alone, and measures the tread only while the car stands in the box.",
      "An analysis made before this says so instead of showing an empty section — \"Re-analyse\" fills the tires in when the archived log holds them.",
    ],
  },
  {
    version: "2.41.1",
    date: "2026-10-12",
    changes: [
      "Pace references: the iRacing export bookmarklet no longer fails with \"Open the Pace Analysis chart first\" while the chart is on screen. If it cannot find the data right away it now asks you to switch the chart's Race week once and captures it then; if copying is blocked it opens a window with a Copy button. Replace your existing bookmark with the new line on the Pace references page.",
    ],
  },
  {
    version: "2.41.0",
    date: "2026-10-12",
    changes: [
      "Tabs and toggle buttons that are not selected are now shown as blue buttons instead of plain grey text — easier to spot (stint planner, round results, standings, calendar, streams).",
      "Stint planner, Preparation tab: new order that follows the work — Garage 61 lap times first, then the drivers, then fuel, rain, pace corrections and fuel saving, and finally availability with the stint length right above the schedule.",
      "Stint planner: the stint-length setting (fixed time, fixed laps or fuel) moved into the Availability & stint preferences card.",
      "Stint planner: new Rain card with a \"Rain expected\" switch. Unticked, all rain inputs are hidden (rain profile, wet penalties, the drivers' wet columns and rain preference, \"rain from\" in the schedule). Hiding never changes the plan.",
    ],
  },
  {
    version: "2.40.0",
    date: "2026-10-11",
    changes: [
      "IEC: a driver can now be entered with several teams in the same season — also in different classes (e.g. an LMP2 and a GT3 team). Adding a driver who already races for another team no longer moves him out of that team; he is simply added to the new one. Rosters, Manage Team and the team pages list him under every team he is in.",
      "IEC teams may now have up to 6 drivers.",
      "Admins can manage a driver's additional teams on the roster edit page.",
    ],
  },
  {
    version: "2.39.0",
    date: "2026-10-11",
    changes: [
      "IEC incident reports now name the car/team instead of every driver registered with it. You pick the car(s) involved from the cars that actually raced in that round, and can optionally name the driver at the wheel — even when that driver is registered with a different team.",
      "Stewards: in the IEC the penalty is issued to the team. The driver list in the verdict form is grouped by the car each driver sat in, and the penalty stays pinned to that team.",
      "Everyone registered with an accused team can now open the report, and the incident and decision pages show the team (and the named driver, if any).",
    ],
  },
  {
    version: "2.38.1",
    date: "2026-10-11",
    changes: [
      "IEC: a steward penalty now counts against the car the driver actually drove in that race, even when the driver is registered with a different team. Before, a penalty for a driver racing in another team's car was lost.",
      "IEC result import: cars are now matched to teams by their iRacing team name first, then by the team most of the crew is registered with. Before, a car whose crew was registered across two teams could land on the wrong team and the other team's car could disappear from the results (3h Fuji, Jurassic Kart Racing — corrected).",
      "The import summary now lists cars whose crew is registered with a different team, so they can be checked.",
    ],
  },
  {
    version: "2.38.0",
    date: "2026-10-09",
    changes: [
      "Fun League — Eternal Champion: the eternal table now counts each driver's last 20 races, taken only from the last 30 Fun League races. Regular drivers keep their newest 20 results; results older than 30 Fun League races drop out, so newcomers can always catch up. DNF and DSQ count as taking part. The Race by race view strikes results that no longer count.",
    ],
  },
  {
    version: "2.37.1",
    date: "2026-10-09",
    changes: [
      "Registration: your iRacing ID is now shown clearly on the registration form, since the league invitation in iRacing is sent to it. New drivers without an iRacing ID in their profile are sent to the profile first and come straight back to the registration after saving — the invitation link is no longer lost on the way.",
    ],
  },
  {
    version: "2.37.0",
    date: "2026-10-08",
    changes: [
      "New league: CAS Fun League — one-off races chosen by member vote. No championship, but all results add up to an eternal table whose leader is crowned the CAS Eternal Champion (the Standings link reads \"Eternal Champion\" in this league).",
      "Fun League registration asks for your current iRating; there is no car choice, since the car changes from race to race.",
    ],
  },
  {
    version: "2.37.1",
    date: "2026-10-08",
    changes: [
      "Stream overlays: the last-round feed now also carries the round's combined classification (both races added up, with bonus and penalty points), identical to the Combined tab on the round page.",
      "Stream overlays: the last-round feed also includes that round's Driver of the Day.",
    ],
  },
  {
    version: "2.37.0",
    date: "2026-10-08",
    changes: [
      "Stream overlays: a new public overlay feed lets the broadcast show the last round's results, the RSVP count for the next round (numbers only, no names) and the season's participation per round before a race.",
    ],
  },
  {
    version: "2.36.3",
    date: "2026-10-08",
    changes: [
      "GT3 WCT standings: the Combined table no longer shows the participation (bonus) points column — they never counted toward the Combined total. The Pro and Am standings still show and count them.",
    ],
  },
  {
    version: "2.36.2",
    date: "2026-10-07",
    changes: [
      "Fixed Discord login: signing in failed for everyone after Discord started sending an issuer parameter with the login callback.",
    ],
  },
  {
    version: "2.36.1",
    date: "2026-10-07",
    changes: [
      "Team registration: a submission that is rejected (for example a missing teammate iRating or a mistyped iRacing ID) no longer changes anything. Before, it could already have reset the registrant’s approved driver registration to pending, or left an empty team behind.",
      "Re-submitting your own team no longer sends approved drivers back to pending — only a move to a different team needs a new approval.",
      "Drivers who open the team registration page now see a clear “Register another team as Teammanager” link, because the normal form edits their own team.",
    ],
  },
  {
    version: "2.36.0",
    date: "2026-10-05",
    changes: [
      "Admins can now correct a submitted incident report. The case file in the steward area has a new \u201c✏️ Meldung bearbeiten\u201d section: accused drivers or teams, session, replay timestamp, lap, turn/sector, the outside-race flag, the description and the evidence links can all be changed \u2014 for example when a driver picked the wrong team as accused.",
      "The verdict is never touched by an edit. If a driver who already carries a penalty in the verdict is removed from the accused list, the penalty stays and the case file warns about it, so the standings never change without the stewards deciding it.",
      "Editing is limited to admins; stewards keep deciding verdicts as before.",
    ],
  },
  {
    version: "2.35.1",
    date: "2026-10-05",
    changes: [
      "Stewards dashboard: penalty pools of archived seasons are no longer shown. A \u201c📦 Show archived seasons\u201d link next to the heading brings them back (dimmed, with an Archived badge); the pools and their pages are unchanged.",
    ],
  },
  {
    version: "2.35.0",
    date: "2026-09-28",
    changes: [
      "Driver of the Day: pit stops no longer count as a comeback. The \u201crecovery\u201d part of the award (worst position \u2192 finish) used to read the running order over the whole race, pit stops included. A driver who stopped early dropped back, got the places back when everybody else pitted, and was scored as if he had fought his way back through the field \u2014 while a driver who lost places in the pits was counted as having a bad moment.",
      "Now the running order is ignored while the field is on different numbers of stops: from the first car entering pit road for a stop cycle until the last car has left it again plus about one lap. Only places lost and regained on track count as recovery. Positions gained (start \u2192 finish), overtakes and clean racing are unchanged.",
      "Races without pit stops score exactly as before. Very old race logs without session times fall back to ignoring each car\u2019s own in- and out-lap. The Race Center shows which method was used; awards computed before this version are marked there and change only when an admin recomputes them.",
    ],
  },
  {
    version: "2.34.0",
    date: "2026-09-20",
    changes: [
      "An admin can now DELETE a registration from the roster, not just set it to Withdrawn or Rejected. Until now a wrong entry \u2014 a duplicate, a typo\u2019d iRacing ID, somebody who signed up twice \u2014 stayed in the list for good. The Delete button sits next to Edit on the admin roster.",
      "It refuses the moment the registration carries history: race results, steward penalties, incident reports filed by or against the driver, or team line-up entries. The message names what is in the way and how many, because deleting those would quietly rewrite rounds that are already scored. Withdrawn and Retire remain the right tools there.",
      "The driver\u2019s CLS account is never deleted with the registration \u2014 the same person may be racing in another season. Deleting frees the grid seat, so the next driver on the waiting list moves up automatically.",
    ],
  },
  {
    version: "2.33.0",
    date: "2026-09-19",
    changes: [
      "Drivers can change their TEAM after approval again. Until now the team was frozen the moment an admin approved the registration, which meant a driver who had signed up independently, or who agreed a team seat after approval, had to ask an admin to move them. The team now follows exactly the same rule as the car: it stays editable until the driver's own first race result of the season has been uploaded.",
      "The approval is kept — changing team does not send the registration back to pending, and the admins get the usual “Updated registration” notification.",
      "The team size limit is enforced on these edits too, so an approved driver cannot move into a team that is already full.",
      "Unchanged: the start number is still fixed after the initial registration, and once a driver has raced, everything goes through an admin.",
    ],
  },
  {
    version: "2.32.1",
    date: "2026-09-17",
    changes: [
      "The Rounds column in the standings counted RACES, not rounds. On a league with two races per round it therefore showed twice the truth \u2014 SFL Cup 8th Season read 12 for a driver who had been to all six rounds. Affects SFL Cup, the Porsche Community Cup and the Combined Cup; single-race leagues were always right.",
      "The same figure decides the \"more rounds raced\" tiebreak and is exported to the standings .xlsx and the broadcast overlay, so those were reading the doubled number too.",
    ],
  },
  {
    version: "2.32.0",
    date: "2026-09-13",
    changes: [
      "IEC: steward penalty points now count against the TEAM, not the individual driver. The IEC is an endurance team championship \u2014 the car is entered by the team and the points are scored by the team \u2014 so a penalty handed to one driver was, until now, deducted from a championship nobody is racing for while the team kept every point it had been penalised over. The penalty lands on the entry that driver was racing, in the round it was incurred.",
      "The team championship table gained a Pen column, in both the list and the race-by-race view, and the race-by-race cells carry the deduction under the round score. It is a fixed column: a class with no penalties shows a dash rather than hiding it.",
      "The round page follows the same rule, so the entry's Pen. figure there and the championship total can never disagree. On IEC the driver tables no longer show these points \u2014 they are the team's.",
      "Deliberately scoped to the IEC. No other league changes how it is scored.",
    ],
  },
  {
    version: "2.31.2",
    date: "2026-09-13",
    changes: [
      "An iRacing ID pasted with a leading # (the way results tables and Discord render it) is now cleaned up instead of stored verbatim \u2014 \"#1189750\" becomes 1189750. Spaces and dots in a pasted number are handled the same way, on the team registration, Manage Team, profile and admin user forms alike. Two drivers had been registered as \"#1189750\" and \"#1346494\" and were invisible to the race import and the iRating sync.",
      "Anything that is not a number is refused outright rather than having digits picked out of it, and the profile form's live \"we know this driver\" lookup now recognises a pasted ID too.",
      "Registering a teammate whose name already exists in CLS under a different iRacing ID is now blocked, with the ID we already have quoted in the message. That is nearly always a mistyped ID, and it used to end with the same driver split across two accounts.",
    ],
  },
  {
    version: "2.31.1",
    date: "2026-09-12",
    changes: [
      "The per-car championships (Combined Cup's BMW M2 / Ray FF1600 / SpecRacer Ford tabs, and the By Car tab on every other league) now break a points tie the same way the rest of the site does: on equal points the driver with fewer incidents ranks higher. Until now that table sorted on points alone, so two drivers on the same score were left in whatever order the results happened to be read in.",
      "The car tables gained an Inc column, so the order is readable off the page instead of having to be taken on trust.",
      "Spotted on Combined Cup S11 after Navarra, where Ray FF1600 had two drivers on 47 points and put the one with 13 incidents ahead of the one with 8.",
    ],
  },
  {
    version: "2.31.0",
    date: "2026-09-10",
    changes: [
      "Drop weeks can now keep the participation points. A struck round loses its race points, as it always has, but the PCP earned in it stays in the season total — so a driver who turns up for more than the counting rounds is a few points ahead of one who does not, instead of racing for nothing.",
      "Switched on for GT3 WCT 14th Season, where 9 of 12 rounds count. Every other season keeps the old behaviour, and the 13th Season is untouched: this changes how a season is scored and does not belong in one that is already being raced. The switch sits on the admin season form (\"Drop weeks keep participation points\").",
      "The race-by-race table follows suit: on such a season the crossed-out round keeps its B column upright, and the legend says why.",
      "Which round gets dropped is decided on what dropping it actually costs. With the participation points safe, a retirement that scored nothing but the PCP costs zero — so it goes before a race the driver finished for three points, which is the round the old ranking would have struck.",
    ],
  },
  {
    version: "2.30.0",
    date: "2026-09-09",
    changes: [
      "Basics: each driver in the Roster now carries their iRating under the name — the sports-car figure from the last iRacing sync. A driver who has never been synced says \"no iRating\" rather than a number that isn't one.",
      "On an official-race plan, a driver with no synced figure falls back to the iRating typed into the driver table, which is the one the pace curve is read with anyway.",
    ],
  },
  {
    version: "2.29.0",
    date: "2026-09-09",
    changes: [
      "Basics, Easy mode: the Pit-stop model card is gone entirely — it is Advanced-only now. What a stop costs is settled once per car; Easy mode is for the run-up to a race.",
      "The Event card still states what a stop costs in Easy mode, and only points at the Pit-stop model card in Advanced, where the card actually exists. Nothing about the computation changed, and the printout still carries the whole card.",
    ],
  },
  {
    version: "2.28.0",
    date: "2026-09-09",
    changes: [
      "Preparation, Easy mode: the \"Enable a fuel-saving profile\" checkbox and the saving profile it opens are Advanced-only now. Saving is a decision you take against the Fuel-save card, which is Advanced too. A plan that already has it on keeps computing with it, and it is all on the printout as before.",
    ],
  },
  {
    version: "2.27.0",
    date: "2026-09-09",
    changes: [
      "The \"Switch to Advanced\" buttons inside the cards are gone, along with the grey note lines that carried them. The Easy/Advanced switch in the top bar is on every page and is the one place to do this.",
    ],
  },
  {
    version: "2.26.0",
    date: "2026-09-09",
    changes: [
      "\"Fair share\" moved off Basics into Availability & stint preferences, under the night window. It decides how the automatic line-up divides the laps, so it now sits with the other answers that steer it instead of among the fuel fields.",
    ],
  },
  {
    version: "2.25.0",
    date: "2026-09-09",
    changes: [
      "Pace corrections — temperature sensitivity, full/half wet and the traffic allowance — moved off Basics into their own card on Preparation, next to the fuel profiles. Advanced only: in Easy mode a plan runs on the standard lap time alone. A traffic allowance that is actually in effect still says so in Easy mode.",
      "The plan-wide \"double stints\" switch is gone. Doubling and tripling is each driver's own answer under Availability & stint preferences, which is where it belongs — the fill now pairs stints for the drivers who said they are happy to, leaves the ones who said \"ok\" to the balance figure, and rotates past everybody who said nothing.",
      "Basics is down to what the race is, who drives it and what a stop costs.",
    ],
  },
  {
    version: "2.24.0",
    date: "2026-09-09",
    changes: [
      "Basics: the Roster sits next to the Event card now, and the pit-stop model moved below it — the line-up is what you build first, the pit constants are set once per car.",
      "The pit-stop model card folds away, and starts folded. One line stays behind saying what the plan is counting with (flat pit loss, or that the detailed model is on), so nothing goes quiet. Per device, like the language and Easy/Advanced settings.",
      "The fold buttons on the pit and Garage 61 cards still work on a completed plan — they show a view, they are not part of the frozen data.",
    ],
  },
  {
    version: "2.23.0",
    date: "2026-09-09",
    changes: [
      "Preparation: Garage 61 can be hidden. Once a pull or an upload has data in the plan, a Hide button sits in the section header and folds the whole block away — import controls, lap pool, tables and the driver charts. The plan keeps every number it read; only the display goes.",
      "The choice is remembered per device, next to the language and Easy/Advanced settings, so the section stays folded on the pit-wall laptop and stays open on the one you import from.",
    ],
  },
  {
    version: "2.22.0",
    date: "2026-09-09",
    changes: [
      "\"Add someone who isn’t driving\" is a type-ahead now, the same one the roster uses: type two letters of the name instead of scrolling a dropdown of every CLS driver. ↑↓ and Enter work, and picking a name adds them straight away — the separate Add button is gone with the dropdown.",
      "The picker moved into its own component so both places genuinely share it rather than drifting apart. Two of them can sit on one page now, each with its own listbox id, which a screen reader needs to tell them apart.",
    ],
  },
  {
    version: "2.21.0",
    date: "2026-09-09",
    changes: [
      "The +1-lap finish is called \"Margin Lap\" now, in both languages — the term drivers actually use for it. The explanation next to it is unchanged: the race runs to the end of the lap the clock expires on and one more after it.",
      "The old \"Margin lap\" checkbox (one lap off every fuel-limited stint) is gone, because two controls on one card cannot wear the same name. Checked against the live database first: no saved plan had it switched on, so no schedule moved. An archived plan that carries the flag is still computed with it, so it re-opens exactly as it was signed off.",
      "The litre-based safety margin — Fuel reserve — is untouched and still on screen; that is where a margin belongs when you want it in litres rather than laps.",
    ],
  },
  {
    version: "2.20.2",
    date: "2026-09-09",
    changes: [
      "\"Aim for an even share\" is called \"Fair share\" now, in the German planner too — it is the term drivers already use, and a checkbox is easier to find under the name people say out loud than under a description of what it does.",
      "Dropped a dead translation block: both dictionaries still carried the phase labels from before the tab split. Nothing read them, and a stale duplicate is exactly what somebody translates by mistake.",
    ],
  },
  {
    version: "2.20.1",
    date: "2026-09-09",
    changes: [
      "Renamed the planner's live tab to \"Schedule & Live\" (\"Zeitplan & Live\"). \"During race\" described when you open it; the new name says what is on it — which is also what you look for when the race is already running.",
    ],
  },
  {
    version: "2.20.0",
    date: "2026-09-09",
    changes: [
      "The stint planner's two setup tabs \"Pace & fuel\" and \"Per driver\" are one tab now: Preparation. They were one sitting of the same work — a profile and the driver figures it falls back to when a driver has none — and having them apart meant changing tab to compare the two halves of one decision.",
      "Building a plan is now Basics → Preparation: settle what the race is, then feed it numbers. The card order inside is unchanged, and the totals strip appears once instead of twice.",
    ],
  },
  {
    version: "2.19.0",
    date: "2026-09-09",
    changes: [
      "The green-flag offset field is gone. \"Race start\" now simply means the moment the flag falls — on race day nobody types an offset in m:ss, somebody watches the flag and hits a button.",
      "That button is now on the During-Race tab as well, at the top, next to the stamped time. Re-stamping is the normal case rather than an edge case — races go green late, get red-flagged, or the plan is opened after the start — and until now it meant switching back to the first tab mid-race.",
      "Saved plans keep their green flag on exactly the same second: an existing offset is folded into the stored start once, on load. A plan reading \"17:29:18 + 2:30 offset\" now reads 17:31:48 — same flag, one field instead of two. Simply dropping the offset would have pulled every stint of every saved plan minutes forward.",
    ],
  },
  {
    version: "2.18.1",
    date: "2026-09-08",
    changes: [
      "RSVP: the no-show notice named the wrong series, and in three leagues it announced a penalty that does not exist. \"…may incur a penalty point in GT3 WCT\" was hardcoded, so a Combined Cup driver looking at his own round was told about a rule from a series he was not racing. Spotted by Thomas Kübler on a Combined Cup round.",
      "The sentence now reads the season it belongs to. Combined Cup, GT3 WCT and SFL Cup do penalise a no-show, and each is named by its own name. IEC, PCCD and NASCAR CAS Cup do not — and there the sentence is simply gone, rather than threatening a penalty nobody would ever receive.",
      "It also counts properly: the notice states the points that season actually deducts instead of always saying \"a penalty point\".",
      "The Discord attendance post had the same claim in its footer, equally unconditional. Both now come from one shared helper, so the website and the Discord message cannot drift apart again.",
    ],
  },
  {
    version: "2.18.0",
    date: "2026-09-08",
    changes: [
      "Stint planner: building a plan is now three tabs instead of one long scroll. Basics (event, pit stop, roster), Pace & fuel (what the team runs), Per driver (imported figures, the drivers table, availability) — then During race and After race as before. Johann Solowej's proposal draws these as separate pages and that is the right read: it was nine cards in a column with no stated order.",
      "Every setup tab carries the same six numbers at the top — stints, stops, laps, fuel, drivers, projected finish. Splitting the page costs the one thing the long scroll gave for free, that the schedule was always a scroll away, so you could see what a number did. This is the cheap half of that feedback, on every tab.",
      "The \"what is still missing\" checklist now switches tab before it scrolls. Its steps live on three different tabs now, and scrolling to a card on a hidden tab does exactly nothing.",
    ],
  },
  {
    version: "2.17.0",
    date: "2026-09-08",
    changes: [
      "Stint planner: worked through Johann Solowej's layout proposal. Three of his points were bugs rather than wishes, and those are the ones worth reading twice.",
      "The schedule no longer disappears when the Standard profile is empty. It was a chicken-and-egg: an unassigned stint has no driver to borrow pace from, so it fell back to the Standard profile, got zero laps, and the loop stopped at stint 1 — but you cannot assign the drivers of a schedule that does not exist yet. An empty field now falls back to the team's own average. A Standard profile that IS filled still wins, so no existing plan re-times itself.",
      "The fuel-save optimiser no longer overwrites what you entered. It used to write its winning strategy straight into the Standard profile, silently replacing a measured lap time and a measured consumption with a computed target nobody can drive to. It now leads with the question a pit wall actually asks — what would I have to hold to get one more lap out of the tank, and does that save a stop — in three rows: now, one lap more, two laps more. The full stop-count sweep is still there, folded away, as the analysis it always was.",
      "Rain is a real profile now: a wet lap time AND a wet consumption. The wet model was a lap-time penalty only, so a wet stint was fuelled at the dry figure and came up short — precisely the case where being wrong costs a stop. A wet lap is slower and therefore burns less. Half wet takes half of both. Leave it empty and nothing changes.",
      "New per-driver columns for what a driver personally loses in the wet, on a damp track, in traffic, and per 10 °C — rain is the widest spread there is between two people with the same dry pace. In Advanced mode; blank means the plan's own figure.",
      "Availability: \"max stints in a row\" is replaced by separate Double and Triple columns with three answers — happy to, ok, rather not. The old single limit was a number where the honest answer is \"fine, if that is what the plan needs\". Auto-fill reaches for \"happy\" first and treats \"rather not\" as the last resort before leaving a stint empty. Plans that used the old limit keep it.",
      "Margin lap: plan every fuel-limited stint one lap shorter than the tank allows. Unlike the litre reserve it scales with consumption, so it stays one lap in hand whether the car is thirsty in the wet or sipping at night.",
      "An official race now takes each driver's iRating in the drivers table and shows the target lap time the pace curve says it is worth — before the race, where it is useful, instead of only after the result file is uploaded.",
      "Fair share is a switch, and with it on the per-driver totals mark anyone under a quarter of an even share. Not the same question as the 85 % balance flag already there: this one asks whether a driver did enough of the race to have driven it at all.",
      "Half wet follows the rain profile when there is one (half of it, the average Johann described) and the measured fraction of the wet penalty when there is not — so the figure shown beside the field is the one the schedule actually uses.",
      "Easy mode is now the master switch it should have been: it also puts away Garage 61, the pace/fuel model choice and the schedule's tyre, stop-cost and track-temperature columns. It still only hides — a plan keeps computing exactly as it did, and where a hidden model is running, Easy says so.",
    ],
  },
  {
    version: "2.16.0",
    date: "2026-09-08",
    changes: [
      "Stint planner speaks German. The whole planner — plan, live race and debrief, plus the plan list, the race-log dashboard, the Garage 61 analysis and the gallery — now runs in German by default, with an EN/DE switch in the header next to the plan title. The choice is remembered per browser. Everything else on CLS stays English; the planner is the team's own tool and the team is German.",
      "Every field explains itself on hover. Point at a field — the label or the box, either one — and a line appears saying what belongs in it and what it changes: what \"Fuel to the grid\" is for, why the refuel time decides whether double-stinting saves anything, what \"Tyres still raceable at\" is actually asking. Roughly 200 explanations, on the fields that had none as well as the ones that used the old browser tooltip.",
      "New Easy / Advanced switch. Easy hides the detailed pit-stop model — the nine measured constants and the session-export measuring workflow — which is the one part of the planner most teams never touch. Nothing stops computing: if the detailed model is switched on, Easy says so and what a full service costs, with one click back to Advanced. A printout is always complete regardless of the mode.",
      "A new plan now says what it still needs. Instead of opening on an empty schedule under one sentence, there is a checklist above it — track, car, race length, lap time, fuel per lap, tank, drivers, session start — that ticks itself off and jumps to the card that owns each missing step. It disappears once the plan is complete.",
      "And it flags numbers that look wrong without blocking anything: a lap time typed as \"118.8\" instead of \"1:58.8\", a tank that lasts two laps or two hundred, a stint longer than the race, a track temperature with nothing measuring how lap time reacts to it. All of those produce a perfectly plausible-looking schedule and nothing on the page contradicted them.",
      "Every card heading has a \"?\" that opens the manual at the section covering it, in a new tab. The manual itself stays German.",
      "Column explanations in the wide tables open downwards rather than upwards: those tables scroll sideways, and a box that scrolls on one axis clips the other, so a tooltip drawn above a column header was cut off by its own table.",
    ],
  },
  {
    version: "2.15.1",
    date: "2026-09-07",
    changes: [
      "Stint planner: everything a pit stop costs now lives in the pit-stop card. The flat pit loss, the refuel time and the driver swap sat in the Event card while the measured constants sat two cards below, so answering \"what does a stop cost\" meant reading two places. The Event card now answers what the race is; the pit card answers what a stop costs, and says which of the two models is running.",
      "Johann Solowej's layout sketch is what prompted this. Almost everything in it already existed — the simple/detailed switch, measuring the constants from a session export, the whole event block — but he put his finger on the one grouping that was genuinely wrong.",
      "The official-race fields (reference lap, pace curve) are boxed off now instead of running on as a sub-heading: they apply only to an official race, so they should look conditional.",
      "Fixed a stale pointer while in there: the planner still sent people to \"Admin → Pace references\" for a missing curve. That library moved to the team statistics in 2.13.0 and is open to everyone on a team roster — it now links there.",
    ],
  },
  {
    version: "2.15.0",
    date: "2026-09-07",
    changes: [
      "Race-by-race standings: the strikethrough now marks the rounds THAT table actually dropped. The combined championship and the Pro/Am championship drop different rounds — each drops what is worst for its own total — but both views drew the class set, so on a Pro/Am season the combined table struck rounds its own sum had kept. The numbers were always right; the marks were not.",
      "Found through a driver's question, not a test: Markus Groß's combined row struck round 8 (21 points) while its total had in fact dropped round 12 (19 points). Reading the row against its own sum is how anybody would check a standings table, and it did not add up.",
      "Both drop sets are published per round now (droppedCombined / droppedClass) instead of one shared flag, so a table can never again strike a set that belongs to a different total.",
      "The race-by-race view finally says what the strikethrough means: \"durchgestrichen = Streichresultat, zählt nicht\", naming which championship's drop it is. It has been unexplained since the column existed.",
    ],
  },
  {
    version: "2.14.3",
    date: "2026-09-07",
    changes: [
      "Corrected the season arithmetic behind the self-writing pace-reference labels: it was anchored on iRacing's BUILD date, but a season starts the Tuesday AFTER its build, so every season sat a week early. Checked against the live members site, which reads Season 3 Week 12 of 13 today and announces Season 4 Week 1 for 14 September — the corrected anchor (2026 S3 race week 1 = 16 June 2026) reproduces both.",
      "A week-early anchor is the kind of error that looks right all season and is wrong exactly in the week a season turns over: a curve pulled between 8 and 14 September would have been labelled S4 while iRacing still called it S3. Existing labels are unaffected — the four curves saved so far were taken inside week 12 either way.",
    ],
  },
  {
    version: "2.14.2",
    date: "2026-09-07",
    changes: [
      "A pace curve now names itself. Leave the label empty and it composes as class · track · season · race week · session — \"GT3 Class · Fuji International Speedway · 2026 S3 W8 · Race\". The race week and the session type come straight out of the pasted file; nothing about the name has to be remembered.",
      "The season is derived, not typed. iRacing's export carries only an internal season id (6301, 6312 — different per series and meaningless outside their database), so the season was the one thing that had to be typed by hand, and four curves in a row ended up saying S4 when it was S3. Seasons run exactly 13 weeks without a gap, so one verified anchor — the 2026 S3 build of 9 June 2026 — fixes every season before and after it. The arithmetic reproduces iRacing's published build dates to the day.",
      "The bookmarklet now stamps the copied file with the moment you took the curve. That date decides the season, so re-generating a label in October for a curve pulled in August still says S3 rather than whatever season happens to be running. An older bookmarklet keeps working — the label then falls back to the day the curve was saved.",
      "Curves with no source line get one written for them: Series Insights, the page it came from and the day it was taken.",
      "Clearing the label of an existing curve and saving re-generates it — which is how the four mislabelled ones get fixed without pasting a hundred points again.",
    ],
  },
  {
    version: "2.14.1",
    date: "2026-09-07",
    changes: [
      "Pace references can be edited. The library could be added to and deleted from, but a typo in a label — a season written as S4 when it was S3 — could only be fixed by deleting the curve and pasting all hundred points again. Every field is editable now: label, car class, track, session type, source, note and the iRacing ids.",
      "Replacing the curve itself is optional and separate. Leave the paste box empty and the existing points stay exactly as they are; only paste when the curve was actually re-measured. A label is a label, a measurement is a measurement, and fixing the first must not risk the second.",
      "Editing sits behind one click per row, and the delete button moved inside it — a shared library should not offer \"delete\" next to \"download\".",
      "Each curve now shows who last touched it and when. Anyone on a team roster may add one and an admin may rewrite one, and a shared reference that de-briefings are measured against needs a name against it.",
    ],
  },
  {
    version: "2.14.0",
    date: "2026-09-07",
    changes: [
      "The race log is now parsed for the WHOLE FIELD, not only our own car. The logger always recorded every car in the session — 37 of them at Sebring, with lap times, positions, pit stops and penalties — and the parser threw all of it away except one fastest lap. A de-briefing that cannot say what the rest of the class was doing cannot answer the only question worth asking after a race: were we slow, or was everybody slow?",
      "New on the de-briefing: Klassenumfeld. Our median racing lap against the class median, ten minutes at a time, with the full-course yellows banded, plus the whole class in one table — median, spread, best, stops and average stop time. Our own row is highlighted.",
      "The class figures run through the SAME exclusion rules as our own: formation lap, start lap, in- and out-laps, yellows and restarts are out for a rival exactly as they are for us. A benchmark computed by different rules than the thing it benchmarks is worse than no benchmark.",
      "The parse is keyed by the iRacing session, not by the plan, and stored once. The second CAS team to open a de-briefing for the same race reads the existing parse instead of uploading the identical log — the log now belongs to the round, not to whoever happened to upload it.",
      "Two limits are stated on the page rather than hidden: the figures are per CAR, because the logger freezes the driver name at session start and a foreign car's laps cannot be split between its drivers; and stops count from 20 seconds of standing time, so drive-throughs do not make a clean team look like it lived in the box.",
      "Duplicate lap events are now de-duplicated per lap number. The logger re-reports laps it has already seen — one Sebring car sent 524 lap events for 92 laps — and every median in the old code counted them twice.",
    ],
  },
  {
    version: "2.13.0",
    date: "2026-09-07",
    changes: [
      "The pace-reference library moved out of the admin area and now lives with the team statistics: every driver on a team roster can open it, take the bookmarklet and add a curve. It was admin-only, which meant every new curve had to go through one person for no reason anybody could name.",
      "Reading and adding are open to that audience; changing or deleting an existing curve stays with admins. A curve is pointed at by stint plans and by every de-briefing built from them, so replacing one silently changes analyses that are already out — that is a different kind of act from adding a row.",
      "The library stays one shared collection rather than one per team: a curve for GT3 at Spa is the same curve whoever looks it up, and splitting it would mean the same hundred rows typed in three times. The .xlsx export follows the same rule.",
      "The page is in German now, like the rest of the team-statistics area.",
    ],
  },
  {
    version: "2.12.1",
    date: "2026-09-07",
    changes: [
      "Team statistics: dropped the Ø column from the per-race matrix. A driver's average over races they did not all share is not a comparison — Marco with four races and Florian with one sat in the same column looking rankable. The per-driver averages stay where they belong, on the totals table and on the driver's own page, where the number of races they rest on is visible.",
    ],
  },
  {
    version: "2.12.0",
    date: "2026-09-07",
    changes: [
      "Team statistics: click a driver's name for their own page. It opens with where they stand in the team — pace, consistency, safety and the gap to the team's fastest lap, each as a rank with the team average beside it, so a position is never read without its spread.",
      "Below that, every figure the history holds, race by race: both averages, the plan's prognosis, the best lap, the reference their own iRating was worth, all three ratios, incidents per hour, laps and stints.",
      "iRating and Relativperformance are drawn as two separate panels rather than one chart with two axes — two scales in one frame make lines look comparable when nothing about them is. Together they answer whether a driver holds their performance while the rating climbs.",
      "New: how the pace holds across a race. Every stint is now kept with the de-briefing, so a season can show whether the third stint is reliably slower than the first, and what the night costs. Both are measured as the gap to the plan's prognosis — the only figure that can be averaged across different tracks.",
      "Where a plan carried a Garage 61 import, practice pace sits next to race pace for the same track and car. It shows who brings their practice time into the race.",
      "League results — wins, podiums, points — stay on the public career page, which is now linked from the driver page rather than duplicated.",
    ],
  },
  {
    version: "2.11.0",
    date: "2026-09-07",
    changes: [
      "The de-briefing now shows how the race actually ran, on the page and in the PowerPoint: every lap over the race, the stint plan laid against what really happened, and a stint-by-stint table.",
      "Lap times over the race — all of them, not just the clean ones. The laps that are out of the averages (pit in and out, full-course yellows, the start lap) are drawn hollow so they read as context, and a lap slower than 25 % off the best is pinned to the top edge and marked, so one repair lap cannot flatten the whole trace.",
      "Stint plan against reality — two rows of bars on one race clock, coloured by driver, with the pit stops and their duration between them. It shows at a glance where the strategy held and where it did not; CLS is the only place that holds both halves, so nothing else in the team can draw it.",
      "Stint by stint — driver, laps, average and best lap, the plan's prognosis for that driver and the gap to it in seconds per lap, plus the stop that ended the stint. A bar chart of the average per stint and of the gap to the plan sits above it.",
      "The race logger's incidents are now kept with the session time they happened at, so incidents can be counted per stint instead of only per driver. Logs recorded before this carry no timestamps; the column then stays empty and says so rather than spreading a driver's total across their stints.",
    ],
  },
  {
    version: "2.10.1",
    date: "2026-09-07",
    changes: [
      "The de-briefing PowerPoint now carries the pictures and the notes from the plan. The title slide is built around the event poster and a shot from the race, and every other picture goes on an Impressionen slide — the same thing a team lead does by hand, from material that was already sitting in the plan.",
      "New slide for the plan's own notes, all three fields. The pit wall types into the during-race box for hours; that is the closest thing to a race log the team has, and an export that carried only the post-race line was throwing it away. A long log runs on to a second slide rather than being cut off.",
      "Pictures are shrunk to 1600 px before they go in — eight 4K screenshots straight from iRacing make a deck nobody can mail. A picture that cannot be fetched is skipped rather than failing the export.",
      "Fixed: a league round has no pace curve, so nobody has a Relativperformance, and the chart slide was left with an empty half. It now draws whatever metric exists across the full width and says why the other is missing.",
    ],
  },
  {
    version: "2.10.0",
    date: "2026-09-06",
    changes: [
      "New: a team statistic. Every race a de-briefing was made for, per driver, in one place — Relativperformance, Konstanz and incidents per hour race by race, the season trend, and the totals over a driver's whole record with the team. Reachable from the nav as Team Stats.",
      "Private by team: only the drivers of that team and CLS admins can open it. Because a team spans seasons and subteams, the statistic groups them — Black and Red are one squad to everybody driving in them, and a record that reset every season would answer no question anybody has.",
      "A stint plan is filed under the team its drivers are registered with; the de-briefing page says how it got there and lets whoever runs the plan correct it, for a guest line-up or a driver registered with two teams.",
      "Konstanz now follows the definition the team already uses — 1 − (Ø clean − beste Runde) ÷ beste Runde — instead of the standard deviation it launched with, so a CLS de-briefing can be laid next to the team's own sheet. One correction was made on the way: the sheet divides by 84600 where it means 86400, which lifted every consistency figure by about 2 %.",
      "The four races the team had kept by hand (Sebring, 24h Nürburgring, 6h Watkins Glen, 24h Spa) were imported so the trends are not empty on day one. They are marked as taken over rather than measured — a figure somebody typed and a figure the app measured are not the same kind of fact.",
    ],
  },
  {
    version: "2.9.0",
    date: "2026-09-06",
    changes: [
      "Stint Planner: after a race there is now a De-briefing — the summary a team lead would otherwise build by hand in PowerPoint, computed from the plan instead of typed. It opens from the plan page as soon as a race log is uploaded: five awards, a metric table per driver, the raw numbers behind them, and the trend over the season.",
      "The metrics are the ones Johann Solowej has been keeping by hand, with the same definitions: Relativperformance is the lap your own iRating was worth here divided by the lap you actually set (over 100 % = quicker than your rating), 10k-Performance measures the same against the fixed 10k reference so it stays comparable across races, and Konstanz is 1 − σ ÷ Ø over your clean laps — always each driver against their own laps, never driver against driver.",
      "Incidents are counted per hour driven rather than as a total. A raw total punishes whoever took the most stints, which is the opposite of what a de-briefing should reward.",
      "Also exports as an editable .pptx, so the deck can still be presented and extended with your own slides. The season trend is drawn as one small chart per driver rather than eleven lines on one frame — past about four lines nobody can follow a single driver, and the palette has six colours.",
      "The figures are frozen into a history table when a plan is marked completed (or on demand), so a correction made six weeks later cannot silently redraw an old season trend.",
      "Under the hood the race-log dashboard, the de-briefing page and the .pptx now read the same model out of one module. A metric computed twice is a metric that will one day disagree with itself in front of the team.",
    ],
  },
  {
    version: "2.8.2",
    date: "2026-09-06",
    changes: [
      "Pace references can be exported as a spreadsheet. Every saved curve gets a ⬇ .xlsx next to it, and there is an “Export all” above the library that puts the whole collection in one workbook — one sheet per curve with iRating, the lap time in seconds and as a readable lap time, plus an Info sheet listing where each curve came from (car class, track, session, iRacing season and race week) and what it says at 1000, 5000 and 10000 iR.",
      "Worth having because the source cannot be asked twice: iRacing refits the Pace Analysis curve every week and offers no way back to an earlier one. Once a curve is in CLS it is the only copy, and now it can be taken out again — for a backup, or to do your own maths on it without retyping a hundred rows.",
      "Admin only, unlike the standings export: the library is an internal working file typed in by hand from a members-site page, not ours to hand out.",
    ],
  },
  {
    version: "2.8.1",
    date: "2026-09-06",
    changes: [
      "The three notes fields on a stint plan — Pre-Race, During-Race, Post-Race — now have an ⤢ Enlarge button that opens the field over the whole page, with Escape to close. The small field stays exactly as it was for a quick line; the big one is for a race that is actually running. It is the same text either way, saved as you type.",
      "Printing a plan no longer loses the notes. A text box only prints what happens to be scrolled into view, so anything past the first few lines was silently missing from the paper — on a pit-wall note the worst thing that can go missing. The print version now carries the whole text, wrapped over as many pages as it needs, with the line breaks you typed. An empty notes field prints nothing at all instead of an empty box.",
    ],
  },
  {
    version: "2.8.0",
    date: "2026-09-06",
    changes: [
      "The race analysis no longer claims a clean race when nobody counted. The race logger takes its incidents from the broadcast dashboard on the same machine — and a driver running the standalone RaceLogger at home has no dashboard, so that log carries no incidents whether the race was spotless or a demolition derby. All three logs in the archive from the standalone logger have zero incident events against 589, 790 and 505 laps; a log recorded with the dashboard running has 58.",
      "Where nothing measured, the chart now says “not recorded” and explains why, instead of “No incidents — clean race”. A race is only called clean when something actually looked: the uploaded eventresult.json, which carries iRacing's own per-driver count, or a logger that recorded which source it used.",
      "The race logger can now count incidents by itself, with no dashboard. iRacing scores them and publishes the running count per driver; the logger watches it for jumps and writes the same events with the same severities. It stands down the moment the dashboard answers, so the two can never double-count, and it notes in the log which source was used — without that, a clean race and an unmeasured one look identical. Drivers need the new RaceLogger.exe.",
      "Driver of the Day is unaffected and always was: it takes start, finish and incidents from the eventresult, and only overtakes and the worst position from the log.",
    ],
  },
  {
    version: "2.7.0",
    date: "2026-09-06",
    changes: [
      "The race analysis no longer takes the stint plan's word for who drove. If a driver steps into the car for a team mate and nobody edits the plan, the debrief used to paint that stint in the wrong colour and credit the laps to the man who was supposed to drive — because the plan is an intention typed before the race, and it was the only source the dashboard had.",
      "It now checks the plan against what iRacing actually scored. Every driver's completed laps are in the results file, and a swapped stint moves a stint's worth of laps between two of them. When the two cannot be squared, the drivers come from the RESULTS instead, and a banner says which driver the numbers disagreed about and by how many laps.",
      "Every stint's driver can also be set by hand in the stint table. A human who was on the pit wall beats both the plan and the reconstruction, the correction is saved with the plan, and the picker still shows what the automatic answer would have been.",
      "The race logger now follows team driver swaps. It read the line-up once, when it opened the log, so every lap for the rest of the race carried whoever was in the car at the green flag — three drivers over 7,848 laps of a six-hour race, one name. It now re-reads the driver of each car every five seconds and writes a driver_change event when it changes, so who drove which stint becomes a record instead of a reconstruction. Drivers need the new RaceLogger.exe for this.",
      "A log that does name more than one driver for our car is believed over everything except a hand correction — but only when every name in it also appears in the results line-up, because a reconstruction beats a row of blanks.",
    ],
  },
  {
    version: "2.6.0",
    date: "2026-09-06",
    changes: [
      "The race analysis can now take the track temperature out of a lap time. A long race cools — an evening enduro sheds fifteen degrees between the green flag and the finish — and at a tenth of a second per degree that is a second and a half of lap time that has nothing to do with the driver. The average-lap chart has a third setting, “Ø temp-corrected”, that shifts every lap back to one temperature, so the man who drove the hot opening stint can be compared with the man who had the cool night.",
      "It only appears when the plan carries a MEASURED seconds-per-degree figure from its Garage 61 temperature fit. The planner's own 0.1 s/°C fallback is a placeholder, and a corrected lap time built on a placeholder would read as a measurement while being a guess — so without a real fit the setting simply is not offered.",
      "The race logger now writes the track and air temperature every 30 seconds instead of once at the green flag. It always read them — they are on the live monitor — it just never wrote them down, and a single reading at the start can label a race but cannot correct a lap. Drivers need the new RaceLogger.exe for this; until then the correction falls back to the per-stint temperatures typed on the pit wall, which the plan already stores.",
      "A lap that carries no temperature is left OUT of the corrected average rather than corrected by nothing — quietly mixing corrected and uncorrected laps into one figure gives a number that is neither. The chart says how many laps were corrected, how many were left out, and whether the temperatures came from the logger or from the pit wall.",
      "Each lap is corrected on the temperature in the MIDDLE of it, not at the line: a three-minute Le Mans lap starts at a measurably different temperature than it ends at.",
    ],
  },
  {
    version: "2.5.0",
    date: "2026-09-06",
    changes: [
      "Stint planner, race preparation: fields that no longer do anything now disappear instead of sitting there inviting you to tune them. Switch the pit-stop model on and the flat “Pit time loss” and “Refuel time” go away, replaced by a line telling you what a full service actually costs here and where to change it. “Driver swap” stays — the detailed model still uses it. Clear the pit lane loss and both fields come straight back with their values.",
      "Fuel profiles: in “Per driver” mode the two profile editors are folded away behind an “Edit fallback profiles” button. There they are only the fallback for a driver who carries no numbers of his own, and the summary line now says exactly that, with the numbers. The legacy “Profile only” mode still shows them — there they ARE the numbers.",
      "Race analysis: the average lap now leaves out the laps that were never racing laps — the formation lap, the lap with the start on it, the lap into the pits and the lap back out, every lap under a full-course yellow, and the restart lap after one. The chart says how many laps went and why, so nothing disappears quietly.",
      "A local waved yellow is deliberately NOT treated as a caution. iRacing throws one at a single corner for one incident and often never follows it with a green — the Le Mans log has one waved yellow and no green after it, and counting it would have deleted the rest of the race. Only a real full-course caution removes laps.",
      "The stint table's average now runs on the same rule as the driver average. It used to use its own “within 5% of the car's best” heuristic and quietly disagree with the figure printed next to it.",
      "A log uploaded before today keeps its old numbers until you press “Re-analyse log” — the raw file is still archived, and the banner above the dashboard now offers exactly that.",
      "Incidents are shown per stint. Comparing raw totals punished whoever sat in the car longest: four stints and 4x is exactly as clean as two stints and 2x. The bar is now incidents ÷ stints and the label carries both, so the absolute number is still there.",
      "New: a plan can be marked “Official race”. In a league the fastest lap in class is a fair yardstick — everyone runs the same car at a similar level. In an official race the grid is whatever iRating registered, and the class best then measures pedigree rather than performance: a 1500 iR driver is always slower than the fastest man there, however well he drove.",
      "An official plan gets two fields: a fixed reference lap (what a ≈10k iRating driver does here — a yardstick that does not move with the day's entry list, so it stays comparable across races) and a pace curve. The debrief then measures every driver against the lap HIS OWN iRating was worth, interpolated to his exact rating. That rating comes from the uploaded eventresult.json, and it is the one he STARTED the race with, so a good or bad result cannot move his own yardstick after the fact.",
      "The curves live in a shared library under Admin → Pace references — one per car class, track and session type, so one import serves every plan. They come out of iRacing's own Series Insights “Pace Analysis” by hand: that file sits in a private bucket behind a one-hour signed URL, so CLS never fetches it itself. The admin page carries a bookmarklet that copies the curve you are looking at in one click, and docs/pace-reference.md explains the whole route.",
      "Every bar names what it was measured against, and a driver whose rating is not in the results file falls back to the fixed reference and then to the class best — a gap without its yardstick is a number nobody can check.",
    ],
  },
  {
    version: "2.4.0",
    date: "2026-09-06",
    changes: [
      "Neu: Team of the Day. Auf jeder Klassenansicht eines Team-Rennens steht jetzt oben, welches Team an diesem Tag herausgestochen ist — mit einem Satz, der sagt warum, und den Zahlen dahinter. Ein Sieger je Klasse; wo nur ein Auto in einer Klasse steht, gibt es keinen, denn „Bester von einem\" sagt nichts.",
      "Gewertet werden drei Dinge, die ein Team über eine lange Distanz ausmachen: die Aufholjagd in der eigenen Klasse (der Startrang wird innerhalb der Klasse gebildet, ein GT3 wird also nie am LMP2-Feld gemessen), die Fehlerfreiheit gemessen an Incidents pro gefahrener Runde statt absolut, und die Zuverlässigkeit aus zurückgelegter Distanz und Zieleinlauf.",
      "Anders als der Driver of the Day wird nichts gespeichert und nichts hochgeladen: Der Preis wird bei jedem Aufruf aus den Ergebnissen selbst gerechnet. Korrigieren die Sportwarte eine Position, stimmt er sofort mit — er kann dem Ergebnis gar nicht widersprechen.",
    ],
  },
  {
    version: "2.3.1",
    date: "2026-09-05",
    changes: [
      "The standings of a team season now look exactly like its results: one tab per class — LMP2, GT3, Porsche Cup — and nothing else. The Combined, Team and By Car tabs are gone there; they were never filled on a team season anyway, and the three class championships used to be stacked underneath each other on one long page. Every other league keeps its usual tabs.",
      "Switching between List and Race by race stays in the class you were looking at.",
    ],
  },
  {
    version: "2.3.0",
    date: "2026-09-05",
    changes: [
      "Importing the iRacing JSON of a team race now produces team results. Until today the importer only ever wrote the individual drivers, so an IEC round came out as one long list of names instead of the per-class team tables — LMP2, GT3 and Porsche Cup each with their teams. Upload the eventresult file and the round page shows the class tabs straight away; the team championship picks the round up as well.",
      "Every driver who took a stint is recorded on his team's result with his own laps, laps led, best and average lap and incidents — that is what the driver rows under each team are built from.",
      "A team is recognised by its iRacing team id, and on the first import by the season team of the drivers who drove the car. The iRacing id is remembered from then on, so later rounds match without a detour. The class comes from the drivers' registration, because iRacing's class names (“GT3 2025”, “Dallara P217”, “Porsche 992.2”) are not our class codes.",
      "The import page now says how many team results it built, and names any car it could not tie to a team in this season instead of silently leaving it out.",
      "Individual results are still stored for every driver — driver profiles, penalties, incident reports and the FPR calculation keep working. They are simply not shown on a team round any more.",
    ],
  },
  {
    version: "2.2.1",
    date: "2026-08-27",
    changes: [
      "The Team view on a round page no longer invents a team called “Independent”. Drivers who race without a team were bucketed together there and ranked like a real team — in Combined Cup S11 R1 that fake team even led the round with 106 points. A driver without a team is not a team: he scores for nobody and is simply not listed in the Team view any more. The season Team championship was always right; only the round view was wrong.",
      "The same round view also scored the wrong formula. It always took the best 2 drivers and counted the participation bonus, no matter what the season actually uses. It now reads the season's rules — for the Combined Cup that is the best 3 drivers per round on race points only — so the round Team view and the season Team championship finally show the same numbers (Combined Cup S11 R1: CAS Tech Performance grün 114, not 90).",
      "Each driver row in that view now shows the points that really count for his team, and the “Counts” column marks who made the cut. Where the participation bonus does not count for teams it is struck through instead of quietly added.",
      "The admin result-entry page had the same fake “Independent” team group; it is gone. Team-less drivers are entered from the Combined / Pro / Am tabs as usual.",
    ],
  },
  {
    version: "2.2.0",
    date: "2026-08-27",
    changes: [
      "Stint plans are private now. Until today the planner was wide open: anybody, signed in or not, could open /stint-planner, read every team's plan and even type into it during a race. From now on a plan belongs to the driver who created it. It can be opened by him, by every driver in the line-up, by anyone he adds by hand — and by CLS admins. Nobody else, even with the link.",
      "Building a plan stays open to the whole league: every CLS member can create one. It is reading someone else's that is closed.",
      "The overview page now lists your plans — the ones you created, the ones you are driving in and the ones you were added to — instead of everything on the site.",
      "Every driver you put in the line-up gets access automatically, because the driver rows already carry the CLS account (that is how the Discord stint reminders find them). Take a driver out of the line-up and the access goes with him.",
      "For everyone who belongs on the pit wall without driving — Teamchef, Spotter, Renningenieur — there is a new box on the plan page, “Who can open this plan”. The plan's creator picks them from the CLS driver list and they get the same rights as a driver.",
      "Everyone on a plan may edit it, not just its creator. On the boxenmauer it is rarely the person who built the plan who types the live corrections.",
      "Plans from before today have no recorded creator — that was never stored. They stay open to the drivers who are in them (and to admins), which is exactly the team that ran that race.",
      "The share link on its own no longer grants anything, and neither does the plan's edit token. The same rule now also guards the Discord stint DMs, the “post to Discord” button, the Garage 61 pull and every upload, so a plan id picked out of a chat log is no longer a way in.",
    ],
  },
  {
    version: "2.1.1",
    date: "2026-08-23",
    changes: [
      "Manage Team now shows the Teamchef as what he is — the first driver of the team. His name, iRacing ID and e-mail stand in the driver table with a ★, and only his iRating is editable there, so the line-up on Manage Team matches the roster driver for driver. Until now he was a loose “Your current iRating” field above the table, which made a three-driver team look like it had two.",
      "That field also said “Your” to admins and league staff, who were in fact looking at somebody else's iRating. It now carries the driver's name, both in the form and in the iRating warnings.",
    ],
  },
  {
    version: "2.1.0",
    date: "2026-08-23",
    changes: [
      "A season can now be archived. Old seasons pile up on the league page long after anyone still cares about them — GT3 WCT is on its 13th. Tick “Archive this season” on the season's admin page and it drops out of everything that is meant to show what is running now: the home page, the season grid on the league page, rosters, the race calendar and its subscribable feed, the streams page, the reporting page and the overlay's season picker. Its rounds stop posting to Discord, and it takes no new registrations.",
      "Nothing is deleted and the history stays. The Hall of Fame still credits its champion, drivers keep the season on their profile, its teams stay in the teams overview, and its incident reports and steward decisions stay published.",
      "Every link keeps working. Standings, roster and round pages of an archived season still open, so links already posted in Discord or in a YouTube description don't turn into dead ends. An overlay pointed at a fixed season id keeps feeding too.",
      "In the admin area nothing disappears: archived seasons stay in the league's season list, marked with a 📦 Archived badge. Untick the box to bring one straight back.",
    ],
  },
  {
    version: "2.0.3",
    date: "2026-08-23",
    changes: [
      "The per-team driver limit now also holds on Manage Team. A season can cap how many drivers a team may field — IEC Season 4 is set to 3 — and that cap was checked on the registration form and on the admin roster, but not on Manage Team: that form always offered four teammate rows and saved them all, so a team could quietly grow past its limit. Manage Team now offers exactly as many rows as the season allows and refuses a line-up that goes over it.",
      "The limit is spelled out on the form (“This season caps teams at 3 drivers, the Teamchef included”), so it is clear before saving rather than after.",
      "A team that is already over its limit keeps every driver visible — nobody is silently dropped — and is asked to clear a row the next time the line-up is saved.",
      "Registering the same team a second time can no longer push it over the limit either: drivers already on the roster who are not in the form now count towards the cap.",
    ],
  },
  {
    version: "2.0.2",
    date: "2026-08-23",
    changes: [
      "Registration errors are readable again on seasons that use a personal invitation link. Until now every error on such a season threw the driver onto “Registration is link-protected”, because the bounce-back dropped the invitation link's token. The actual reason — a missing iRating, a locked class, a team name already taken — was never shown. The form now comes back with the real message.",
      "A team whose leader no longer has an account is no longer stuck. If the team leader's user record was deleted or merged away, the team belonged to nobody: the leader could not update the line-up (“This team is already registered. Ask the team leader…”) and Manage Team refused everyone, including him. Any driver still on that team's roster can now take it over, and the team gets its leader back the moment he saves.",
    ],
  },
  {
    version: "2.0.1",
    date: "2026-08-20",
    changes: [
      "Filing a report on behalf of the league is now reachable from where stewards actually work. The admin page of a round has a “⚑ Report as league” button next to Race Center and Preview public, and a “⚖️ Reports” link to the season's case queue. Until now the only way in was the public round page, which meant leaving the admin area to find it.",
      "The incident-report queue also has a round picker at the top: pick the round, the report form opens straight away, newest race first.",
    ],
  },
  {
    version: "2.0.0",
    date: "2026-08-20",
    changes: [
      "The league can now open a case itself. Until now only a driver could file an incident report — if the stewards saw something on the replay that nobody protested, there was no way to put it on the record. A steward or admin now files a report on behalf of the league from the round page, with the same form, the same evidence links and the same case file. On the public incident list and for the driver concerned it appears as “League stewards”, not as the person who typed it, and the steward is not tagged as involved.",
      "Stewards can file at any time. The reporting window still governs drivers exactly as before; for stewards the button stays live and simply reads “File as steward”.",
      "New verdict: Disqualifikation (DSQ). The stewarding form now has a list of the round's results with tick boxes — the accused drivers first. Ticking a driver and saving the verdict sets that result to DSQ: his race points and his participation points for that race are gone, and every driver behind him moves up one place, both in the points and in the printed classification. On rounds with two races only the ticked race is forfeited; the other one keeps its points.",
      "It is reversible. Untick the driver and save again, or delete the verdict, and the result goes back to exactly the status it had before — including a disqualification that came from the results import in the first place. The round is re-scored automatically each time; no manual “Recompute scoring” needed.",
      "Round results now close the gap a disqualification leaves. Before, a disqualified P4 stayed in the table as “DSQ” and the man behind him still read “P5” while quietly scoring P4's points. Any table containing a DSQ is now renumbered so the positions and the points tell the same story. Tables without a disqualification are untouched and keep the original iRacing positions.",
    ],
  },
  {
    version: "1.99.0",
    date: "2026-08-19",
    changes: [
      "A driver who has been reported can finally read what they are accused of. Until now the incident list told you a case existed against you, who filed it and what round it was about — and not one word of the actual description. There was no way to answer something you could not read.",
      "“My Reports” now has a second block, “Reports against me”, listing every report in which you are named as the accused, with the text, the lap, the corner and the evidence the reporter attached. The same report also opens straight from the public incident list, but only for the two people it concerns — a “View details” link appears there for the reporter and for the accused, and for nobody else.",
      "It stays private. The public page still shows only the names and, once published, the verdict — never the written accusation. Being named as a witness is not enough to open it; only the accused, the reporter and the stewards can.",
      "Visible as soon as the report is filed, so there is time to look at your own replay while the race is still fresh, rather than finding out when the verdict lands.",
    ],
  },
  {
    version: "1.98.0",
    date: "2026-08-19",
    changes: [
      "The automatic “📋 Incident reports open” post in Discord is switched off — for every league and every series. It has its own tick box now on the admin league page, under the reports channel, and it starts unticked everywhere. Setting a channel is no longer enough on its own to make it post.",
      "Reporting itself is untouched: the protest window still opens on time, drivers still file reports on the round page, stewards work exactly as before. Only the announcement in Discord stops.",
      "While a league is off, its rounds are quietly marked as announced anyway. That matters if you ever tick the box again — it will post for the races that come after, and never for the ones that already went by. Without it, switching back on would empty months of old protest windows into the channel at once.",
      "The “Announce reporting now” button on the season admin page ignores the tick box, so you can still post it by hand for a single round.",
    ],
  },
  {
    version: "1.97.0",
    date: "2026-08-19",
    changes: [
      "The GT3 WCT standings can be taken away as a spreadsheet. A new “⬇ Export standings (.xlsx)” button above the table downloads an Excel workbook that opens straight in Excel, Numbers or Google Sheets — no copying out of the browser, no lost columns.",
      "The sheet holds more than the page shows at once: the summary columns you already know (position, number, driver, team, class, rounds, incidents, iRating, raw, participation, penalties, total) and then one column per round with that round's points, so the whole season sits side by side and can be sorted, filtered or charted however you like. A Dropped column names the rounds the drop-week rule left out, which is why a driver's round columns need not add up to the total.",
      "Pro and Am come along as their own sheets, and a small Info sheet records the league, the season, when the file was made and what the columns mean.",
      "It exports what the public sees: only published rounds are in the file, even when an admin is previewing a round that has not been marked completed yet.",
    ],
  },
  {
    version: "1.96.0",
    date: "2026-08-15",
    changes: [
      "Drivers can now say what they would rather drive, and the automatic line-up listens. Four new columns next to the availability grid: night, rain, the start, and the most stints in a row a driver wants. “Auto-fill drivers” takes all four into account together with the availability hours and an even share of the driving.",
      "Night is real time on your clock, not the sim's time of day — the window is set on the plan (23:00 to 06:00 by default) and needs a Race start to be worked out at all. Stints that begin in that window are marked ☾ in the schedule, so it is obvious who is being asked to drive at four in the morning.",
      "Preferences are wishes, not rules. The fill will break one rather than leave a stint empty — and it says so afterwards: a report under the table lists every driver with their stints, longest run, night and wet stints, and names in amber whatever had to go against their wish. Availability is stronger: a blocked hour is only used when there is genuinely nobody else, and that too is reported by stint number.",
      "They only apply to the automatic fill. A driver you pick by hand and a ± correction during the race are untouched, exactly as before — and picking a seat by hand clears the report rather than letting it describe a plan that has moved on.",
      "Double-stint mode now respects each driver's own limit: someone who put 1 in “Max row” is never paired, and the pairing never turns into three in a row.",
    ],
  },
  {
    version: "1.95.1",
    date: "2026-08-15",
    changes: [
      "The upload inside Pit-stop model feeds the same lap pool — one session export carries both the stops and the green laps, and it always did go into both. It just wasn't visible from there: the switch lived two cards down in Garage 61. It is now repeated under that upload button, with the current pool size next to it, so you can see what a file dropped there will do before you drop it.",
    ],
  },
  {
    version: "1.95.0",
    date: "2026-08-15",
    changes: [
      "Garage 61 imports can now be added up instead of replacing each other. Until now every session export — and every live pull — threw the previous data away, so a second test evening could only overwrite the first. The new tick box “Add to existing data” next to the upload button keeps the laps of every import and recomputes pace, fuel per lap and the temperature curve over all of them.",
      "It is the raw laps that are kept, not the summaries, so the numbers stay exact: the median is a real median over every lap, and the lap-time-vs-track-temperature fit finally gets the spread it needs — two sessions at 25 °C and 35 °C tell the planner what a degree costs, while one session at a single temperature never can.",
      "The pull and the file upload feed the same pool, so an old test session the API window no longer reaches can be topped up from its export.",
      "A “Lap pool” list shows every import with its laps, drivers and dates, and an × to drop one — a wet session or a run on the wrong setup can be removed and everything recomputes from the rest, instead of having to clear the lot and start again. Re-importing the same file is recognised and replaces the earlier copy rather than counting every lap twice. The pool holds up to 2000 laps; beyond that the oldest import is dropped and the message says which.",
      "Off by default, and existing plans are untouched: without the tick box an import behaves exactly as it always did.",
    ],
  },
  {
    version: "1.94.0",
    date: "2026-08-15",
    changes: [
      "Stint planner, on Johann Solowej's list of wishes. Refuelling is now a plain tick box: “Full” is on for every stop, and only when you untick it does the litres field open — pre-filled with what a full tank would have taken, so a splash is a number you edit down instead of one you have to work out. Next to the fuel a stint burns, the schedule now also shows the fuel LEFT in the tank when the stint ends (above the reserve), which is the number the stop has to put back in.",
      "The lap count of a stint can be typed over. After damage, a shortcut or a lap under safety car the car comes in when it comes in, not when the tank says so — type the laps that were actually run and the whole schedule after it moves. The cell turns amber to show the model has been overruled, and red when the laps typed need more fuel than the car has on board.",
      "New switch in the Race box: “Finish on a whole lap (+ 1)”. A timed race never ends mid-lap — it runs to the end of the lap the clock expires on and one more after that. The planner used to cut the last stint at the exact second, which quietly under-planned the fuel for the finish. With the switch on, the final stint is rounded up to whole laps plus one, using the lap time of the stint the flag falls in, and the finish becomes a projection like it already is in a distance race. Where those laps no longer fit in the tank, the plan honestly shows the extra splash it needs.",
      "Existing plans keep the finish they were built with: the switch is on for new plans only, so an archived plan re-opens with exactly the schedule it was signed off with.",
      "Race evaluation: a new “Ø clean” average lap per driver that ignores the lap into the pits and the lap back out. iRacing's own average divides total time by laps, so a stop sits inside it — a driver doing two stints back-to-back carries two stops in their average and reads slower than someone who did one, and a repair stop wrecks the figure completely. The “Average lap — gap to class best” chart now uses the clean figure, with a button to switch back to iRacing's own number.",
    ],
  },
  {
    version: "1.93.1",
    date: "2026-08-13",
    changes: [
      "Stream announcement: the “📺 Stream live” line in the Discord embed could advertise a time that had nothing to do with the stream. When the “Stream goes live at” field was left empty, the embed silently fell back to the “Post at” time — the moment the bot drops the message into the channel, usually a day or two before the race. The PCCD Oran Park embed therefore promised a stream on Tuesday 22:00 while the race was on Thursday 19:00.",
      "There is no fallback any more: no stream time set means the line is left out of the embed altogether. Better one line less than a wrong appointment. The admin page says so on the field and the Status box now shows “(not set — line hidden in the embed)” instead of pretending a fallback value is a real stream time.",
      "“Refresh embed” used to fail with a bare “Could not refresh: edit-failed” that told you nothing. The banner now carries Discord's own answer — for instance “Maximum number of edits to messages older than 1 hour reached (code 30046)”, a rate limit you hit by clicking Refresh a few times in a row, not a broken button. On top of that, a short rate limit is now simply waited out and retried instead of being handed to you as a failure.",
    ],
  },
  {
    version: "1.93.0",
    date: "2026-08-09",
    changes: [
      "Stint planner: the Drivers table now sits below the Garage 61 block and its charts, because that is the order the work happens in — pull the real laps, look at them, then settle the numbers the plan runs on.",
      "Because that puts the table a long way down the page, building the line-up moved to a new “Roster” box at the top, next to the fuel profiles. It lists who is on the plan and takes new drivers; a name shown in amber has no pace or fuel of their own yet. The add-driver field in the table below is gone — the roster is for who drives, the table for what they drive like.",
      "Fixed a trap that could cost a whole race weekend: a driver's Pace and L/lap cell was outlined green as soon as Garage 61 had data for them, even when the cell was still empty and the pulled figure was only sitting in it as a grey placeholder. It looked exactly like a filled-in value, so a plan could quietly run every driver on the Standard profile. Green now means there is a value in the cell; an empty cell with data waiting is outlined amber.",
      "The roster now says so out loud: any driver in the schedule without their own pace or fuel is named above the table, with a one-click “Apply Garage 61” button when the data is already there, and a note to type the numbers when it is not.",
      "“Apply to plan” no longer disappears after a page reload. It used to work only on a pull made in the same session, so a pull saved with the plan could be seen in the charts but never applied again — you had to pull afresh just to undo a ↺ or to re-project the pace after changing the track temperature.",
      "Above the table, a line explaining what nobody could tell from looking: typing in a cell takes effect immediately and needs no “apply” — that button only copies Garage 61's numbers into the table in the first place.",
    ],
  },
  {
    version: "1.92.0",
    date: "2026-08-09",
    changes: [
      "Combined Cup, 11th Season: the participation points (PCP) were configured with the wrong values — 6 points from 45 % race distance, while the new regulation says 5 points from 75 %. Both are corrected. The season had not been scored yet, so no standing changes.",
      "The 75 % is now measured across the whole round instead of per race. The Combined Cup runs two races per round and the regulation asks for “75 % der Gesamt-Rundenzahl in der kombinierten Wertung” — so a driver who runs one race in full and skips the other has covered half the round, not all of it, and no longer collects the participation points. A new option on the scoring system controls this; every other league keeps the previous per-race reading and is unaffected.",
      "The FPR bonus was checked against the same regulation and needed no change: 0–2 incidents = 3 points, 3–5 = 2, 6–7 = 1, equal incident counts get equal points, and both races of a round must reach 90 % distance.",
    ],
  },
  {
    version: "1.91.0",
    date: "2026-08-09",
    changes: [
      "Stint planner: every stint is now calculated from the driver who is actually in the car. Their own average lap time and fuel per lap from the Drivers table decide how long the stint runs and how many laps come out of a tank — not one shared profile for the whole team. Differences between drivers are often worth a lap a stint, and the plan now shows them.",
      "Fuel saving is an effort on top of that, not a second set of lap times: a fuel-save stint adds seconds per lap and takes litres per lap off that driver's own figures. Two new columns in the Drivers table, “FS +s” and “FS −L”, hold each driver's own saving — lifting and coasting is a skill, and one driver's half second buys what another pays nearly two seconds for. Left blank, a driver uses the gap between the Standard and Fuel-saving profiles.",
      "This fixes a quiet hole in the old model: a driver with their own pace and fuel had the profile replaced outright, so the Fuel-saving profile did nothing at all for exactly the drivers the team had the best data on. The plan showed a saving that never happened.",
      "A driver with no figures of their own still falls back to the Standard profile, but the plan says so now: their stints are marked “est” in the schedule and they are named under the Drivers table, so it is obvious which part of a plan is data and which part is an assumption.",
      "Existing plans are untouched. Every plan saved before this update keeps calculating exactly the way it did — an archived plan re-opens with the schedule it was signed off with. A new switch in Fuel profiles, “Where a stint gets its numbers”, moves an old plan over when you want it; new plans start on the new model.",
    ],
  },
  {
    version: "1.90.1",
    date: "2026-08-07",
    changes: [
      "Privacy policy: added Vercel Blob to the list of recipients. Uploaded images — league and team logos, stint-planner screenshots — are stored there and loaded by your browser directly, so it belongs in the list alongside Hetzner, Discord and Resend. Nothing about how the site works changed; the policy was simply incomplete.",
    ],
  },
  {
    version: "1.90.0",
    date: "2026-08-07",
    changes: [
      "Fix: the “incident reports are open” Discord post had never worked — not for one league, not once since it was built. It was the last notification still sent through a Discord webhook URL, and no league ever had that webhook filled in, so every announcement was silently dropped. It now posts through the CLS bot like every other notification.",
      "By default it goes to the league's RSVP channel, so nothing needs configuring. A new “Reports channel ID” field on the league edit page can send it somewhere else; clearing both switches the announcement off.",
      "The 12 rounds whose protest windows opened while this was broken (GT3 WCT 1-7, SFL 1, 2 and 4, PCCD 1 and 2) were marked as already announced, so nobody gets a burst of notices about races from June and July. The next race to finish is the first one that posts.",
    ],
  },
  {
    version: "1.89.0",
    date: "2026-08-07",
    changes: [
      "Race replays now load only when you ask for them. Until now, opening a round page with a linked video immediately loaded the YouTube or Twitch player, which handed your IP address to Google or Amazon before you had decided to watch anything. The player is now behind a placeholder with a play button: nothing leaves the site until you click it. There is also a link to open the replay directly on YouTube or Twitch instead.",
      "The thumbnails on the Race Streams page came from Google's image servers for the same reason, so every visit to that page pinged Google once per card. They are now fetched by our own server and served from this site, so the page looks exactly the same but your browser only ever talks to league.simracing-hub.com.",
      "The privacy policy has been updated to match: section 10 now states that simply opening a page transmits nothing to YouTube or Twitch, and that loading a player is your own choice.",
    ],
  },
  {
    version: "1.88.0",
    date: "2026-08-07",
    changes: [
      "The site now has an Impressum and a privacy policy, both linked from the footer on every page. Until now it had neither, which is a legal requirement in the EU for a site that carries names, results and Discord logins — not just for shops. Both pages are bilingual, German and English.",
      "The Impressum names the operator, a postal address, phone and email, as required by § 5 DDG in Germany and article 6 III LCEN in France, and adds the usual liability, link and copyright notices plus a trademark disclaimer for iRacing and the manufacturer names used in the league titles.",
      "The privacy policy explains, per GDPR articles 13 and 14, what the site actually stores about a driver and why: the Discord sign-in, the driver profile, iRacing customer ID and ratings, results, penalties, RSVP, incident reports, race-logger uploads, and which of those are public and which are only visible to stewards and admins. It also lists the third parties involved (Hetzner, Discord, Resend, iRacing, and the embedded YouTube/Twitch players), the retention rules, and how to request access, correction or deletion.",
      "Footer wording changed from “No tracking” to “No analytics”. There is still no analytics, no advertising and no profiling on this site — but an embedded YouTube or Twitch player on a round page is loaded from Google and Amazon servers and does see your visit, so the old claim was broader than it should have been.",
    ],
  },
  {
    version: "1.87.0",
    date: "2026-08-06",
    changes: [
      "Twitch replays: rounds can now link a Twitch VOD, not just a YouTube video. The SFL Cup is streamed on Twitch, so its races now show a player on the round page and cards on the Race Streams page like every other league. A league gets this by setting its Twitch channel on the league edit page; a cron then finds the broadcast for each completed round automatically.",
      "The Twitch matcher goes by broadcast time, not by title — a Twitch recording starts when the stream goes live, which is within an hour of the race, while the titles can be misleading (the SFL stream titled “Rennen drei” is in fact round 4, because round 3 was postponed). YouTube keeps matching by title, since those VODs are re-uploads posted days later.",
      "Twitch deletes past broadcasts after 7-60 days, so a linked Twitch replay carries a warning that it may already be gone. Ask the streamer to save a race as a Highlight to keep it permanently — the warning disappears once that happens.",
      "Fix: the “YouTube channel” field on the league edit page silently swallowed anything you typed, including a Twitch URL, and then failed forever inside the cron with no error shown anywhere. It now trims a pasted YouTube channel URL down to the handle and refuses anything else with a clear message pointing at the Twitch field.",
    ],
  },
  {
    version: "1.86.1",
    date: "2026-08-02",
    changes: [
      "Fix: in the leagues that apply penalty points straight away — Porsche Community Cup, IEC, NASCAR, SFL Cup, Combined Cup — a steward penalty was deducted from the championship but was nowhere to be seen on the round results page. The round showed the full points, the standings showed fewer, and nothing explained the difference. The penalty now appears in that round's Pen column and in its cell of the race-by-race table, so the round and the championship add up.",
      "GT3 WCT is unchanged: its points go into the penalty pool and only reach the standings when the pool is released at the end of the season, so they are deliberately not shown on the round.",
      "Drop weeks are unaffected: a penalised round is no more likely to be the dropped one than before. The penalty comes off the season total either way, so letting it decide the drop would cost the driver twice.",
    ],
  },
  {
    version: "1.86.0",
    date: "2026-08-02",
    changes: [
      "Reporting has a fourth penalty category. Kategorie 4 is a “Sondermaßnahme”: it deducts no points at all. Instead the steward types the measure as free text — a warning, a talk with race control, whatever the case calls for — and it is published with the decision next to the driver it applies to.",
      "Because it carries no points, a special measure can be issued with any verdict, not only with “points deduction”. It never reaches the championship standings and never enters the penalty pool.",
      "The scoring system page shows Kategorie 4 without a points box, since there is nothing to configure — it is available in every league automatically. Kategorie 0 to 3 keep their per-league point values exactly as before.",
    ],
  },
  {
    version: "1.85.1",
    date: "2026-07-30",
    changes: [
      "The new no-show rule was applied to the rounds of the 13th season that have already been run, not only to the ones still to come — so the penalty pool reads the same way from round 1 as it will for the rest of the season.",
    ],
  },
  {
    version: "1.85.0",
    date: "2026-07-30",
    changes: [
      "GT3 WCT, from the 13th season: a no-show point can be raced off again. Until now a point for “no RSVP and no-show” sat there for the rest of the season — it was the one demerit forgiveness never touched. From this season it behaves like any other pool point: two clean races take one point off, oldest first, whether that point came from an incident or from a missed round. Andreas asked for it, and it is on for the 13th season only — the 12th keeps the old rule.",
      "The other half of that rule: a no-show now interrupts a clean run. Miss a round without an RSVP and the clean-race counter goes back to zero, so the two races that earn the point back are the two after the no-show, not two you had already banked before it.",
      "Whether no-show points can be forgiven is now a per-season switch on the season settings page, so a future season can be set either way without touching the code.",
      "Fix: automatically forgiven points were shown in the penalty pool but were still deducted in full from the championship when the pool was released at the end of the season. Forgiveness now reaches the standings — which is the point of it.",
    ],
  },
  {
    version: "1.84.0",
    date: "2026-07-29",
    changes: [
      "Stint Planner: a “Clear Garage 61 data” button. It removes the stored analysis — the driver table stops showing Garage 61 columns, the provenance line and the measured pit stops go — and puts the temperature and wet coefficients back to their manual values, so you can start again from a clean pull instead of wondering what is still in there from last time.",
      "Stint Planner: clearing takes two clicks, and the pace and fuel the import had written into the driver table are only wiped if you tick the box for it. By then those are the numbers the schedule is built on, so they are not thrown away by accident — and figures you typed yourself are never touched either way.",
    ],
  },
  {
    version: "1.83.0",
    date: "2026-07-29",
    changes: [
      "Stint Planner: the stint schedule now uses the full width of the window instead of the page column. It is a landscape table — that is why it reads well in Johann's spreadsheet and badly here — and on a normal monitor it roughly doubles the room. The stint number and the driver stay pinned to the left while you scroll sideways.",
      "Stint Planner: every driver has a colour, as in his sheet, shown on the driver picker in the schedule and as a dot in the driver table, the per-driver totals and the availability grid. A double stint is the same colour twice and a swap is a change of colour, so the rotation reads without reading names.",
      "Stint Planner: the spotter column is hidden by default behind a “Show spotter” button — it was the widest column carrying the least information.",
      "Stint Planner: plans now print in landscape, so the schedule fits the paper the way the spreadsheet does.",
    ],
  },
  {
    version: "1.82.0",
    date: "2026-07-29",
    changes: [
      "Stint Planner: the stint schedule now also appears in the Pre-Race phase. It is what an event is planned around — who drives when, where the stops fall, how long each stint runs — so having it only in During-Race meant switching phases to answer a planning question. Both phases render the same table from one definition, so they cannot drift apart.",
      "Stint Planner: the Pre-Race copy leaves out the Note column. Notes are written while the race runs; before it, the column is just width. On paper nothing changes — the schedule still prints once, from the During-Race section.",
    ],
  },
  {
    version: "1.81.0",
    date: "2026-07-29",
    changes: [
      "Stint Planner: the schedule shows the lap time each stint was actually computed with. Everything in the row — laps, length, when the stint ends — falls out of that one number, and until now it was the only thing you could not see. A small amber “+x.x” marks how much slower it is than the driver's own pace; hovering spells out where that came from: pace, temperature, wet or half wet, race traffic.",
      "Stint Planner: the spotter column is now initials, not full names. It cost about a fifth of the table width to show something everyone in the team already knows; the full name is still there on hover.",
    ],
  },
  {
    version: "1.80.0",
    date: "2026-07-29",
    changes: [
      "Stint Planner: the pit-stop model card now holds only what a session can actually measure — pit lane loss, refuel rate, tyre-change time and whether the crew works in sequence. The session-export upload, the measured stops and “Use in this plan” sit directly underneath, so it is obvious where those three numbers come from.",
      "Stint Planner: it also says what cannot fill them. A Garage 61 pull gives pace, fuel per lap and temperature; pit constants can only come from a session export, because the API leaves out in- and out-laps and never reports the fuel added — exactly what a stop is measured from.",
      "Stint Planner: “Tyres still raceable at (%)” moved to Event, next to the other figures you decide yourself. Nothing measures it — it is the floor for double-stinting a set, and that is a team call.",
      "Stint Planner: tyre wear (%/lap) moved out of the pit-stop model and down to the driver table, where the per-driver column already lived. It is a property of the driver, not of the pit lane, and sitting among measured values made it look like the import filled it in. The plan-wide default now sits under that table.",
      "Stint Planner: the measuring session to drive is one click away on the pit card, instead of only appearing once a scan had already found something.",
    ],
  },
  {
    version: "1.79.0",
    date: "2026-07-28",
    changes: [
      "Stint Planner: Garage 61 data from short tracks works again. Lap times had to be over a minute to count as a full lap, so anything quicker — Lime Rock, Okayama, most ovals — imported as nothing at all, from the live pull and from an uploaded session export alike. A full lap is now measured against the session's own laps, so it works from a 15-second oval to the Nordschleife.",
      "Stint Planner: that failure used to report itself as “none matched your roster drivers”, which sent you looking at names that were perfectly fine. The two cases are now told apart: if the names really don't match you get the names Garage 61 has, and if the laps simply weren't usable it says so.",
      "Stint Planner: the pit-stop scan no longer counts leaving the garage at the start of a session as a pit stop (it was worth several minutes and skewed the measurement). A failed scan now says why, and both the scan and the empty state spell out the session to drive — including the fuel-only stop, without which a fill and a tyre change cannot be told apart.",
      "Stint Planner: a stop labelled “tyres only” that also splashed some fuel no longer charges that fuel to the tyre-change time.",
    ],
  },
  {
    version: "1.78.0",
    date: "2026-07-28",
    changes: [
      "Stint Planner: pit-stop constants can now be measured instead of typed. Upload a Garage 61 session export in which you drove the pit lane a few times — through without stopping, stopped without service, tyres only, tyres and fuel — and CLS reads the stops out of it: the last sector before the pits plus the first sector after, against a clean-lap reference. That gives the time each stop cost; the export supplies the litres.",
      "Stint Planner: say what happened at each stop (the file records the fuel, never the tyres) and the lane loss, tyre-change time and refuel rate fall out — plus whether the tyre change adds to the fuelling or hides under it. One click puts them in the plan; admins can save them to the pit-reference library for that car and track, so nobody measures the same car twice.",
      "Stint Planner: figures the session cannot support come back empty with the reason (“no tyres-only stop, so the tyre-change time could not be measured”) rather than as a plausible guess.",
      "This is Johann Solowej's measuring method, automated — it reproduces his Spa spreadsheet to a hundredth of a second.",
    ],
  },
  {
    version: "1.77.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: the pit-stop breakdown now reads correctly when tyres run parallel to fuelling. The total was always right, but it listed “23 lane + 65.2 fuel + 20 tyres” for an 88.2 s stop — the tyre change hides under the refuelling, so it now says so instead of showing parts that appear not to add up.",
      "Stint Planner: a Garage 61 pull is now saved with the plan straight away. Until now it only lived in the open page — leave the plan and come back and the tables were showing whatever was applied last time, which is why a 30-day pull seemed to fall back to the full history. The pulled data stays until you pull again.",
      "Stint Planner: the driver table says what it is built on — Garage 61 or a session export, the window used, the date range of the laps, how many older laps were left out and when it was pulled. No more guessing whether a table shows last week or last season.",
      "Stint Planner: “Apply to plan” still does the deliberate part — writing pace and fuel per driver into the figures the schedule runs on. Only that step touches your numbers.",
    ],
  },
  {
    version: "1.76.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: the driver table is now a full performance table. Next to each driver's pace, fuel per lap and tyre wear it shows the range per stint — how many laps that driver gets out of a tank and how long that takes at their own pace — plus the laps and stints they run in the current schedule. Underneath sits the team average, weighted by laps driven, and an even share of the distance, with anyone under 85 % of it flagged.",
      "Stint Planner: the pace in that table is the Garage 61 average projected to the plan's track temperature, and the range includes the race-traffic penalty — so the numbers you look at are the ones the schedule runs on. Per-stint temperatures, ½ wet and full wet are then applied stint by stint on top.",
    ],
  },
  {
    version: "1.75.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: a Garage 61 pull can be limited to recent data — current season (the new default), this + last season, or the last 30/60/90 days. Pace from an older season was set on a different BoP, a different tyre model and often a different track surface, so it quietly biases a plan; now it can be left out.",
      "Stint Planner: the pull tells you what it used — the window, how many older laps were left out, and the date range of the laps it kept. If the laps carry no date, it says so instead of pretending the filter worked.",
    ],
  },
  {
    version: "1.74.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: the track condition per stint is now dry, ½ wet or wet instead of a wet tick-box. A damp or drying track costs its own penalty per lap — by default 45 % of the full-wet figure, or enter your own. The “rain from stint” tool got a ½ wet button, so a drying race can be planned as it really unfolds: wet, then damp, then dry.",
      "Stint Planner: new “Race traffic” penalty in seconds per lap, added to every stint. Practice pace is set alone on an empty track; in the race there is traffic, dirty air and cars to pass, and nobody runs their practice pace for six hours. The fuel-save optimiser uses it too, so its strategies are compared at race pace instead of practice pace.",
      "Plans saved before this keep working: a stint that was ticked wet is now simply “wet”.",
    ],
  },
  {
    version: "1.73.2",
    date: "2026-07-27",
    changes: [
      "Stint Planner: a Garage 61 pull no longer shows a second driver table. It now lists only what “Apply to plan” would change — per driver, the pace and fuel figure the plan holds today crossed out and the new one next to it, with anything you typed yourself marked as kept. Once applied, the list disappears: the driver table is the single place those numbers live.",
      "Stint Planner: the pace in that list is projected to the plan's track temperature, the same way Apply does it, so the number you review is the number that lands in the table (the raw race pace of the laps can differ by several seconds a lap when the temperatures differ).",
    ],
  },
  {
    version: "1.73.1",
    date: "2026-07-27",
    changes: [
      "Stint Planner: a decimal comma is now accepted everywhere. Typing “12,5” instead of “12.5” used to be read as nothing at all, so the field looked filled while the planner saw a zero — the fuel-save optimiser then refused to start with “fill in both fuel profiles first”, and stints, fuel and tyre wear could quietly collapse to zero. Lap times take a comma too (“8:00,5”).",
      "Stint Planner: an empty field now falls back to its default rather than to zero — clearing the driver-swap time no longer removes the 30-second floor.",
    ],
  },
  {
    version: "1.73.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: the driver list is now a data table — laps measured, best lap, average lap and the track temperature those laps were set at, plus the three figures the plan actually runs on: race pace, fuel per lap and tyre wear per lap. Pulling from Garage 61 fills them per driver instead of only setting lap times.",
      "Stint Planner: any of those figures can be overwritten by hand, and the planner then uses your number — a driver who lifts and coasts really does get another lap out of the tank. Values from Garage 61 show green, your own show amber, and the next import refills the green ones while leaving yours untouched (↺ hands a row back to the data).",
      "Stint Planner: tyre wear stays yours to enter — Garage 61 does not measure it. Blank falls back to the plan's default wear.",
    ],
  },
  {
    version: "1.72.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: races no longer have to end on the clock. “Race ends on” switches between Time, Laps and Distance — so “500 laps of Road America” or “1000 km of Spa” can be planned properly. Enter the distance plus the lap length and the planner works out the lap target (rounded up, because the distance has to be covered) and projects the finishing time instead of asking for it.",
      "Stint Planner: in a distance race the last stint is cut by the laps that are left, never mid-lap, and it carries no pit stop. The projected finish, the Clock-in column, the live tracker and the Discord alerts all follow that projection.",
      "Stint Planner: the fuel-save optimiser flips its objective for a distance race — the distance is fixed, so it looks for the quickest way to cover the laps rather than the most laps in a set time, and the table shows race time instead of total laps.",
    ],
  },
  {
    version: "1.71.1",
    date: "2026-07-27",
    changes: [
      "Stint Planner: “Session start” is now called “Race start” — the moment the race really begins — and takes seconds. Next to it sits a “Now” button: press it as the green flag falls and the whole plan snaps to the real clock. If the plan carries a green-flag offset, the button subtracts it, so the flag still lands exactly on the moment you pressed.",
      "Stint Planner: new “Fuel to the grid” field — the litres burned on the lap out to the grid and behind the pace car. That fuel is gone before the flag drops, so it comes off the first stint only, and the first stop puts it back in. On a tight tank it can cost the first stint a lap, which is exactly when you want to know.",
    ],
  },
  {
    version: "1.71.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: pit stops are no longer one flat number. Switch on “Pit-stop model” and every stop is computed from the litres that actually go in, whether tyres are changed and whether the driver changes — so a splash costs what a splash costs instead of being priced like a full service. The lane loss, refuel rate (l/s), tyre time and the 30-second driver-change floor are entered once; the driver change runs in parallel with fuelling, the tyre change on top of it, exactly as in the car.",
      "Stint Planner: per-stint controls for litres and tyre change. A shorter fill shortens the following stint automatically, and the schedule shows what each stop costs, broken down on hover.",
      "Stint Planner: tyres are modelled. Wear in % per lap (per driver where you know it), condition carried across stints when the set stays on, and a warning when a stint would end below the level you consider raceable — that is what makes double-stinting a set a decision instead of a guess.",
      "Stint Planner: fuel consumption can now be set per driver, not just one number for the team. A smoother driver really does get a lap more out of the tank, and the schedule reflects it.",
      "Stint Planner: the fuel-save optimiser prices its own stops with the model, so saving fuel now correctly shortens the stops as well as stretching the stint.",
      "Admin → Pit references: a shared library of measured pit constants per car and track, with the measuring method written down. One click in a plan loads them. Thanks to Johann Solowej, whose test-session method and Spa-24h workbook this is built from.",
    ],
  },
  {
    version: "1.70.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: a plan can be marked as completed once the race is over. “✓ Mark completed” freezes the event, drivers, stints and the live ± corrections, and stops the Discord stint alerts — nobody gets a DM from a plan that ran months ago. The debrief stays open: race result, race log, poster, impressions and the post-race notes can still be added afterwards. Reopen it any time with one click; whoever created the plan (or an admin) may do both.",
      "Stint Planner: the overview is now split into “Active plans” and “Completed”. Completed plans are dimmed, carry the date they were finished, and open straight on the post-race tab.",
    ],
  },
  {
    version: "1.69.0",
    date: "2026-07-27",
    changes: [
      "Race Logger: the race logger from the broadcast overlays is now available on its own — one file, no OBS, no Python. Download it under “Race Logger” in the menu, paste your personal key once, and every race you drive is recorded and sent to CLS by itself. That log is what Driver of the Day and the stint-planner race analysis run on, so nobody has to hunt for log files after the race any more.",
      "Race Logger: only race sessions are recorded (practice and qualifying are ignored), the file always stays on your own PC as well, and the logger's page has a re-send button if an upload fails.",
      "Driver of the Day: the admin panel now lists the logs drivers uploaded themselves for that round and uses the ticked ones directly — picking files by hand still works and is unchanged.",
    ],
  },
  {
    version: "1.68.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: German guide at /stint-planner/anleitung, linked from the overview page as “📖 Anleitung (DE)”. Part one is a two-minute read for drivers (open the link, find your stints, read Clock in, Discord reminder); part two covers the whole tool for whoever builds the plan — event setup, pace and fuel-save, per-stint temperature and the ramp, the ±min column during the race, and the post-race analysis from eventresult.json plus race log. With screenshots and an FAQ.",
    ],
  },
  {
    version: "1.67.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: the driver of the next stint can now get a Discord DM from the league bot before they are due in the car. Switch “🔔 Discord alert” on above the schedule and set the lead time (default 15 minutes). The alert follows the live ± corrections, so it moves with the race instead of with the original plan, and every alert is recorded on the plan — two open pit-wall tabs cannot double-message anyone.",
      "Stint Planner: “Test” next to the alert switch sends the DM for the next upcoming stint straight away — the whole chain, so you find out before the race whether a driver's Discord actually reaches them.",
      "Stint Planner: a driver without a Discord account linked in CLS is named in the planner instead of failing silently. They can link it by signing in to CLS once with Discord.",
    ],
  },
  {
    version: "1.66.0",
    date: "2026-07-27",
    changes: [
      "Stint Planner: new “Poster & impressions” card in After Race. Upload the official finisher certificate or your own result poster, plus up to 20 pictures from the race — livery shots, the start, the moment it went wrong. Thumbnails keep the page short, a click opens the picture full size, and every picture takes an optional caption. Everything is archived with the plan, so the whole team sees it on the share link.",
    ],
  },
  {
    version: "1.65.0",
    date: "2026-07-26",
    changes: [
      "Stint Planner: the temperature ramp now takes three points — start, peak and end, plus the stint the peak falls in (default: the middle stint). The track warms up to the peak and cools off after it, which is what a daytime race actually does. Leave the peak empty and it stays a single straight line from start to end.",
    ],
  },
  {
    version: "1.64.0",
    date: "2026-07-26",
    changes: [
      "Stint Planner: track temperature is now per stint, like the wet flag. Every stint row has a °C field; a stint left blank runs at the plan's Track temp, i.e. exactly the pace you entered. Anything else shifts that stint's lap time by the temperature slope (the Garage 61 fit when there is one, otherwise 1.0 s per 10 °C) — the field turns red when the stint costs time and green when it gains.",
      "Stint Planner: new “🌡 Temp ramp” helper above the schedule — enter the temperature at the start and at the end of the race and every stint is filled with its share of a linear ramp, which you can then correct stint by stint.",
    ],
  },
  {
    version: "1.63.0",
    date: "2026-07-26",
    changes: [
      "Stint Planner: the plan is now split into three tabs — Pre-Race (event setup, pace, drivers, Garage 61, availability), During Race (summary, live tracker, stint schedule, per-driver totals) and After Race (race log, event result). The plan opens on the tab that matches the race clock: before the start Pre-Race, from the green flag During Race, and from 20 minutes after the chequered flag After Race — pick a tab yourself and your choice wins.",
      "Stint Planner: the three note fields now sit in their own section — the pre-race note in Pre-Race, the during-race note in During Race, the post-race note in After Race.",
      "Stint Planner: printing always contains all three sections, whatever is on screen — the pit-wall printout stays complete.",
    ],
  },
  {
    version: "1.62.1",
    date: "2026-07-26",
    changes: [
      "Stint Planner: the empty-drivers hint pointed at a menu that no longer exists.",
    ],
  },
  {
    version: "1.62.0",
    date: "2026-07-26",
    changes: [
      "Stint Planner: adding drivers is now a search field instead of a dropdown with all 315 CLS drivers in it. Type two letters, pick with ↑↓ and Enter — the field keeps focus so a whole line-up goes in without touching the mouse. Accents are ignored, so “Muller” finds “Müller”.",
    ],
  },
  {
    version: "1.61.0",
    date: "2026-07-25",
    changes: [
      "Stint Planner: the race-log dashboard now sits above the event result instead of below it — a 57-entry endurance result made it impossible to find.",
      "Stint Planner: long event results open on your own car class (or the top 10) with a “Show all N entries” link, so the finishing order of a big field no longer buries the rest of the page.",
    ],
  },
  {
    version: "1.60.1",
    date: "2026-07-25",
    changes: [
      "Stint Planner: a race log analysed by an older build has no lap timestamps, so the dashboard silently fell back to the reconstructed driver split even when the stint schedule had drivers assigned. The planner now says so and offers a “Re-analyse log” button that re-reads the file from the archive — no need to find the .jsonl again.",
    ],
  },
  {
    version: "1.60.0",
    date: "2026-07-25",
    changes: [
      "Stint Planner: the race-log dashboard now takes the driver order straight from your own stint schedule. Every real stint from the log is matched to the planned stint it overlaps in time — including the live ± corrections you typed during the race — so the per-driver split is what you planned, not a guess. The fastest-lap reconstruction is only used when no drivers are assigned in the schedule, and the dashboard says which of the two it used.",
    ],
  },
  {
    version: "1.59.0",
    date: "2026-07-25",
    changes: [
      "Stint Planner: team races now show every team driver in the race-log dashboard, not just one. The iRacing race logger records a single driver name per car and never sees the driver swaps, so laps, best lap, average lap and incidents are now taken from the uploaded eventresult.json — iRacing's own per-driver scoring — while the stint split that colours the lap trace is reconstructed from each driver's fastest-lap number and lap count. Everything derived from that reconstruction is marked as such, and the dashboard says so when the reconstruction doesn't add up exactly.",
      "Stint Planner: the event result now also stores our own entry's driver line-up, so the planner knows which car and which drivers are ours. Re-upload the eventresult.json on older plans to enable the per-driver breakdown.",
    ],
  },
  {
    version: "1.58.1",
    date: "2026-07-25",
    changes: [
      "Stint Planner: the lap-trace tooltip no longer covers the chart legend and stays inside the card at both edges.",
    ],
  },
  {
    version: "1.58.0",
    date: "2026-07-25",
    changes: [
      "Stint Planner: the race log is now a team-performance dashboard. It shows only the drivers who sat in your car — laps, best, average, green-lap pace, consistency spread, stints and incidents — as stat cards, a lap-time trace over the whole race (one colour per driver, pit stops marked), and bar charts for pace, consistency, laps and incidents. The fastest lap in your own car class is drawn as a reference line; the rest of the field is no longer listed.",
    ],
  },
  {
    version: "1.57.0",
    date: "2026-07-25",
    changes: [
      "Stint Planner: uploading an eventresult.json no longer fails silently. After a site update, an open planner tab was still talking to the old build — every upload and auto-save died without a word. The planner now checks which version is live, shows a “new version — reload” banner, and reports upload errors instead of swallowing them.",
      "Stint Planner: team events (6h and other endurance races) are listed one row per TEAM with its driver line-up, car class and class position, and your own entry is highlighted — instead of one row per driver stint.",
      "Stint Planner: new “Race log” card — upload the race-logger .jsonl to see the pace each driver actually ran, the real stint lengths and pit-stop times, and how that compares to the plan. One click writes the measured pace and track temperature back into the plan.",
      "iRacing event-result files are now also accepted unwrapped (raw data payload), not only in the { type: \"event_result\", data: … } download format.",
    ],
  },
  {
    version: "1.56.1",
    date: "2026-07-25",
    changes: [
      "Calendar feed (.ics): event durations now cover the whole race evening (practice + qualifying + race) instead of just the race length — GT3 WCT 3h10, PCCD 1h45, SFL Cup 1h45, NASCAR CAS Cup 2h00; other leagues get race length + 45 minutes.",
    ],
  },
  {
    version: "1.56.0",
    date: "2026-07-25",
    changes: [
      "Incident reporting can now be switched off per league: a new “Incident reporting enabled” toggle on the scoring system hides the ⚑ Report incident button and pages everywhere and rejects submissions for that league. Switched off for the NASCAR CAS Cup, which does not use steward reporting.",
    ],
  },
  {
    version: "1.55.1",
    date: "2026-07-24",
    changes: [
      "Calendar feed (.ics) timezone fix: downloaded or subscribed calendar events were showing up 2 hours late (1 hour in winter) in Apple/Google/Outlook calendars. The feed now correctly labels race times as Europe/Berlin local time, so imported events match the times shown on the website — including across summer/winter time changes.",
    ],
  },
  {
    version: "1.55.0",
    date: "2026-07-22",
    changes: [
      "Round schedules now sort by calendar date instead of round number, on both the season page and the admin season overview. Normally these match, so nothing changes — but when a round is postponed to a make-up date (a “Nachholtermin”), it now appears in its real chronological slot at the end of the list instead of stuck in the middle by its round number. Standings, scoring and the R1…Rn round columns are unaffected — they still use round numbers.",
    ],
  },
  {
    version: "1.54.1",
    date: "2026-07-22",
    changes: [
      "Fill-in no-show penalty fix (GT3 WCT): a waiting-list driver who accepts a one-race fill-in offer and then doesn't show up — without declining — now gets the same no-show penalty point as a confirmed grid driver who ghosts a race. Previously the no-show penalty only ever looked at confirmed grid drivers, so an accepted fill-in who no-showed slipped through. Fill-ins who were only offered a slot (never accepted) or who declined the offer are still exempt.",
    ],
  },
  {
    version: "1.54.0",
    date: "2026-07-22",
    changes: [
      "Roster pages now have a “Download JSON” button (next to Download CSV) on both the solo/driver roster and the team roster. It exports the full roster as a structured JSON file including every driver's allocations — car class, Pro/Am and GDC — plus start number, iRacing ID, iRating, team, car and registration status, with a small league/season header. Handy for feeding rosters into overlays, spreadsheets or your own tools.",
    ],
  },
  {
    version: "1.53.0",
    date: "2026-07-22",
    changes: [
      "Round results now offer the raw iRacing results file for download. When you import an eventresult JSON for a round, it's archived and, once the round is published, a small “Source files” box on the public results page lets anyone download the exact eventresult.json — handy for stats tools, re-checks or your own records. Admins also get a download link for the last-imported file on the Import iRacing JSON page. Re-importing replaces the archived file.",
    ],
  },
  {
    version: "1.52.2",
    date: "2026-07-17",
    changes: [
      "Stint Planner fix: the driver-performance dashboard now always shows only the drivers on the plan's roster, even after a page refresh. Previously a plan saved with an older analysis could bring back non-roster drivers on reload until you re-pulled; the dashboard now filters to the roster every time it renders.",
    ],
  },
  {
    version: "1.52.1",
    date: "2026-07-17",
    changes: [
      "Stint Planner fix: ticking a stint Wet now actually lengthens it. Previously the wet penalty only applied if you'd pulled Garage 61 rain data first; without it the penalty defaulted to zero, so wet stints kept their dry length. Wet stints now use the shown wet-penalty default (editable) even with no rain data.",
    ],
  },
  {
    version: "1.52.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: single vs double-stint optimisation. iRacing's driver swap is a mandatory 30s that runs concurrently with fuelling, so a swap only costs time when it's longer than your refuel — which is exactly what decides whether double-stinting is worth it. New Event fields for the driver-swap floor (default 30s) and your refuel time; when a driver stays in for a second stint (a refuel-only stop) the schedule saves max(0, swap − refuel) at that stop. A “Double stints” checkbox fills the drivers in pairs, and a readout compares single vs double — how many stops are refuel-only and the time/laps saved — telling you when double-stinting genuinely helps and when the swap is already hidden under fuelling (so it doesn't).",
    ],
  },
  {
    version: "1.51.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: wet weather is now per-stint instead of a whole-race switch, because rain usually arrives mid-race. Each stint row has a Wet tick box, plus a “Rain from stint N” shortcut that marks that stint and all later ones wet (and an “All dry” reset). Wet stints get the wet penalty (seconds per lap) added, so the schedule re-plans exactly where the rain falls — e.g. dry for three stints then wet drops the total laps and can change the number of stops. The wet penalty is still measured from your Garage 61 rain laps (and editable). Wet stints are tinted blue and print as “WET”.",
    ],
  },
  {
    version: "1.50.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: rain support. Garage 61 records track wetness per lap, so the planner now separates your wet laps from your dry ones — wet laps no longer skew the dry pace and fuel numbers. When you've run in the rain, the performance dashboard shows a Wet weather panel (wet pace and fuel per driver, wetness range, and how much slower wet is than dry), and the Event card gets a Dry/Wet switch: flip to Wet and the whole schedule re-plans at wet pace (fewer laps, fewer stops). The wet penalty is measured from your rain laps when available (e.g. +19 s/lap) and is editable, since real rain varies a lot.",
    ],
  },
  {
    version: "1.49.1",
    date: "2026-07-17",
    changes: [
      "Stint Planner: a Garage 61 pull/import now only includes the drivers on the plan's roster. Pulling a whole Garage 61 team used to bring in everyone who ever ran the track+car; now the laps are scoped to the drivers you've added under Drivers, so the pace/fuel and the performance dashboard show your line-up only. (If the plan has no drivers yet, it still shows everyone.)",
    ],
  },
  {
    version: "1.49.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: each stint row now has a Note field at the end — jot down anything that happened that stint (contact, spin, rain, safety car, pit issue). Notes are saved with the plan, sync live to everyone on the shared link, and print with the schedule, so they double as a running race log for the debrief.",
    ],
  },
  {
    version: "1.48.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: a driver-performance dashboard from your Garage 61 data. After you pull or import laps, a new section shows a per-driver stats table (best, median, gap to fastest, consistency, fuel per lap) plus three charts: a pace-and-consistency box plot (who's quick and who's steady), fuel per lap, and lap time vs track temperature. It's saved with the plan, so teammates and the pit wall see the same picture on the shared link. Consistency is measured on temperature-normalised laps so it isn't inflated by the track warming up.",
    ],
  },
  {
    version: "1.47.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: track temperature now factors into expected lap times. There's a new “Track temp (°C)” field — set your race-day track temperature and the planner adjusts the Standard, Fuel-save and per-driver lap times to it. When you import or pull Garage 61 laps, each lap's track temp is read and, if your laps span a range of temperatures, the planner fits how much lap time changes per degree (measured within each driver, so a fast driver who only ran in the heat can't skew it) and calibrates automatically. If the laps are all at one temperature it falls back to an editable seconds-per-10°C estimate. So laps banked on a cool 20°C test now project sensibly onto a hot 46°C race.",
    ],
  },
  {
    version: "1.46.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: connect your own Garage 61 account to a plan. Each saved plan now has a “Connect my token” option — paste a Garage 61 personal access token, pick which of your teams to pull from, and the “Pull from Garage 61” button fetches that team's laps. So it's no longer limited to the site owner's account: any team can use their own Garage 61 data. Tokens are encrypted at rest and never shown again; only the plan's creator can set or change one, while anyone with the plan link can pull. Plans without a token fall back to the site's shared token if one is configured.",
    ],
  },
  {
    version: "1.45.0",
    date: "2026-07-17",
    changes: [
      "Stint Planner: pull practice laps straight from Garage 61 — no more exporting spreadsheets. The Garage 61 card now has a “Pull from Garage 61” button that fetches your team's laps for the selected Track and Car directly from the Garage 61 API, then fills the Standard fuel profile and each matching driver's race pace and fuel-per-lap exactly like the .xlsx upload (which still works as a fallback). The track and car are matched automatically by their iRacing IDs. Requires the league's Garage 61 API token to be configured.",
    ],
  },
  {
    version: "1.44.1",
    date: "2026-07-15",
    changes: [
      "Drivers can now retire themselves from a season on the My Registrations page — no need to ask an admin. Hit “Retire” on an approved entry and your results and championship points stay exactly as they are (your name shows with a “Retired” badge), your grid seat is freed, and the next driver on the waiting list is promoted. To keep things fair, coming back is admin-controlled: an admin uses the roster “Un-retire” button, so nobody can flip-flop and bump a just-promoted driver off the grid.",
    ],
  },
  {
    version: "1.44.0",
    date: "2026-07-15",
    changes: [
      "Admins can now retire a driver from a season. On the roster page (every league and season), each approved driver has a Retire button — retiring keeps all of that driver's results, so their championship points and finishing position stay exactly as they are, but their name shows struck-through with a “Retired” badge everywhere it appears (standings, rosters, round results) and they no longer count against the grid's driver limit. On a capped season this frees a seat, so the next driver on the waiting list is automatically promoted and notified. Retired drivers also drop out of future RSVP posts, one-race fill-in offers and no-show penalties. It's fully reversible: an Un-retire button brings a driver back into a confirmed seat if the cap allows.",
    ],
  },
  {
    version: "1.43.0",
    date: "2026-07-15",
    changes: [
      "Stream announcement: the “Stream live” time in the Discord embed is now a separate field from the posting time. Previously the embed reused the “Post at” moment as the advertised stream-live time, so scheduling the post for an earlier day made the embed announce the wrong go-live time. The round’s stream page now has a dedicated “Stream goes live at” field (defaults to the race start); leave it blank to fall back to the post time. Edit it and hit “Refresh embed” to correct an already-posted announcement.",
    ],
  },
  {
    version: "1.42.0",
    date: "2026-07-13",
    changes: [
      "Stint Planner fuel-save optimizer now applies its result and reflects the real driver line-up. Clicking Optimize automatically writes the best (max-distance) strategy — target lap time and fuel per lap — into the Standard profile, so the whole stint schedule updates in one click. The optimizer also weights the pace by your real per-driver lap times (by stints driven) instead of the Standard profile alone, so a slower or faster line-up shifts the recommended number of pit stops.",
    ],
  },
  {
    version: "1.41.0",
    date: "2026-07-13",
    changes: [
      "Stint Planner: import real data from Garage 61 session exports (.xlsx) — no API/token needed. Upload one or more session exports and the planner reads each driver's real race pace and fuel-per-lap from the practice laps (isolating clean full green laps by fuel used, so spins/out-laps don't skew it), shows a per-driver preview, and fills the Standard fuel profile plus each matching roster driver's lap time. Files are parsed in your browser — nothing is uploaded.",
    ],
  },
  {
    version: "1.40.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner: admins can now delete a stint plan. A Delete button appears next to each plan in the list for admins only (with a confirm), handy for clearing out test plans.",
    ],
  },
  {
    version: "1.39.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner is now live for the whole team during a race. On a saved plan, edits — like the ± minute stint corrections — save automatically (no Save button needed) and everyone with the link sees the updated schedule and pit countdowns within a few seconds. Anyone with the link can make corrections (last change wins, ideal for one person on the pit wall); a green “Live · auto-saving” badge shows the sync status.",
    ],
  },
  {
    version: "1.38.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner: a fuel-save strategy optimizer. A new “Optimize” button works out, for the fixed race time, which pace/fuel trade-off covers the most distance — because saving fuel can drop a pit stop and hand back its ~time loss. It shows a table per pit-stop count with the fastest target lap time and fuel/lap that still fits (only saving the minimum needed to drop a stop), the laps per stint, and the total laps, and highlights the strategy that goes furthest — telling you whether to push flat-out or lift-and-coast to save a stop.",
    ],
  },
  {
    version: "1.37.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner: driver availability + spotters. A new Availability grid lets you tick, per driver, which race hours they're available (everyone is available by default). Each stint row now also has a Spotter dropdown next to the driver. Both the driver and spotter menus only offer drivers who are available for that stint's hour, and the spotter can never be the stint's own driver.",
    ],
  },
  {
    version: "1.36.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner: a saved plan can be posted to the CAS Discord with one click. The “Post to Discord” button sends a tidy embed — plan title (linking back to the plan), track, car, race length, stint/stop count and the driver line-up with each driver's stint count — to the team channel.",
    ],
  },
  {
    version: "1.35.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner — three additions: (1) a live “now” tracker — when a session start is set, a green banner shows the current stint, the driver, and a live countdown to the next pit, and the current stint row is highlighted; (2) stint length can now be fuel-limited (default), a fixed time, or a fixed number of laps, plus an optional fuel reserve kept in the tank as a safety margin (with a warning if a stint would need more fuel than the tank holds); (3) a Duplicate button on the plan list clones any plan as a starting point for the next event.",
    ],
  },
  {
    version: "1.34.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner: each plan now doubles as a race document. Three comment boxes — Pre-Race, During-Race and Post-Race — are saved with the plan and shown on the shared link. And at the end of the session you can upload the iRacing eventresult.json: it's archived (with a download link) and parsed into a finishing-order table (position, car number, driver, car, laps, incidents) right on the plan.",
    ],
  },
  {
    version: "1.33.1",
    date: "2026-07-10",
    changes: [
      "Stint Planner: the Track and Car menus now list the full synced iRacing catalog (529 tracks, 193 cars) instead of only the tracks/cars CLS had already raced — so Special-Event venues like Road America are selectable even if CAS has never run there.",
    ],
  },
  {
    version: "1.33.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner: you can now pick the Track and Car from CLS (the tracks CLS has raced and the cars it knows), stored on the plan and shown in the plan list. Each stint row also has a live correction field in minutes (± ) — enter how far a stint ran long or short during the race and every following stint's times shift automatically, with a “Projected finish” readout so you can see the drift from the race length. (Pulling driver lap data from Garage 61 for the chosen track+car is planned as a follow-up.)",
    ],
  },
  {
    version: "1.32.0",
    date: "2026-07-10",
    changes: [
      "Stint Planner now has a master page (/stint-planner) listing every saved plan with its race length, driver count and last-updated time, plus a “New plan” button — the planner itself moved to /stint-planner/new. Drivers are now picked from CLS: the driver menu and per-stint dropdowns list everyone with a CLS registration (no more typing names by hand), so stint plans line up with real drivers.",
    ],
  },
  {
    version: "1.31.0",
    date: "2026-07-10",
    changes: [
      "New Endurance Stint Planner (/stint-planner, in the top nav). A standalone tool for iRacing Special Events: enter race length, lap time, fuel per lap, tank size and pit loss, and it works out laps and fuel per stint, the number of stops, and a full stint schedule. Assign a driver to each stint (with an optional per-driver lap time that lengthens a slower driver's stints), see per-driver totals, an optional wall-clock timeline if you set a session start, and an optional fuel-saving profile. Plans can be saved and shared via a link, and printed. Modelled on the community Enduro Manager spreadsheet.",
    ],
  },
  {
    version: "1.30.0",
    date: "2026-07-09",
    changes: [
      "Driver of the Day now works for two-race rounds (SFL, PCCD, Combined Cup): upload both race logs together and the site picks ONE combined Driver of the Day across the two races — positions gained, overtakes, recovery and clean racing are added up over both races. To keep it fair, a driver has to be classified in both races to win it (a DNF or a skipped race is still shown but can't take the award). Single-race rounds (IEC, GT3 WCT, Nascar) are unchanged.",
    ],
  },
  {
    version: "1.29.0",
    date: "2026-07-08",
    changes: [
      "Round results now have a GDC tab. On seasons with the Gentleman Driver Class enabled (e.g. GT3 WCT), the round results view shows a GDC table alongside Quali, Pro, Am and Teams — listing the GDC drivers with their class-relative GDC points for that race. Previously GDC only appeared in the season standings; now each round's GDC classification is visible too, computed the same way as the standings so the numbers match.",
    ],
  },
  {
    version: "1.28.3",
    date: "2026-07-08",
    changes: [
      "Driver of the Day (admin Race Center): the uploaded source files are now downloadable again. Once a round's Driver of the Day is computed, an “Uploaded source files” box shows ⬇ download links for the archived eventresult.json and race-log.jsonl, so you can retrieve them later (e.g. for a race summary) without re-exporting from iRacing.",
    ],
  },
  {
    version: "1.28.2",
    date: "2026-07-06",
    changes: [
      "Round RSVP & Grid pages: the “Fill-in” badge now points at the driver who actually holds the freed seat. When a waiting-list driver declines their fill-in offer, the seat chains down to the next driver — the badge now follows that same chain instead of always marking the first waiting-list drivers by registration date. Previously a driver who had declined could still show as “Fill-in” while the driver who really took the seat showed only “Waiting list”.",
    ],
  },
  {
    version: "1.28.1",
    date: "2026-07-06",
    changes: [
      "Waiting list (GT3 WCT): the “Startberechtigt Round 1” eligibility flag now only applies to Round 1 of the season, as intended. A driver who joins the waiting list after Round 1 has run can now be auto-offered a fill-in spot for any later round (and is subject to the no-show penalty like any other grid driver) even without the flag set. Previously the flag was wrongly required for every round, so later-registering waiting-list drivers were never offered freed slots.",
    ],
  },
  {
    version: "1.28.0",
    date: "2026-07-04",
    changes: [
      "Team logos can now be uploaded directly. When creating or editing a team (admin), you can pick an image file (PNG, JPG, WebP, SVG or GIF, up to 5 MB) instead of having to host it somewhere and paste a URL — it's stored automatically and shown on the Teams page and rosters. Pasting a URL still works, and editing a team offers a “Remove on save” option for the current logo.",
    ],
  },
  {
    version: "1.27.0",
    date: "2026-07-02",
    changes: [
      "Direct admin penalties (issued without an incident report, e.g. for a wrong league livery) are now shown on the public Incidents page as their own card — marked “DIRECT PENALTY” with the note “Direct penalty point without a reported incident — issued by race control”, listing the driver, the points and the public reason. They are included in the league filter and the header penalty-points total.",
    ],
  },
  {
    version: "1.26.0",
    date: "2026-07-02",
    changes: [
      "Admins/stewards can now issue a manual penalty without an incident report (e.g. wrong or missing league livery). New “Manual penalty” section on the admin Penalty Pool page: pick driver, round, points and a public reason. The penalty behaves like any steward penalty — on deferred-pool seasons (GT3 WCT) it goes into the penalty pool, counts for auto-forgiveness and is released at season end; a Delete button allows mistake correction.",
    ],
  },
  {
    version: "1.25.2",
    date: "2026-06-30",
    changes: [
      "Removed the “Current Leader” card from the season header. The season hero now shows Progress and Next Race (plus Class Leaders on team seasons like the IEC); the full standings remain one click away.",
    ],
  },
  {
    version: "1.25.1",
    date: "2026-06-30",
    changes: [
      "Removed the P1/P2/P3 podium frames from the top of the round results page. The Driver of the Day hero remains the only highlight box above the results; the full classification (with the correct points) is unchanged below it.",
    ],
  },
  {
    version: "1.25.0",
    date: "2026-06-29",
    changes: [
      "The public Incidents page is now a proper decisions overview. Each report is shown as a card (newest first) that, once the steward's decision is published, displays the verdict, exactly how many penalty points (or time/grid penalty) each driver received, and the public reason — so you no longer have to open each report (which was sign-in-only) to see the outcome. Added league filter chips and a header summary (reports, decided, total penalty points applied).",
    ],
  },
  {
    version: "1.24.1",
    date: "2026-06-29",
    changes: [
      "CAS GT3 WCT: the per-round Discord RSVP message now includes a “🏁 Grid & Waiting List” link button to that round's public eligibility overview, so drivers can check who's eligible for the same round straight from the RSVP post.",
    ],
  },
  {
    version: "1.24.0",
    date: "2026-06-29",
    changes: [
      "New public “Grid & Waiting List” page for each round (linked from the round page and the season race calendar). It's a read-only overview showing who is eligible to drive the round, who has been filled in from the waiting list, and who has declined — the same eligibility view admins see, now visible to everyone without any way to change RSVPs.",
    ],
  },
  {
    version: "1.23.1",
    date: "2026-06-28",
    changes: [
      "Fix: the “Eligible” column on the admin round RSVP page now reflects waiting-list promotions correctly. It is computed live from the number of confirmed drivers who declined the round — the first N waiting-list drivers (by registration date) show as eligible — instead of depending on whether a fill-in invite had already been sent. This means declines made before the fill-in invites existed are now counted too.",
    ],
  },
  {
    version: "1.23.0",
    date: "2026-06-28",
    changes: [
      "Waiting-list fill-ins are now easier to confirm. When a confirmed driver declines a round, the next driver on the waiting list gets a Discord DM with Accept / Decline buttons — clicking Accept locks in the race (no need to message the admin), and Decline passes the offer straight to the next driver. The offer is now also sent by email, so drivers are reached even if their Discord DMs are closed. League admins are emailed whenever a fill-in is offered and again when a driver accepts, so the iRacing invite can be ready. The admin round RSVP page shows each fill-in driver's accepted/awaiting status.",
      "The admin round RSVP page now has an “Eligible” column in the all-drivers table (shown on seasons with a waiting list). Confirmed grid drivers are always eligible; each time a confirmed driver declines, the next driver on the waiting list becomes eligible for that round and is marked “fill-in” — giving a clear overview of the waiting-list status for the round at a glance.",
    ],
  },
  {
    version: "1.22.0",
    date: "2026-06-28",
    changes: [
      "Steward review: penalty points can now be handed out to several drivers at once. The decision form has a table where each row picks a driver (any participant of the round, including the person who filed the report), a penalty category, and its own public comment — so different drivers can get a different reason for their penalty point. The per-driver reason is shown on the public Steward Decisions page.",
    ],
  },
  {
    version: "1.21.0",
    date: "2026-06-27",
    changes: [
      "Team seasons (IEC): you can now register an additional team as a non-driving Teammanager even if you already drive (and are Teamchef) in another team. On the My Registrations page, each open team season shows a “+ Register another team as Teammanager” button that opens a form pre-set with you as the manager — add the team, its drivers and pick a Teamchef (which can't be you). Your existing driver registration stays untouched.",
    ],
  },
  {
    version: "1.20.12",
    date: "2026-06-25",
    changes: [
      "Round results: when driver FPR (Fair Play Rating) is enabled, the FPR points a driver earns for the round are now included in the Combined view — folded into the Bonus column and the Total — matching the season standings. Previously FPR only showed up in the championship standings, not on the round page.",
    ],
  },
  {
    version: "1.20.11",
    date: "2026-06-25",
    changes: [
      "Disconnects are now scored sensibly on import (all leagues): a driver who loses connection but completed at least the minimum race distance is recorded as DNF (and scores), instead of being disqualified. A disconnect below the minimum distance still counts as DSQ. Previously every disconnect became a DSQ regardless of how much of the race was completed. Re-import a round's JSON to apply it to existing results.",
    ],
  },
  {
    version: "1.20.10",
    date: "2026-06-25",
    changes: [
      "Multi-race rounds (e.g. SFL Cup): the participation/PCP bonus no longer appears in the individual Race 1 and Race 2 result tabs — those now show pure race points. The PCP bonus is still included in the Combined rating, as per the regulation.",
    ],
  },
  {
    version: "1.20.9",
    date: "2026-06-25",
    changes: [
      "The steward incident review page is now fully in German — headings, labels, buttons, helper texts, status badges (Eingereicht / In Prüfung / Entschieden / Abgewiesen) and the danger zone.",
    ],
  },
  {
    version: "1.20.8",
    date: "2026-06-25",
    changes: [
      "Incident stewarding penalty section is now in German (“Beschuldigter Fahrer”, “Strafpunkte”, “Strafgrund”, “Strafempfänger”) and only the Strafpunkte field remains — the Time penalty and Grid positions inputs were removed, since CAS penalises only with penalty points.",
    ],
  },
  {
    version: "1.20.7",
    date: "2026-06-25",
    changes: [
      "Incident stewarding: the penalty category field and its options are now labelled “Kategorie” (e.g. “Kategorie 0 — 0 pts”), and the “Warning” wording was removed from Kategorie 0.",
    ],
  },
  {
    version: "1.20.6",
    date: "2026-06-25",
    changes: [
      "Incident stewarding: the decision field is now labelled “Urteil”, and the only penalty option is “Strafpunkte (Penalty-Points)” alongside “Kein Vergehen (No action)”. The other verdict types (warning, reprimand, time penalty, grid penalty, suspension) were removed from the steward form, since CAS penalises purely with penalty points.",
    ],
  },
  {
    version: "1.20.5",
    date: "2026-06-25",
    changes: [
      "Penalty pool table for no-show-only leagues (e.g. SFL Cup) now shows the green “clean race” ✓ marker for rounds a driver raced, matching the GT3 WCT pool table design.",
    ],
  },
  {
    version: "1.20.4",
    date: "2026-06-25",
    changes: [
      "Penalty pool table: the “DSQ” marker now only shows for a round when the driver was disqualified in every race of that round. A driver who finished at least one race of a multi-race round cleanly is no longer marked DSQ there — they showed up, so the cell is blank.",
    ],
  },
  {
    version: "1.20.3",
    date: "2026-06-25",
    changes: [
      "Fixed the round results page (Combined view and podium) ordering drivers tied on points inconsistently with the season standings. Ties are now broken the same way everywhere: equal points → fewer incidents ranks higher → more race points → more races completed. Previously two drivers on equal points could appear in a different order on the round page than in the standings.",
    ],
  },
  {
    version: "1.20.2",
    date: "2026-06-25",
    changes: [
      "Fixed multi-race rounds (e.g. SFL Cup, 2 sprints per round) wrongly zeroing a driver's whole round when they were disqualified in just one race. A DSQ now forfeits only the race it happened in — points earned in the other race of the same round are kept. Single-race leagues (GT3 WCT, IEC) are unaffected. Re-score affected rounds via the admin “Recompute scoring” button to apply.",
    ],
  },
  {
    version: "1.20.1",
    date: "2026-06-24",
    changes: [
      "On Pro/Am seasons (e.g. GT3 WCT), the driver's Pro or Am tier now shows as a colored badge across the combined standings, the round results / race / qualifying tables, and the season roster. The redundant empty car-class Class column is hidden on these seasons.",
    ],
  },
  {
    version: "1.20.0",
    date: "2026-06-24",
    changes: [
      "Race points are now awarded by classification, not raw finishing position. When a driver is disqualified (or doesn't score — DNS / below the minimum distance), everyone behind them moves up a place and takes the higher points, so there are no gaps in the points (e.g. a disqualified P4 no longer loses the 29 points — the next driver inherits them). This matches how the Pro/Am class points already worked. Applies to all leagues; existing rounds adopt it the next time their results are imported or re-scored.",
    ],
  },
  {
    version: "1.19.3",
    date: "2026-06-24",
    changes: [
      "Fixed standings showing 0 points for every driver early in a season that uses drop-weeks. The “drop worst N rounds” rule was dropping rounds even when fewer than N had been run (e.g. after Round 1 of a season that drops 3), which subtracted everyone back to zero. Drops now only apply once a driver has more results than the counting allotment (best “total − N” rounds).",
    ],
  },
  {
    version: "1.19.2",
    date: "2026-06-24",
    changes: [
      "Removed the redundant per-class “Pro”/“Am” sub-tables that appeared below the Combined standings (often showing “No results yet”). The dedicated Pro and Am tabs already cover this.",
    ],
  },
  {
    version: "1.19.1",
    date: "2026-06-24",
    changes: [
      "Race-by-race standings: the Driver column header (and the Team header on the team view) is now sortable too — click it to sort alphabetically by name.",
    ],
  },
  {
    version: "1.19.0",
    date: "2026-06-24",
    changes: [
      "Race-by-race standings are now interactive: a search box filters by driver name or number, every column (Pos, Total, Inc, iR and each round) is sortable by clicking its header, and the Driver column stays frozen on the left when you scroll right. The same search, sort and frozen-column behaviour applies to the team race-by-race view (IEC, SFL).",
    ],
  },
  {
    version: "1.18.7",
    date: "2026-06-23",
    changes: [
      "Penalty pool: a disqualified race no longer counts as a clean race, so it does not advance auto-forgiveness. It still shows as a white “DSQ” marker in the table.",
    ],
  },
  {
    version: "1.18.6",
    date: "2026-06-23",
    changes: [
      "Penalty pool table now shows two more per-round markers: a red ✕ when a driver declined that round via RSVP, and a white “DSQ” when a driver raced but was disqualified.",
    ],
  },
  {
    version: "1.18.5",
    date: "2026-06-23",
    changes: [
      "Standings now always list drivers who have raced above drivers who haven't raced yet. Registered drivers with no result are pushed to the bottom of the Combined, Pro and Am tables instead of being mixed in among drivers who scored zero or took incidents.",
    ],
  },
  {
    version: "1.18.4",
    date: "2026-06-23",
    changes: [
      "Fixed the Combined tab on the round results page for Pro/Am seasons (GT3 WCT): it now awards points by overall finishing position (P1=35, P2=33, …) across the whole field, instead of showing class-relative points. The Pro and Am tabs still show class-relative points for the championship.",
    ],
  },
  {
    version: "1.18.3",
    date: "2026-06-23",
    changes: [
      "Penalty pool: a driver who started the race now counts as a clean race even if they were disqualified (as long as they took no penalty points). Disqualified drivers get the green check and their two-clean-races forgiveness still progresses. Only drivers who did not start (DNS) or have no result at all are left blank.",
    ],
  },
  {
    version: "1.18.2",
    date: "2026-06-23",
    changes: [
      "Fixed empty Pro and Am tabs on the round results page for Pro/Am seasons (GT3 WCT). The tabs now split drivers by their Pro/Am tier instead of by car class, so they populate correctly. Affects both the public round page and the admin race-center view.",
    ],
  },
  {
    version: "1.18.1",
    date: "2026-06-23",
    changes: [
      "Fixed a results-import bug in the car-enforced leagues (GT3 WCT, IEC) that wrongly disqualified drivers for “driving the wrong car”. The check now compares the actual iRacing car, so a car simply being renamed by iRacing (e.g. “BMW M4 GT3 EVO”, “Mercedes-AMG GT3 2020”) no longer triggers a false disqualification. Re-import the affected round to clear any wrongly applied DSQs.",
    ],
  },
  {
    version: "1.18.0",
    date: "2026-06-23",
    changes: [
      "“Manage team” now opens right on the roster in a pop-up window instead of taking you to a separate page. Admins and team leaders can change a team's drivers, name, class/car, leadership and manager without leaving the roster — close the pop-up and the roster refreshes automatically. Works on the admin and public rosters and on the My Registrations page.",
    ],
  },
  {
    version: "1.17.1",
    date: "2026-06-23",
    changes: [
      "Fixed the no-show penalty so it only applies to confirmed grid drivers. A driver who is still pending approval, on the waiting list, or (in GT3 WCT) not yet cleared to take a slot no longer receives a no-show penalty point — they were never expected to race and often can't even RSVP yet. Only approved, confirmed entrants who go silent and don't show up are affected.",
    ],
  },
  {
    version: "1.17.0",
    date: "2026-06-22",
    changes: [
      "New “Driver of the Day” for each round. After a race, an admin uploads the iRacing result file plus the race log, and the site picks the standout drive of the day — shown as a hero card at the top of the round page. It deliberately isn't just the race winner: it rewards positions gained, overtakes, fighting back from a bad moment, and clean racing, so the driver who carved through the field gets the spotlight. A driver can't win it two rounds in a row in the same season, and on multiclass events there's a winner per car class. It's recognition only — no championship points.",
    ],
  },
  {
    version: "1.16.0",
    date: "2026-06-21",
    changes: [
      "Teams page: much smarter grouping so each org shows as ONE box. It now merges spelling and punctuation variants (e.g. “CAS Tech Performance” and “CAS-Tech Performance”, “Neon Simsports” and the “Simsport” typo, “DanKüchen” and “DAN Küchen”), the different subteam tags (colours, numbers, brackets like “[petrol]”, dinosaur and Greek-letter names), and an org's division/class/sponsor entries (e.g. AUT/GER, GT3/LMP2, “…by Wallmeier Selected”) into the single main team. Non-teams like “Independent” and “Free Agent” are hidden. Teams can now show their logo on the card — starting with Alemannia Aachen, WS Racing eSports, GermanSimRacing and Melanzani Racing — with a clean initials badge as fallback for the rest.",
    ],
  },
  {
    version: "1.15.0",
    date: "2026-06-21",
    changes: [
      "Combined Cup team championship now matches the rulebook: each round it counts a team's best two drivers ranked by their combined (Race 1 + Race 2) result, scored on race points only (penalties included; participation and fair-play bonuses stay driver-only). Previously it scored the best two per individual race.",
    ],
  },
  {
    version: "1.14.0",
    date: "2026-06-21",
    changes: [
      "New “Teams” page in the top menu: every team across all leagues and seasons shown as a grid of boxes — click a box to open a popup with the drivers behind it (with their number, the leagues/seasons they raced under, and a link to each driver's profile). Subteams are grouped under their main team, so “CAS Tech Performance Green/Blue” or “Alemannia Aachen White/Black” show as a single team. There's a search box to filter by name.",
    ],
  },
  {
    version: "1.13.0",
    date: "2026-06-20",
    changes: [
      "Combined Cup standings now have a dedicated tab for each car (BMW M2, Ray F1600, SpecRacer Ford) alongside the Combined and Team tabs, so you can see the championship for one car at a glance. Every race counts in the per-car standings — the combined drop-week doesn't apply there. The Combined tab now shows just the overall table (the per-car breakdown that used to repeat below it has moved into its own tabs). Participation points now count only toward the Combined standing — the per-car and team championships are scored on race points only.",
    ],
  },
  {
    version: "1.12.0",
    date: "2026-06-20",
    changes: [
      "New “Streams” page in the top menu: every race-stream replay across all leagues in one place, newest first, with thumbnails and a direct link to each YouTube video. Filter by league with the chips at the top.",
    ],
  },
  {
    version: "1.11.3",
    date: "2026-06-20",
    changes: [
      "Race stream matching now looks back across the whole current season by default (previously only ~45 days), so all of a season's rounds get their YouTube stream linked automatically — not just the most recent few.",
    ],
  },
  {
    version: "1.11.2",
    date: "2026-06-20",
    changes: [
      "Race stream matching now scans the whole YouTube channel (not just the ~100 newest videos), so earlier rounds of past seasons are found too, and it understands the “5. Lauf” title spelling in addition to “Lauf 5”.",
    ],
  },
  {
    version: "1.11.1",
    date: "2026-06-20",
    changes: [
      "Race stream matching now works for how CAS-SIM TV actually publishes: it matches the YouTube video by its title (round number — including the German “Lauf N” — plus the track) instead of expecting the upload time to line up with the race start. Stream recordings uploaded a day or two after the race are now found correctly.",
    ],
  },
  {
    version: "1.11.0",
    date: "2026-06-20",
    changes: [
      "Race stream videos: completed rounds can now show the YouTube stream replay embedded right on the round page. Set a league's YouTube channel (@handle or ID) on the league edit page and a background task automatically finds and links each round's stream VOD. Admins can also trigger a match on demand or paste a link by hand from the round page.",
    ],
  },
  {
    version: "1.10.2",
    date: "2026-06-19",
    changes: [
      "Waiting list is now strictly by registration date: the earliest drivers up to the cap always get the grid and later sign-ups go to the waiting list, no matter what order the admin approves them in. Previously, approving a later registration before an earlier one could give the later driver a grid seat. Drivers promoted off the waiting list when a seat frees are notified by Discord DM as before.",
    ],
  },
  {
    version: "1.10.1",
    date: "2026-06-19",
    changes: [
      "Infrastructure: CLS now runs on a self-hosted Hetzner server (managed with Coolify), moved off Vercel and Neon. Same site and features — just a new, fully self-hosted home.",
    ],
  },
  {
    version: "1.10.0",
    date: "2026-06-19",
    changes: [
      "GT3 WCT: new “Eligible R1” (Startberechtigt Round 1) toggle on the admin roster. Brand-new drivers who haven't been classified Pro/Am yet start as not-eligible; the admin decides who may race. When a confirmed driver declines a round, the automatic waiting-list fill-in offer is now only sent to drivers marked eligible. All previously registered GT3 WCT drivers were set to eligible.",
    ],
  },
  {
    version: "1.9.6",
    date: "2026-06-17",
    changes: [
      "Discord community stats: the members table is now sortable — click any column header to sort by member, CLS driver, join date, messages, chat/league activity or status — and each column has its own filter box.",
    ],
  },
  {
    version: "1.9.5",
    date: "2026-06-17",
    changes: [
      "Discord race events: the league logo is now centered with padding on a properly proportioned banner, so it no longer appears oversized/zoomed in the event cover.",
    ],
  },
  {
    version: "1.9.4",
    date: "2026-06-17",
    changes: [
      "Fixed the start time shown on Discord race events. Race times are now interpreted as German time (Europe/Berlin), so an event scheduled for 19:00 shows 19:00 in Germany — and the correct local time for anyone in another timezone — instead of being shifted by the UTC offset.",
    ],
  },
  {
    version: "1.9.3",
    date: "2026-06-17",
    changes: [
      "Fixed Discord race events failing to create — they are now correctly created as external (location-based) events, so the automatic reminder works as intended.",
    ],
  },
  {
    version: "1.9.2",
    date: "2026-06-17",
    changes: [
      "Discord race events: the logo cover image is now best-effort — if Discord rejects it (e.g. an unsupported logo format), the event is still created without the image instead of failing. The admin “Create Discord event” button now also shows the exact Discord error when something goes wrong.",
    ],
  },
  {
    version: "1.9.1",
    date: "2026-06-17",
    changes: [
      "Registration notification emails now include the driver's Discord ID (when known), making it easier to link a new or updated registration to the right Discord member. Shows “— (not linked)” if the driver hasn't connected Discord yet.",
    ],
  },
  {
    version: "1.9.0",
    date: "2026-06-17",
    changes: [
      "Discord race-event reminders: CLS now creates a Discord scheduled event for each upcoming race automatically, so members get Discord's built-in pop-up reminder about 15 minutes before the race starts. Events appear in the server's Events tab with the league logo as the cover image; the start time, 2-hour default duration and round-page link are filled in from the schedule.",
      "Admins also get a “📅 Discord event” button on each round page to create or refresh that round's event on demand (handy after a reschedule).",
    ],
  },
  {
    version: "1.8.0",
    date: "2026-06-17",
    changes: [
      "GT3 WCT penalty points: reverted to the original pool system for every season. Incident penalty points now collect in the penalty pool all season long and are only deducted from the championship at the end of the season, when an admin releases the pool — they no longer come off in the round they were given. Auto-forgiveness for clean races works as before, and the Release buttons are back on the penalty-pool pages.",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-06-17",
    changes: [
      "Team-event season pages (IEC) now show a team-grouped roster: each team is the heading row with its drivers listed underneath, instead of one flat driver list. The team leader is marked with a ★.",
      "That roster is now sortable and filterable — click a column header to sort (the Team column reorders whole teams; Driver, Class, Car, iRacing ID and iRating sort drivers within each team), and each column has a filter box.",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-06-16",
    changes: [
      "Wrong-car disqualification for IEC and GT3 WCT: when results are imported from the iRacing JSON, CLS now compares the car each driver actually raced against the car they registered. If they differ, the result is automatically disqualified (DSQ) and points for that round are forfeited.",
      "The import summary lists every auto-DQ'd driver with the car they drove vs. the car they registered, so you can spot mistakes at a glance. If a car change was approved, just edit the result and clear the DSQ status.",
      "For these two leagues the importer no longer overwrites a driver's registered car with whatever they drove — the registration stays the source of truth. Other leagues are unaffected.",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-06-15",
    changes: [
      "The IEC team roster (admin and public) is now sortable and filterable, like the solo roster. Click a column header to sort: the Team and Registered columns reorder whole teams, while Driver, Class, Car, iRacing ID and iRating sort the drivers within each team. Each column also has a filter box. Teams stay grouped — the team name and controls always sit at the top of each block, however you sort.",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-06-15",
    changes: [
      "Race results now publish only when a round is marked Completed. After a race, admins import the results and can preview the results table and the updated standings exactly as the public will see them — but the public round page shows a \"results are being reviewed\" note and the championship standings stay unchanged until the round is set to Completed.",
      "Admin preview: signed-in admins/stewards see the pending round's results and a standings preview (with an orange \"Preview — admin only\" banner). A new \"👁 Preview public\" button on the admin round page opens the public view. The season schedule shows \"Pending\" instead of a results link until a round is completed.",
      "One-click publishing: the admin round page now has a green \"✓ Publish results\" button (and an \"Unpublish\" button to revert) so you no longer need to open the Edit round form to make results live. Publishing runs the full pipeline — penalty-pool recompute, no-show penalties and the Discord results post.",
    ],
  },
  {
    version: "1.3.2",
    date: "2026-06-15",
    changes: [
      "Added a \"Manage team →\" button to each team on the admin roster (team seasons), matching the public roster.",
    ],
  },
  {
    version: "1.3.1",
    date: "2026-06-15",
    changes: [
      "Withdrawn drivers now disappear from their team on the admin roster and the printable roster, matching the public roster — a driver withdrawn from a team is no longer listed under it.",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-06-14",
    changes: [
      "Waiting list for capped seasons: once a season reaches its driver limit (set via \"Max drivers\" on the season — 50 for the new GT3 WCT season), further approved registrations join a waiting list, ordered by registration date.",
      "Automatic one-race fill-ins: when a confirmed driver declines a race, the driver at the top of the waiting list is automatically offered that round and notified by Discord DM. If that driver also declines, the offer passes down to the next driver on the list; if the original driver un-declines, the offer is withdrawn.",
      "Permanent withdrawals promote the next driver on the waiting list into a confirmed seat (with a Discord DM).",
      "Admins can see and manage the waiting list on the roster page (positions, registration dates, promote/demote) and see each round's fill-ins on the RSVP page. The public roster shows the waiting list with positions and registration dates.",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-06-12",
    changes: [
      "Leagues can now be archived: hidden from the home page, league list and rosters while all data is kept. The TSS GT4 league is archived (paused indefinitely).",
    ],
  },
  {
    version: "1.1.1",
    date: "2026-06-12",
    changes: [
      "Start numbers are now fixed after registration — drivers can still edit car and notes, but start number changes go through an admin.",
    ],
  },
  {
    version: "1.1.0",
    date: "2026-06-12",
    changes: [
      "Drivers can now edit their own registration (car, start number, notes) until their first race result of the season is uploaded — the admin approval is kept. Team changes still go through an admin.",
      "Edit links added on My Registrations and the season page (\"Edit registration →\").",
      "New contact form (/contact): report bugs, change requests and ideas about the website directly to the developer — via the footer button or the floating button at the bottom right of every page.",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-06-12",
    changes: [
      "Baseline release. CLS — CAS League Scoring: six championships, registrations with admin approval, results import, standings, incident reporting & steward decisions, penalty pool with auto-forgiveness (GT3 WCT), Discord RSVP & notifications, team management (IEC), public overlay API.",
    ],
  },
];

export const CURRENT_VERSION = CHANGELOG[0].version;
