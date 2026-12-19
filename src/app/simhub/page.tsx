import Link from "next/link";
import { SIMHUB_PLUGIN_SOURCE_URL, SIMHUB_PLUGIN_ZIP_URL } from "@/lib/simhub-plugin";
import { pageMetadata } from "@/lib/og";

export const metadata = pageMetadata({
  title: "SimHub Plugin",
  description:
    "The CAS Community SimHub plugin: Race Control messages of the CAS stewards on your dash, overlay or in VR, the car ahead and behind with PRO / AM, incidents to the next penalty.",
  url: "/simhub",
});

const box = "space-y-3 rounded border border-zinc-800 bg-zinc-900 p-4";

export default function SimHubPluginPage() {
  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">CAS SimHub Plugin</h1>
        <p className="mt-2 text-sm text-zinc-400">
          A free plugin for <strong className="text-zinc-200">SimHub</strong> that brings
          Race Control into your car. When the CAS stewards send a message with iCASControl,
          it appears on your dash, as an overlay on your screen or in VR — messages to
          everyone, <strong className="text-zinc-200">private messages to you</strong>,
          penalties and full course yellows. No login, nothing to configure.
        </p>
      </div>

      <section className={box}>
        <h2 className="text-lg font-semibold">What you see</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
          <li>Race Control messages — to all drivers, and the ones only for you (blue flag, &quot;PRO car behind you&quot;, your penalty …).</li>
          <li>The car ahead and behind you on track: name, number, gap, a faster class, a car lapping you — and in GT3 WCT its <span className="font-semibold text-red-400">PRO</span> / <span className="font-semibold text-green-400">AM</span> class.</li>
          <li>Your incidents and how many are left until the next penalty.</li>
          <li>Your flags: black, meatball, blue, full course yellow, one to green, white, checkered.</li>
        </ul>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold">1. Download</h2>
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
            Source code
          </a>
        </div>
        <p className="text-[11px] text-zinc-500">
          Plugin + two dashboards + installer. Open source, from the public CAS overlays
          repository.
        </p>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold">2. Install</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-300">
          <li>Close SimHub completely (also from the system tray next to the clock).</li>
          <li>Unzip the download and double-click <code className="text-zinc-200">Install CAS Plugin.bat</code>. Accept the admin prompt — the plugin goes into the SimHub program folder.</li>
          <li>Start SimHub. When it asks whether to enable the plugin <strong className="text-zinc-200">CAS Community</strong>, click Yes. Make sure <strong className="text-zinc-200">iRacing</strong> is selected as the game at the top of SimHub — otherwise the overlay says &quot;no iRacing data&quot;.</li>
          <li>
            In <strong className="text-zinc-200">Dash Studio</strong> pick one of the two dashboards:
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li><strong className="text-zinc-200">CAS Race Control</strong> — transparent overlay over iRacing (also for VR with SimHub&apos;s VR overlays or a tool like OpenKneeboard).</li>
              <li><strong className="text-zinc-200">CAS Race Control Screen</strong> — for a second screen, tablet or dash display, with the last five messages.</li>
            </ul>
          </li>
        </ol>
        <p className="text-[11px] text-zinc-500">
          In SimHub&apos;s left menu the page <em>CAS Community</em> shows whether Race Control is
          connected, the last messages and the settings (how long a message stays, your
          league&apos;s incident limit). Already using the old &quot;SimHub Pro Dash&quot;? The
          installer replaces it — your own dashboards need the new property names
          <code className="text-zinc-300"> CASPlugin.CAS.*</code>.
        </p>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold">3. Optional: share your pit stop data</h2>
        <p className="text-sm text-zinc-300">
          iRacing shows your tire wear only to you. Connected to CLS, the plugin sends it after
          each pit stop (tread left, fresh or used set, fuel) — the stream can then show your
          stop. In SimHub: <em>CAS Community</em> &rarr; <strong className="text-zinc-200">Connect to CLS</strong>,
          confirm the code in your browser. Once, nothing to copy. It only sends for your own
          iRacing account.
        </p>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold">Good to know</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
          <li>Messages come in hosted league races where the stewards have switched on <em>DRIVER DASH</em> in iCASControl.</li>
          <li>Private messages find you by your car number and iRacing ID — nobody else sees them on their dash.</li>
          <li>Race Control messages are kept for six hours only, then they are gone.</li>
          <li>Stewards: the token for iCASControl is on the <Link href="/race-logger" className="text-orange-400 hover:text-orange-300">Race Logger</Link> page (admin or steward account).</li>
        </ul>
      </section>

      <p className="text-sm text-zinc-500">
        Problems or ideas? <Link href="/contact" className="text-orange-400 hover:text-orange-300">Get in touch</Link>.
      </p>
    </div>
  );
}
