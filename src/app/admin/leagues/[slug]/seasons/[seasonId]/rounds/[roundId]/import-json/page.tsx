import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { importIracingJson, importFromRaceLogs } from "@/lib/actions/iracing-json-import";
import { loadRaceLogImport } from "@/lib/race-log-import";
import { SubmitWithSpinner } from "@/components/SubmitWithSpinner";

interface Props {
  params: Promise<{ slug: string; seasonId: string; roundId: string }>;
  searchParams: Promise<{
    error?: string;
    imported?: string;
    races?: string;
    unmatchedCount?: string;
    unmatched?: string;
    dqCount?: string;
    dq?: string;
    teams?: string;
    noTeam?: string;
    fromlog?: string;
    source?: string;
  }>;
}

export default async function ImportIracingJsonPage({
  params,
  searchParams,
}: Props) {
  await requireAdmin();
  const { slug, seasonId, roundId } = await params;
  const sp = await searchParams;

  const round = await prisma.round.findUnique({
    where: { id: roundId },
    include: { season: { include: { league: true } } },
  });
  if (!round || round.season.league.slug !== slug) notFound();

  const action = importIracingJson.bind(null, slug, seasonId, roundId);
  const logAction = importFromRaceLogs.bind(null, slug, seasonId, roundId);
  const logCount = await prisma.raceLogUpload.count({ where: { roundId } });
  // the preview downloads every log of the round - only when asked for
  const prep = sp.fromlog && logCount > 0 ? await loadRaceLogImport(roundId, seasonId) : null;
  const fmtLap = (ms: number | null) =>
    ms === null ? "–" : `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(3).padStart(6, "0")}`;

  // Parse summary
  const imported = sp.imported ? parseInt(sp.imported, 10) : null;
  const races = sp.races ? parseInt(sp.races, 10) : null;
  const unmatchedCount = sp.unmatchedCount ? parseInt(sp.unmatchedCount, 10) : 0;
  const unmatchedList = sp.unmatched
    ? sp.unmatched.split("|").map((s) => {
        const [custId, ...nameParts] = s.split(":");
        return { custId, name: nameParts.join(":") };
      })
    : [];
  const teams = sp.teams ? parseInt(sp.teams, 10) : 0;
  const noTeamList = sp.noTeam ? sp.noTeam.split("|") : [];
  const dqCount = sp.dqCount ? parseInt(sp.dqCount, 10) : 0;
  const dqList = sp.dq
    ? sp.dq.split("|").map((s) => {
        const [name, drove, registered] = s.split("~");
        return { name, drove, registered };
      })
    : [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link
          href={`/admin/leagues/${slug}/seasons/${seasonId}/rounds/${roundId}`}
          className="text-sm text-zinc-400 hover:text-zinc-200"
        >
          ← Round {round.roundNumber} — {round.name}
        </Link>
        <h1 className="mt-2 text-2xl font-bold">Import iRacing JSON</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Upload the <code className="text-zinc-300">eventresult-*.json</code> file
          downloaded from the iRacing subsession page. Existing race results
          for this round will be <strong>replaced</strong>.
        </p>
      </div>

      {sp.error && (
        <div className="rounded border border-red-800 bg-red-950 p-3 text-sm text-red-200">
          {sp.error}
        </div>
      )}

      {imported != null && (
        <div className="space-y-3">
          <div className="rounded border border-emerald-800 bg-emerald-950 p-3 text-sm text-emerald-200">
            {sp.source === "racelog" && <>From the race logs: </>}
            Imported <strong>{imported}</strong> result row
            {imported === 1 ? "" : "s"} across <strong>{races}</strong> race
            session{races === 1 ? "" : "s"}.
            {teams > 0 && (
              <>
                {" "}
                Built <strong>{teams}</strong> team result
                {teams === 1 ? "" : "s"} — the round page shows the per-class
                team tables.
              </>
            )}
          </div>
          {noTeamList.length > 0 && (
            <div className="rounded border border-amber-800 bg-amber-950/40 p-3 text-sm text-amber-200">
              <p className="font-medium">
                {noTeamList.length} team entr
                {noTeamList.length === 1 ? "y" : "ies"} could not be matched to a
                team in this season and {noTeamList.length === 1 ? "was" : "were"}{" "}
                skipped:
              </p>
              <ul className="mt-2 list-disc pl-5 text-xs">
                {noTeamList.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-amber-300/80">
                A car is matched by its iRacing team name, then by its iRacing
                team id, then by the team most of its crew is registered with.
              </p>
            </div>
          )}
          {unmatchedCount > 0 && (
            <div className="rounded border border-amber-800 bg-amber-950/40 p-3 text-sm text-amber-200">
              <p className="font-medium">
                {unmatchedCount} driver{unmatchedCount === 1 ? "" : "s"} from the JSON
                {unmatchedCount === 1 ? " was" : " were"} not in the season roster
                and {unmatchedCount === 1 ? "was" : "were"} skipped:
              </p>
              <ul className="mt-2 list-disc pl-5 text-xs">
                {unmatchedList.map((u) => (
                  <li key={u.custId}>
                    <span className="font-mono text-amber-300">#{u.custId}</span>{" "}
                    {u.name}
                  </li>
                ))}
                {unmatchedCount > unmatchedList.length && (
                  <li className="text-amber-300/70">
                    …and {unmatchedCount - unmatchedList.length} more
                  </li>
                )}
              </ul>
              <p className="mt-2 text-xs text-amber-200/80">
                Add these drivers to the roster (with their iRacing customer ID),
                then re-import the JSON to capture their results.
              </p>
            </div>
          )}
          {dqCount > 0 && (
            <div className="rounded border border-red-800 bg-red-950/50 p-3 text-sm text-red-200">
              <p className="font-medium">
                {dqCount} {teams > 0 ? "car" : "driver"}
                {dqCount === 1 ? " was" : "s were"} disqualified (DSQ) for
                racing a car other than the one{" "}
                {teams > 0 ? "the team" : "they"} registered:
              </p>
              <ul className="mt-2 space-y-1 text-xs">
                {dqList.map((d, i) => (
                  <li key={i}>
                    <span className="font-medium text-red-100">{d.name}</span> —
                    drove <span className="text-red-300">{d.drove}</span>,
                    registered{" "}
                    <span className="text-red-300">{d.registered}</span>
                  </li>
                ))}
                {dqCount > dqList.length && (
                  <li className="text-red-300/70">
                    …and {dqCount - dqList.length} more
                  </li>
                )}
              </ul>
              <p className="mt-2 text-xs text-red-200/80">
                {teams > 0
                  ? "In team events only the team's car counts — drivers may race for any team. "
                  : ""}
                Their points are forfeited for this round. If a car change was
                approved, edit the result and clear the DSQ status.
              </p>
            </div>
          )}
        </div>
      )}

      {round.resultJsonBlobUrl && (
        <div className="rounded border border-zinc-800 bg-zinc-900/40 p-3 text-xs">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Last imported file
          </div>
          <a
            href={round.resultJsonBlobUrl}
            target="_blank"
            rel="noopener noreferrer"
            download="eventresult.json"
            className="text-orange-300 underline hover:text-orange-200"
          >
            ⬇ eventresult.json
          </a>
          <p className="mt-1 text-[10px] text-zinc-600">
            The archived JSON from the most recent import — also offered on the
            public results page once the round is published.
          </p>
        </div>
      )}

      <section className="space-y-3 rounded border border-sky-900 bg-sky-950/20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Aus Race-Log übernehmen</h2>
            <p className="text-sm text-zinc-400">
              Build the result from the Race Logger logs uploaded to this round
              ({logCount} log{logCount === 1 ? "" : "s"}) instead of the
              eventresult JSON. Solo races only — team events need the JSON.
            </p>
          </div>
          {logCount > 0 && !prep && (
            <Link
              href={`?fromlog=1`}
              className="rounded border border-sky-700 px-3 py-1.5 text-sm text-sky-200 hover:bg-sky-900/40"
            >
              Preview from logs
            </Link>
          )}
        </div>
        {logCount === 0 && (
          <p className="text-sm text-zinc-500">
            No logs attached yet — drivers&apos; Race Loggers upload them; assign them on the
            Race Center page.
          </p>
        )}
        {prep && (
          <div className="space-y-3">
            {prep.blocking && (
              <div className="rounded border border-red-800 bg-red-950 p-3 text-sm text-red-200">
                {prep.blocking}
              </div>
            )}
            {prep.warnings.length > 0 && (
              <ul className="list-disc space-y-1 rounded border border-amber-800 bg-amber-950/40 p-3 pl-7 text-sm text-amber-200">
                {prep.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
            {prep.races.map((r) => (
              <div key={r.label} className="rounded border border-zinc-800">
                <div className="flex flex-wrap justify-between gap-2 border-b border-zinc-800 px-3 py-2 text-sm">
                  <span className="font-medium">{r.label}</span>
                  <span className="text-zinc-500">
                    {r.log.official ? "official" : "NOT official"} · {r.fileName} ({r.uploader})
                    {r.candidates > 1 ? ` · best of ${r.candidates} logs` : ""}
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead className="text-zinc-500">
                    <tr>
                      <th className="px-2 py-1 text-left">Pos</th>
                      <th className="px-2 py-1 text-left">#</th>
                      <th className="px-2 py-1 text-left">Driver (log → CLS)</th>
                      <th className="px-2 py-1 text-right">Grid</th>
                      <th className="px-2 py-1 text-right">Laps</th>
                      <th className="px-2 py-1 text-right">Best</th>
                      <th className="px-2 py-1 text-right">Inc</th>
                      <th className="px-2 py-1 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.rows.map(({ d, cls, how }) => (
                      <tr key={d.carIdx} className={cls ? "" : "bg-red-950/40"}>
                        <td className="px-2 py-0.5">{d.position}</td>
                        <td className="px-2 py-0.5">{d.carNumber ?? ""}</td>
                        <td className="px-2 py-0.5">
                          {d.name}
                          {cls === null ? (
                            <span className="text-red-300"> — not matched (left out)</span>
                          ) : cls !== d.name || how !== "id" ? (
                            <span className="text-zinc-500"> → {cls} ({how})</span>
                          ) : null}
                        </td>
                        <td className="px-2 py-0.5 text-right">{d.gridPos ?? "–"}</td>
                        <td className="px-2 py-0.5 text-right">{d.lapsComplete}</td>
                        <td className="px-2 py-0.5 text-right">{fmtLap(d.bestLapMs)}</td>
                        <td className="px-2 py-0.5 text-right">{d.incidents}</td>
                        <td className="px-2 py-0.5">{d.reasonOut}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
            {prep.qualify && (
              <p className="text-xs text-zinc-500">
                Qualifying: {prep.qualify.fileName} ({prep.qualify.drivers} drivers)
              </p>
            )}
            {!prep.blocking && (
              <form action={logAction} className="flex items-center justify-end gap-3">
                {prep.unmatched > 0 && (
                  <span className="text-sm text-red-300">
                    {prep.unmatched} driver{prep.unmatched === 1 ? "" : "s"} not matched
                  </span>
                )}
                <SubmitWithSpinner
                  label="Import from logs & replace"
                  pendingLabel="Importing…"
                  className="rounded bg-sky-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
                />
              </form>
            )}
            <p className="text-xs text-zinc-500">
              Not in a log: iRating after the race (the one going in is saved), laps led,
              country. The eventresult JSON can still be imported later and replaces this.
            </p>
          </div>
        )}
      </section>

      <form
        action={action}
        encType="multipart/form-data"
        className="space-y-4 rounded border border-zinc-800 bg-zinc-900/40 p-5"
      >
        <label className="block">
          <span className="mb-2 block text-sm text-zinc-300">
            iRacing event JSON file
          </span>
          <input
            type="file"
            name="jsonFile"
            accept="application/json,.json"
            required
            className="block w-full cursor-pointer rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 file:mr-3 file:rounded file:border-0 file:bg-orange-500 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-zinc-950 hover:file:bg-orange-400"
          />
        </label>

        <details className="text-xs text-zinc-500">
          <summary className="cursor-pointer hover:text-zinc-300">
            How does this work?
          </summary>
          <p className="mt-2">
            The parser reads <code>data.session_results</code> from the iRacing
            JSON. Sessions with <code>simsession_type=6</code> become race
            results (HEAT 1 → race 1, FEATURE → race 2). The session with{" "}
            <code>simsession_type=4</code> becomes the qualifying time. Drivers
            are matched against your roster via{" "}
            <code>User.iracingMemberId</code>. Times are converted from iRacing
            10000ths-of-a-second to milliseconds. After import, scoring is
            recomputed and standings are revalidated.
          </p>
        </details>

        <div className="flex justify-end">
          <SubmitWithSpinner
            label="Import & replace"
            pendingLabel="Importing JSON…"
            className="rounded bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-orange-400"
          />
        </div>
      </form>
    </div>
  );
}
