import Link from "next/link";
import { requireAdmin } from "@/lib/auth-helpers";
import {
  K,
  WORKER_ONLINE_MS,
  getJson,
  type CarsInfo,
  type Design,
  type Job,
  type NtVariants,
  type WorkerBeat,
} from "@/lib/livery";
import LiveryDesigner from "@/components/LiveryDesigner";
import LiveryVariantBar from "@/components/LiveryVariantBar";

export const dynamic = "force-dynamic";

const pill = "rounded-full px-4 py-1.5 text-sm font-medium";
const pillOn = "bg-[#ff6b35] text-zinc-950";
const pillOff = "tab-off";

/**
 * Two lines on one page (?linie=):
 *   team     the CTP team liveries (one design, every car)
 *   nonteam  colour variants of the GT3 cars for drivers outside the team (?v=<variant id>)
 */
export default async function LackierungenPage({
  searchParams,
}: {
  searchParams: Promise<{ linie?: string; v?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const nonteam = sp.linie === "nonteam";
  const [teamDesign, info, job, beat, token, variants] = await Promise.all([
    getJson<Design>(K.design),
    getJson<CarsInfo>(K.cars),
    getJson<Job>(K.job),
    getJson<WorkerBeat>(K.worker),
    getJson<{ created: number }>(K.token),
    getJson<NtVariants>(K.ntVariants),
  ]);
  const list = variants?.list ?? [];
  const variant = nonteam ? (list.find((x) => x.id === sp.v) ?? list[0] ?? null) : null;

  let design = teamDesign;
  let cars = info?.cars ?? [];
  let drive = info?.drive;
  if (nonteam) {
    design = variant ? await getJson<Design>(K.ntDesign(variant.id)) : null;
    const built = variant ? await getJson<CarsInfo>(K.ntCars(variant.id)) : null;
    const byKey = new Map((built?.cars ?? []).map((c) => [c.key, c]));
    // the team car list is the master list (a new car shows up before its first variant build)
    cars = cars.filter((c) => c.proam).map((c) => byKey.get(c.key) ?? { ...c, stand: 0, vorschau: null });
    drive = built?.drive;
  }

  const now = Date.now();
  const online = !!beat && now - beat.seen < WORKER_ONLINE_MS;
  const jobView = job ? { ...job, design: undefined } : null;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Lackierungen</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/admin/lackierungen" className={`${pill} ${nonteam ? pillOff : pillOn}`}>
            Team (CTP)
          </Link>
          <Link href="/admin/lackierungen?linie=nonteam" className={`${pill} ${nonteam ? pillOn : pillOff}`}>
            Non-Team
          </Link>
        </div>
        <p className="mt-2 text-sm text-zinc-400">
          {nonteam ? (
            <>
              Lackierungen für Fahrer ohne Team – die GT3-Autos mit Pro/Am-Kasten, aber ohne CAS TECH Performance. Jede
              Variante hat eigene Farben und Logos; der Platz „Hauptsponsor“ kommt auch dorthin, wo bei CTP fest „CAS
              TECH“ steht (Heckflügel, Banner). Fertige Dateien: Google Drive, Ordner „Non-Team/&lt;Variante&gt;“
            </>
          ) : (
            <>Farben und Logos für alle CTP-Autos. Gebaut wird auf dem Unraid-Server; die fertigen Dateien landen in Google Drive</>
          )}
          {drive ? (
            <>
              {" "}
              (<a className="text-orange-400 underline" href={drive} target="_blank" rel="noreferrer">Ordner öffnen</a>)
            </>
          ) : null}
          .
        </p>
      </div>
      {nonteam && <LiveryVariantBar variants={list} current={variant?.id ?? null} hasTeamDesign={!!teamDesign} />}
      {nonteam && !variant ? (
        <p className="text-sm text-zinc-400">Noch keine Variante – oben eine anlegen.</p>
      ) : (
        <LiveryDesigner
          key={variant?.id ?? "team"}
          design={design}
          cars={cars}
          hilfe={info?.hilfe ?? {}}
          job={jobView}
          worker={{ online, seen: beat?.seen ?? 0, hasToken: !!token }}
          now={now}
          variant={variant}
        />
      )}
    </div>
  );
}
