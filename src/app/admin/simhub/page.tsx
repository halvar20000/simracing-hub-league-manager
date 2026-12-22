import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth-helpers";
import { formatDateTime } from "@/lib/date";
import {
  listSimhubUsers,
  listStoredRaces,
  loadStoredRace,
  type StoredPitStop,
} from "@/lib/simhub-records";

export const metadata: Metadata = { title: "SimHub plugin" };
export const dynamic = "force-dynamic";

const CORNERS = [
  ["lf", "LF"],
  ["rf", "RF"],
  ["lr", "LR"],
  ["rr", "RR"],
] as const;

function ago(iso: string, nowMs: number): string {
  const min = Math.round((nowMs - Date.parse(iso)) / 60000);
  if (min < 15) return "online";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

function avg(v: number[] | null | undefined): string {
  if (!v || !v.length) return "–";
  return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(0);
}

function fmtTime(s: number | null): string {
  if (s == null) return "–";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function verdict(s: StoredPitStop): string {
  const n = s.tiresChanged.length;
  if (n === 4) return s.leftOnFresh ? "4 new" : "4 changed (used)";
  if (n > 0) return `${n} changed: ${s.tiresChanged.map((c) => c.toUpperCase()).join(" ")}`;
  const anyKnown = Object.values(s.tires).some((t) => t && t.changed !== null);
  return anyKnown ? "no tire change" : "?";
}

export default async function AdminSimhubPage({
  searchParams,
}: {
  searchParams: Promise<{ sub?: string }>;
}) {
  await requireAdmin();
  const { sub } = await searchParams;
  const nowMs = Date.now();
  const [users, races] = await Promise.all([listSimhubUsers(), listStoredRaces(50)]);
  const race = sub && /^\d{1,12}$/.test(sub) ? await loadStoredRace(Number(sub)) : null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">SimHub plugin</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Drivers who connected the CAS SimHub plugin to CLS, and the pit stops
          with tire readings sent live by the plugin or the Race Logger.
          Recorded since v2.90.0 (22.12.2026): a driver who connected before
          shows up here the next time his SimHub runs (no &quot;connected&quot; date).
          Public JSON for summaries: <code>/api/overlay/pit-stops</code>.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Connected drivers ({users.length})</h2>
        {users.length === 0 ? (
          <p className="text-sm text-zinc-500">Nobody yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-zinc-400">
                <tr>
                  <th className="py-1 pr-4">Driver</th>
                  <th className="py-1 pr-4">iRacing ID</th>
                  <th className="py-1 pr-4">Connected</th>
                  <th className="py-1 pr-4">Last seen</th>
                  <th className="py-1 pr-4">Plugin</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.userId} className="border-t border-zinc-800">
                    <td className="py-1 pr-4">{u.name}</td>
                    <td className="py-1 pr-4 tabular-nums">{u.iracingMemberId ?? "–"}</td>
                    <td className="py-1 pr-4">{u.pairedAt ? formatDateTime(u.pairedAt) : "–"}</td>
                    <td className="py-1 pr-4" title={formatDateTime(u.lastSeen)}>
                      {ago(u.lastSeen, nowMs)}
                    </td>
                    <td className="py-1 pr-4">{u.version ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Races with tire data</h2>
        {races.length === 0 ? (
          <p className="text-sm text-zinc-500">No pit stop stored yet.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {races.map((r) => (
              <li key={r.subsessionId}>
                <Link
                  href={`/admin/simhub?sub=${r.subsessionId}`}
                  className={`underline hover:text-zinc-200 ${String(r.subsessionId) === sub ? "font-bold" : ""}`}
                >
                  {formatDateTime(r.firstAt)} · {r.track ?? "?"}
                </Link>{" "}
                <span className="text-zinc-400">
                  {r.sessions.join(", ")} · {r.stops} stops · {r.drivers} drivers · subsession {r.subsessionId}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sub && !race && <p className="text-sm text-zinc-500">No stops stored for subsession {sub}.</p>}
      {race && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">
            {race.track ?? "?"} · subsession {race.subsessionId}
          </h2>
          <p className="text-xs text-zinc-400">
            Tread in % (mean of inner / middle / outer): came off → went on.{" "}
            <a href={`/api/overlay/pit-stops?subsession=${race.subsessionId}`} className="underline">
              JSON
            </a>
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-zinc-400">
                <tr>
                  <th className="py-1 pr-3">Session</th>
                  <th className="py-1 pr-3">#</th>
                  <th className="py-1 pr-3">Driver</th>
                  <th className="py-1 pr-3">Lap</th>
                  <th className="py-1 pr-3">Time</th>
                  <th className="py-1 pr-3">Stop</th>
                  <th className="py-1 pr-3">Tires</th>
                  {CORNERS.map(([, l]) => (
                    <th key={l} className="py-1 pr-3">{l}</th>
                  ))}
                  <th className="py-1 pr-3">Fuel</th>
                  <th className="py-1 pr-3">From</th>
                </tr>
              </thead>
              <tbody>
                {race.stops.map((s, i) => (
                  <tr key={i} className="border-t border-zinc-800">
                    <td className="py-1 pr-3">{s.sessionName ?? "–"}</td>
                    <td className="py-1 pr-3">{s.carNumber}</td>
                    <td className="py-1 pr-3">{s.driver}</td>
                    <td className="py-1 pr-3 tabular-nums">{s.entryLap ?? "–"}</td>
                    <td className="py-1 pr-3 tabular-nums">{fmtTime(s.tSession)}</td>
                    <td className="py-1 pr-3 tabular-nums">{s.duration != null ? `${s.duration.toFixed(1)} s` : "–"}</td>
                    <td className="py-1 pr-3">{verdict(s)}</td>
                    {CORNERS.map(([c]) => {
                      const t = s.tires[c];
                      return (
                        <td key={c} className="py-1 pr-3 tabular-nums">
                          {t ? `${avg(t.wearIn)} → ${avg(t.wearOut)}` : "–"}
                        </td>
                      );
                    })}
                    <td className="py-1 pr-3 tabular-nums">{s.fuelL != null ? `${s.fuelL.toFixed(1)} l` : "–"}</td>
                    <td className="py-1 pr-3 text-zinc-400">{s.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
