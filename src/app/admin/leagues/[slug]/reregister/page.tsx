import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { SubmitWithSpinner } from "@/components/SubmitWithSpinner";
import { buildReregPlans, loadReregConfig, SOURCE_SEASONS } from "@/lib/reregister-dm";
import { saveReregConfigAction, sendReregTestAction } from "@/lib/actions/reregister-dm";

export const dynamic = "force-dynamic";

const fmt = (d: Date | null) =>
  d
    ? d.toLocaleString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Berlin",
      })
    : "—";

// Round.startsAt is a naive wall-clock stored as UTC — show it back unchanged.
const fmtWall = (d: Date | null) =>
  d
    ? d.toLocaleString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
      })
    : "—";

function SentCell({ s }: { s: { at: string; error: string | null } | null }) {
  if (!s) return <span className="text-zinc-600">—</span>;
  if (s.error === "sending") return <span className="text-amber-300">sending…</span>;
  if (s.error)
    return (
      <span className="text-red-400" title={s.error}>
        ✕ {s.error.length > 40 ? `${s.error.slice(0, 40)}…` : s.error}
      </span>
    );
  return <span className="text-emerald-400">✓ {fmt(new Date(s.at))}</span>;
}

export default async function ReregisterDmPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ saved?: string; test?: string }>;
}) {
  await requireAdmin();
  const { slug } = await params;
  const sp = await searchParams;
  const league = await prisma.league.findUnique({ where: { slug }, select: { id: true, name: true, slug: true } });
  if (!league) notFound();
  const config = await loadReregConfig(league.id);
  const plans = await buildReregPlans(league.id, config);
  const save = saveReregConfigAction.bind(null, league.slug);
  const test = sendReregTestAction.bind(null, league.slug);
  const now = new Date();

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/admin/leagues/${league.slug}`} className="text-sm text-zinc-400 hover:text-zinc-200">
          ← Back to {league.name}
        </Link>
        <h1 className="mt-2 text-2xl font-bold">Re-registration DMs</h1>
        <p className="mt-1 max-w-3xl text-sm text-zinc-400">
          While a season is open for registration, drivers of the league&apos;s last {SOURCE_SEASONS} seasons
          (the running one and the one before) who have not registered yet get ONE personal Discord DM
          with the registration link — and optionally one reminder before the first race. Nobody gets a
          message twice; drivers who registered (or withdrew) for the new season are never contacted.
          Team seasons (IEC) are not included.
        </p>
      </div>

      {sp.saved && (
        <p className="rounded border border-emerald-800 bg-emerald-950/40 p-3 text-sm text-emerald-300">Saved.</p>
      )}
      {sp.test && (
        <p
          className={`rounded border p-3 text-sm ${
            sp.test === "ok"
              ? "border-emerald-800 bg-emerald-950/40 text-emerald-300"
              : "border-red-800 bg-red-950/40 text-red-300"
          }`}
        >
          {sp.test === "ok" ? "Test DM sent to you on Discord." : `Test DM failed: ${sp.test}`}
        </p>
      )}

      <form action={save} className="max-w-3xl space-y-4 rounded border border-zinc-800 bg-zinc-900/40 p-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="enabled" defaultChecked={config.enabled} />
          <span className="font-medium text-zinc-100">Send re-registration DMs for this league</span>
          <span className={config.enabled ? "text-emerald-400" : "text-zinc-500"}>
            ({config.enabled ? "ON" : "off"})
          </span>
        </label>
        <div className="flex flex-wrap gap-4">
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">First DM — days after registration opened</span>
            <input
              name="delayDays"
              type="number"
              min={0}
              max={60}
              defaultValue={config.delayDays}
              className="w-28 rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Reminder — days before the first race (0 = none)</span>
            <input
              name="reminderDaysBefore"
              type="number"
              min={0}
              max={30}
              defaultValue={config.reminderDaysBefore}
              className="w-28 rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
            />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">First DM text</span>
          <textarea
            name="text"
            rows={8}
            defaultValue={config.text}
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">Reminder text</span>
          <textarea
            name="reminderText"
            rows={4}
            defaultValue={config.reminderText}
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
          />
        </label>
        <p className="text-xs text-zinc-500">
          Placeholders: <code>{"{name}"}</code> driver&apos;s name, <code>{"{league}"}</code>,{" "}
          <code>{"{season}"}</code>, <code>{"{start}"}</code> date of the first race (shown in the reader&apos;s
          time zone), <code>{"{link}"}</code> registration page, <code>{"{count}"}</code> drivers registered so
          far. Discord markdown (**bold**) works. Empty field = default text.
        </p>
        <SubmitWithSpinner label="Save" />
      </form>

      <form action={test} className="flex max-w-3xl flex-wrap items-center gap-2">
        <span className="text-sm text-zinc-400">Send the text to yourself first:</span>
        <SubmitWithSpinner
          name="kind"
          value="first"
          label="🧪 Test first DM"
          className="rounded border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800"
        />
        <SubmitWithSpinner
          name="kind"
          value="reminder"
          label="🧪 Test reminder"
          className="rounded border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800"
        />
        <span className="text-xs text-zinc-500">(uses the SAVED text)</span>
      </form>

      {plans.length === 0 ? (
        <p className="text-sm text-zinc-500">No season of this league is open for registration right now.</p>
      ) : (
        plans.map((p) => {
          const firstSent = p.recipients.filter((r) => r.first && !r.first.error).length;
          const remSent = p.recipients.filter((r) => r.reminder && !r.reminder.error).length;
          return (
            <section key={p.season.id} className="space-y-3">
              <h2 className="text-lg font-semibold">
                {p.season.name} {p.season.year}
              </h2>
              <div className="grid max-w-3xl gap-1 text-sm text-zinc-400 sm:grid-cols-2">
                <div>
                  Asking back drivers of:{" "}
                  <span className="text-zinc-200">{p.sourceSeasons.map((s) => s.name).join(", ") || "—"}</span>
                </div>
                <div>
                  Registered so far: <span className="text-zinc-200">{p.registeredCount}</span>
                </div>
                <div>
                  Registration opened: <span className="text-zinc-200">{fmt(p.openedAt)}</span>
                </div>
                <div>
                  First race: <span className="text-zinc-200">{fmtWall(p.firstRoundAt)}</span>
                </div>
                <div>
                  First DMs due:{" "}
                  <span className="text-zinc-200">
                    {p.firstDueAt ? (p.firstDueAt <= now ? "now" : fmt(p.firstDueAt)) : "after the first registration"}
                  </span>{" "}
                  · sent {firstSent}
                </div>
                <div>
                  Reminder due:{" "}
                  <span className="text-zinc-200">
                    {p.reminderDueAt ? (p.reminderDueAt <= now ? "now" : fmt(p.reminderDueAt)) : "off"}
                  </span>{" "}
                  · sent {remSent}
                </div>
              </div>
              {!config.enabled && (
                <p className="max-w-3xl rounded border border-amber-800 bg-amber-950/30 p-2 text-xs text-amber-200">
                  Switched off — nothing is sent. Once switched on, the DMs go out in batches of 15 every 10
                  minutes.
                </p>
              )}
              <div className="overflow-x-auto rounded border border-zinc-800">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-900 text-left text-zinc-400">
                    <tr>
                      <th className="px-3 py-2">Driver ({p.recipients.length} not registered yet)</th>
                      <th className="px-3 py-2">Raced in</th>
                      <th className="px-3 py-2">First DM</th>
                      <th className="px-3 py-2">Reminder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.recipients.map((r) => (
                      <tr key={r.userId} className="border-t border-zinc-800 hover:bg-zinc-900/60">
                        <td className="px-3 py-1.5">{r.name}</td>
                        <td className="px-3 py-1.5 text-zinc-400">{r.fromSeasons.join(", ")}</td>
                        <td className="px-3 py-1.5 tabular-nums">
                          <SentCell s={r.first} />
                        </td>
                        <td className="px-3 py-1.5 tabular-nums">
                          <SentCell s={r.reminder} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
