import Link from "next/link";
import type { ReactNode } from "react";
import { SIMHUB_PLUGIN_SOURCE_URL, SIMHUB_PLUGIN_ZIP_URL } from "@/lib/simhub-plugin";
import { pageMetadata } from "@/lib/og";
import { getCrLang } from "@/lib/i18n/cas-rating-lang";
import type { CrLang } from "@/lib/i18n/cas-rating";
import CrLangSwitch from "@/components/CrLangSwitch";

export const metadata = pageMetadata({
  title: "SimHub Plugin",
  description:
    "The CAS Community SimHub plugin: Race Control messages of the CAS stewards on your dash, overlay or in VR, the car ahead and behind with PRO / AM, your open penalty, championship and CAS Rating if the race ended now.",
  url: "/simhub",
});

const box = "space-y-3 rounded border border-zinc-800 bg-zinc-900 p-4";
const B = ({ children }: { children: ReactNode }) => <strong className="text-zinc-200">{children}</strong>;
const C = ({ children }: { children: ReactNode }) => <code className="text-zinc-200">{children}</code>;
const PRO = <span className="font-semibold text-red-400">PRO</span>;
const AM = <span className="font-semibold text-green-400">AM</span>;
const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="text-orange-400 hover:text-orange-300">{children}</Link>
);

type Dict = {
  intro: ReactNode;
  seeTitle: string;
  see: ReactNode[];
  dlTitle: string;
  source: string;
  dlNote: string;
  instTitle: string;
  inst: ReactNode[];
  instNote: ReactNode;
  conTitle: string;
  conIntro: ReactNode;
  conSteps: ReactNode[];
  conAlt: string;
  conNote: ReactNode;
  knowTitle: string;
  know: ReactNode[];
  contact: ReactNode;
};

const T: Record<CrLang, Dict> = {
  de: {
    intro: (
      <>
        Ein kostenloses Plugin für <B>SimHub</B>, das Race Control ins Auto bringt. Schicken die
        CAS-Stewards mit iCASControl eine Nachricht, erscheint sie auf deinem Dash, als Overlay
        auf dem Bildschirm oder in VR: Nachrichten an alle, <B>private Nachrichten an dich</B>,
        Strafen und Full Course Yellows.
      </>
    ),
    seeTitle: "Was du siehst",
    see: [
      <>Race-Control-Nachrichten: an alle Fahrer und die nur für dich (Blue Flag, &quot;PRO car behind you&quot;, deine Strafe …).</>,
      <>Deine offene Strafe (Drive Through, Stop &amp; Go, Zeitstrafe) als Kasten, bis du sie abgesessen hast.</>,
      <>Das Auto vor und hinter dir: Name, Nummer, Abstand, schnellere Klasse, ein Auto, das dich überrundet, und in GT3 WCT seine {PRO} / {AM}-Klasse.</>,
      <>Deine Incidents und wie viele bis zur nächsten Strafe fehlen.</>,
      <>Meisterschaft &bdquo;wenn das Rennen jetzt endet&ldquo; und dein CAS Rating mit Prognose (mit CLS verbunden).</>,
      <>Deine Flaggen: Schwarz, Meatball, Blau, Full Course Yellow, One to Green, Weiß, Zielflagge.</>,
    ],
    dlTitle: "1. Herunterladen",
    source: "Quellcode",
    dlNote: "Plugin + drei Dashboards + Installer. Open Source, aus dem öffentlichen CAS-Overlays-Repository.",
    instTitle: "2. Installieren",
    inst: [
      <>SimHub ganz schließen (auch unten rechts im Infobereich neben der Uhr).</>,
      <>Den Download entpacken und <C>Install CAS Plugin.bat</C> doppelklicken. Die Admin-Abfrage bestätigen – das Plugin kommt in den SimHub-Programmordner.</>,
      <>SimHub starten. Fragt SimHub, ob das Plugin <B>CAS Community</B> aktiviert werden soll: Ja. Oben in SimHub muss <B>iRacing</B> als Spiel gewählt sein – sonst zeigt das Overlay &quot;no iRacing data&quot;.</>,
      <>
        In <B>Dash Studio</B> eines der Dashboards wählen:
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li><B>CAS Race Control</B> – halbtransparentes Overlay über iRacing (auch für VR mit SimHubs VR-Overlays oder einem Tool wie OpenKneeboard). Damit es mit SimHub von selbst startet: unter Dash Studio → Overlays ein Overlay-Layout mit &quot;Auto start&quot; anlegen.</li>
          <li><B>CAS Race Control Screen</B> – für einen zweiten Bildschirm, ein Tablet oder Dash-Display, mit den letzten Nachrichten.</li>
          <li><B>CAS Pedal Arrow</B> – ein Pfeil als Overlay: grün = Gas, weiß = kein Gas, rot = bremsen, je kräftiger die Farbe, desto mehr. Zuerst nach der Streckenkarte, danach nach deiner schnellsten sauberen Runde. Mit vollem Tank oder bei stärkerem Regen früher bremsen, als er anzeigt.</li>
          <li><B>CAS Start Zones</B> – Overlay für die Einführungsrunde von Ligarennen mit einer Fahrzeugklasse: in welcher Startzone du bist, in wie vielen Metern die nächste beginnt, was dort gilt und ob dein Platz und dein Tempo passen.</li>
          <li><B>Renningenieur</B> – kein Dashboard: Auf der Plugin-Seite einschalten, dann gibt dir eine Stimme vor den Kurven, in denen du am meisten Zeit verlierst, einen Tipp („Hier 10 Meter später bremsen“) und sagt direkt danach, ob es besser war. Verglichen wird mit deiner Bestzeit. Der Tipp steht auch als Text am Pedal-Pfeil. Im Rennen bleibt er still, außer du schaltest es ein.</li>
        </ul>
      </>,
    ],
    instNote: (
      <>
        Im linken SimHub-Menü zeigt die Seite <em>CAS Community</em>, ob Race Control verbunden ist,
        die letzten Nachrichten und die Einstellungen (wie lange eine Nachricht stehen bleibt,
        das Incident-Limit deiner Liga). Update: einfach die neue ZIP genauso installieren.
      </>
    ),
    conTitle: "3. Mit CLS verbinden (empfohlen)",
    conIntro: (
      <>
        Einmal verbinden – nichts abtippen, kein Token kopieren. Danach zeigt das Plugin dein{" "}
        <B>CAS Rating</B> (und was es wäre, wenn das Rennen jetzt endet), und es kann nach jedem
        Boxenstopp deinen Reifenverschleiß für den Stream senden.
      </>
    ),
    conSteps: [
      <>In SimHub links <em>CAS Community</em> öffnen, unten bei <em>CLS connection</em> auf <B>Connect to CLS</B> klicken. SimHub zeigt einen Code (z.&nbsp;B. ABCD-EFGH) und öffnet den Browser.</>,
      <>Im Browser bei <A href="/">league.simracing-hub.com</A> angemeldet sein (Discord-Login). Prüfen, dass es derselbe Code ist, und <B>Yes, connect</B> klicken. In deinem CLS-Profil muss deine iRacing-ID stehen.</>,
      <>Fertig: SimHub zeigt &quot;Connected&quot; und dein CAS Rating. Die Verbindung bleibt gespeichert, auch nach Updates.</>,
    ],
    conAlt: "So verbindest du das SimHub-Plugin mit CLS: Connect to CLS, Code im Browser bestätigen, verbunden",
    conNote: (
      <>
        Bild nachgezeichnet, Beispielname. Gesendet wird nur für deine eigene iRacing-ID. Steht dort
        später &quot;connection no longer valid&quot;: einfach noch einmal auf Connect klicken.
      </>
    ),
    knowTitle: "Gut zu wissen",
    know: [
      <>Mit CLS verbunden wird deine schnellste saubere Runde pro Strecke und Auto (trocken und nass getrennt) für den Pedal-Pfeil in deinem Konto gespeichert, mit Setup-Name, Sprit und Temperatur. Du findest sie unter <A href="/simhub/laps">Meine Runden</A>. Fährst du für CAS-Tech Performance oder CAS-Tech Endurance, sehen deine Teamkollegen sie auch, außer du schaltest das dort ab. Das Speichern lässt sich auf der Plugin-Seite abschalten.</>,
      <>Nachrichten kommen in gehosteten Ligarennen, wenn die Stewards in iCASControl <em>DRIVER DASH</em> eingeschaltet haben.</>,
      <>Private Nachrichten finden dich über deine Startnummer und iRacing-ID – niemand sonst sieht sie auf seinem Dash.</>,
      <>Race-Control-Nachrichten werden nur sechs Stunden aufbewahrt, dann sind sie weg.</>,
      <>Stewards: der Token für iCASControl steht auf der <A href="/race-logger">Race Logger</A>-Seite (Admin- oder Steward-Konto).</>,
    ],
    contact: <>Probleme oder Ideen? <A href="/contact">Schreib uns</A>.</>,
  },
  en: {
    intro: (
      <>
        A free plugin for <B>SimHub</B> that brings Race Control into your car. When the CAS
        stewards send a message with iCASControl, it appears on your dash, as an overlay on your
        screen or in VR — messages to everyone, <B>private messages to you</B>, penalties and
        full course yellows.
      </>
    ),
    seeTitle: "What you see",
    see: [
      <>Race Control messages — to all drivers, and the ones only for you (blue flag, &quot;PRO car behind you&quot;, your penalty …).</>,
      <>Your open penalty (drive through, stop &amp; go, time penalty) as a box until you have served it.</>,
      <>The car ahead and behind you: name, number, gap, a faster class, a car lapping you — and in GT3 WCT its {PRO} / {AM} class.</>,
      <>Your incidents and how many are left until the next penalty.</>,
      <>Championship &quot;if the race ended now&quot; and your CAS Rating with its estimate (connected to CLS).</>,
      <>Your flags: black, meatball, blue, full course yellow, one to green, white, checkered.</>,
    ],
    dlTitle: "1. Download",
    source: "Source code",
    dlNote: "Plugin + three dashboards + installer. Open source, from the public CAS overlays repository.",
    instTitle: "2. Install",
    inst: [
      <>Close SimHub completely (also from the system tray next to the clock).</>,
      <>Unzip the download and double-click <C>Install CAS Plugin.bat</C>. Accept the admin prompt — the plugin goes into the SimHub program folder.</>,
      <>Start SimHub. When it asks whether to enable the plugin <B>CAS Community</B>, click Yes. Make sure <B>iRacing</B> is selected as the game at the top of SimHub — otherwise the overlay says &quot;no iRacing data&quot;.</>,
      <>
        In <B>Dash Studio</B> pick one of the dashboards:
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li><B>CAS Race Control</B> — semi-transparent overlay over iRacing (also for VR with SimHub&apos;s VR overlays or a tool like OpenKneeboard). To start it with SimHub: Dash Studio → Overlays, create an overlay layout with &quot;Auto start&quot;.</li>
          <li><B>CAS Race Control Screen</B> — for a second screen, tablet or dash display, with the last messages.</li>
          <li><B>CAS Pedal Arrow</B> — one arrow as an overlay: green = throttle, white = no throttle, red = brake, the stronger the colour the more. First from the track map, then from your own fastest clean lap. With a full tank or in heavier rain, brake earlier than it shows.</li>
          <li><B>CAS Start Zones</B> — overlay for the formation lap of league races with one car class: which start zone you are in, how many metres to the next one, its rules, and whether your place and speed are right.</li>
          <li><B>Race engineer</B> — not a dashboard: switch it on on the plugin page and a voice gives you a tip before the corners where you lose most time (“Here brake 10 metres later”) and tells you right after them whether it was better. It compares with your best lap. The tip is also shown at the pedal arrow. In races it stays silent unless you switch it on.</li>
        </ul>
      </>,
    ],
    instNote: (
      <>
        In SimHub&apos;s left menu the page <em>CAS Community</em> shows whether Race Control is
        connected, the last messages and the settings (how long a message stays, your
        league&apos;s incident limit). To update, install the new zip the same way.
      </>
    ),
    conTitle: "3. Connect to CLS (recommended)",
    conIntro: (
      <>
        Connect once — nothing to type, no token to copy. Then the plugin shows your{" "}
        <B>CAS Rating</B> (and what it would be if the race ended now), and it can send your tire
        wear after each pit stop for the stream.
      </>
    ),
    conSteps: [
      <>In SimHub open <em>CAS Community</em> on the left; under <em>CLS connection</em> click <B>Connect to CLS</B>. SimHub shows a code (e.g. ABCD-EFGH) and opens your browser.</>,
      <>Be signed in at <A href="/">league.simracing-hub.com</A> (Discord login). Check it is the same code and click <B>Yes, connect</B>. Your CLS profile needs your iRacing ID.</>,
      <>Done: SimHub shows &quot;Connected&quot; and your CAS Rating. The connection stays saved, also across updates.</>,
    ],
    conAlt: "How to connect the SimHub plugin to CLS: Connect to CLS, confirm the code in the browser, connected",
    conNote: (
      <>
        Drawn picture, example name. It only sends for your own iRacing ID. If it later says
        &quot;connection no longer valid&quot;, just click Connect again.
      </>
    ),
    knowTitle: "Good to know",
    know: [
      <>Connected to CLS, your fastest clean lap per track and car (dry and wet separately) is kept in your account for the pedal arrow, with setup name, fuel and temperature. You find it under <A href="/simhub/laps">My laps</A>. If you drive for CAS-Tech Performance or CAS-Tech Endurance, your team mates see it too, unless you switch that off there. Storing can be switched off on the plugin page.</>,
      <>Messages come in hosted league races where the stewards have switched on <em>DRIVER DASH</em> in iCASControl.</>,
      <>Private messages find you by your car number and iRacing ID — nobody else sees them on their dash.</>,
      <>Race Control messages are kept for six hours only, then they are gone.</>,
      <>Stewards: the token for iCASControl is on the <A href="/race-logger">Race Logger</A> page (admin or steward account).</>,
    ],
    contact: <>Problems or ideas? <A href="/contact">Get in touch</A>.</>,
  },
};

export default async function SimHubPluginPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  const { lang: langParam } = await searchParams;
  const { lang } = await getCrLang(langParam);
  const t = T[lang];
  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">CAS SimHub Plugin</h1>
          <CrLangSwitch lang={lang} />
        </div>
        <p className="mt-2 text-sm text-zinc-400">{t.intro}</p>
      </div>

      <section className={box}>
        <h2 className="text-lg font-semibold">{t.seeTitle}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
          {t.see.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold">{t.dlTitle}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={SIMHUB_PLUGIN_ZIP_URL}
            className="rounded bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-orange-400"
          >
            ⬇ CAS-SimHub-Plugin.zip
          </a>
          <a
            href={SIMHUB_PLUGIN_SOURCE_URL}
            className="rounded border border-zinc-700 px-4 py-2 text-sm hover:bg-zinc-800"
          >
            {t.source}
          </a>
        </div>
        <p className="text-[11px] text-zinc-500">{t.dlNote}</p>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold">{t.instTitle}</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-300">
          {t.inst.map((x, i) => <li key={i}>{x}</li>)}
        </ol>
        <p className="text-[11px] text-zinc-500">{t.instNote}</p>
      </section>

      <section className={box} id="connect">
        <h2 className="text-lg font-semibold">{t.conTitle}</h2>
        <p className="text-sm text-zinc-300">{t.conIntro}</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-300">
          {t.conSteps.map((x, i) => <li key={i}>{x}</li>)}
        </ol>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/docs/simhub-connect-cls.webp"
          alt={t.conAlt}
          width={1400}
          height={408}
          className="w-full rounded border border-zinc-800"
        />
        <p className="text-[11px] text-zinc-500">{t.conNote}</p>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold">{t.knowTitle}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
          {t.know.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      </section>

      <p className="text-sm text-zinc-500">{t.contact}</p>
    </div>
  );
}
