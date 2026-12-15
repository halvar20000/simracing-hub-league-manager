import Link from "next/link";
import { ATTENDANCE_STEPS, ExampleBlock, H2, H3, RatingLinks, RegulationLogo, num, td, th } from "./regulation-de";

/** English version of the CAS Rating regulation (the German one is the original). */

const SPECIAL_CASES_EN: [string, string, string][] = [
  ["DNF / DSQ", "0 place points, clean points still count", "driven"],
  ["DNS", "does not count", "does not count"],
  [
    "Double races (e.g. PCC, SFL, CC)",
    "each race counts on its own",
    "each race counts on its own (a round with 2 races = 2 races)",
  ],
  [
    "GT3 WCT (Pro/Am)",
    "place within your own driver class (Pro or Am), not overall; not yet classified: overall place",
    "driven",
  ],
  [
    "IEC (team races)",
    "class position of the car, your own incidents; only if you drove a stint",
    "driven if at least one stint",
  ],
  [
    "Race not driven (declined or not)",
    "nothing – the rating stays as it is",
    "nothing – the rating stays as it is",
  ],
  ["Withdrawal from the season", "nothing – earlier races stay", "nothing – earlier races stay"],
  ["Official CAS stream (stream calendar)", "–", "counts like a race driven"],
  ["Fill-in driver in another league", "counts like any race", "counts like any race"],
  ["Fun League", "counts like any race", "counts like any race"],
  ["Special Events (e.g. the Advents Cup)", "counts like any race", "counts like any race"],
  ["Pre-race events without scoring", "does not count", "does not count"],
];

const b = "text-zinc-100";

export function RegulationEn() {
  return (
    <>
      <div>
        <RegulationLogo />
        <h1 className="text-3xl font-bold text-zinc-100">CAS Rating (CR) – Rules</h1>
        <p className="mt-1 text-zinc-400">
          One number from 0 to 100 for every driver of the CAS Community. It shows how well, how
          cleanly and how regularly someone races with us – across all leagues.
        </p>
      </div>
      <RatingLinks lang="en" />

      <H2>1. Why are we introducing the CAS Rating?</H2>
      <p>
        iRating only measures speed. A community league lives on more than that: on{" "}
        <b className={b}>clean racing</b> and on drivers who <b className={b}>stay for the whole season</b>.
        That is what we want to make visible and reward.
      </p>
      <p>
        On top of that, many of us hardly race official iRacing races any more. Their iRating says
        little about how fast and how safe they really are. The CAS Rating shows that in league
        racing – performance, willingness to take part and fairness.
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <b className={b}>Racing pays – missing costs nothing.</b> Every race you drive earns
          attendance. If you cannot make a race, you lose nothing: like iRating, the CAS Rating only
          changes when you race.
        </li>
        <li>
          <b className={b}>Clean racing counts.</b> Few incidents and no penalties are worth almost
          half the points of a race. A clean midfield driver can be ahead of a fast but wild one.
        </li>
        <li>
          <b className={b}>Fair and open.</b> The calculation is simple and public. Everybody can
          work out their own value – no gut decisions.
        </li>
        <li>
          <b className={b}>Personal feedback.</b> Every driver sees their value, its history and
          what it is made of in their CLS account.
        </li>
      </ul>

      <H2>2. Scope</H2>
      <p>
        The CAS Rating covers all leagues of the CAS Community: GT3 WCT, IEC, Combined Cup, SFL Cup,
        Porsche Community Cup, Fun League and the <b className={b}>Special Events</b> (one-off events
        and short cups like the Advents Cup). Every driver has <b className={b}>one</b> rating for all
        leagues together. <b className={b}>Only what is recorded in CLS counts</b>: races whose result
        is published in CLS. Special Events like the Advents Cup have no registration and no points:
        their result is uploaded to CLS, every participant is recorded automatically, and the race
        counts like any other for performance and attendance. Pre-race events without scoring do not
        count.
      </p>
      <p>
        In every league <b className={b}>every race from 26 November 2026</b> counts – also in seasons
        that were already running then. Earlier races do not count (see section 8).
      </p>

      <H2>3. Calculation</H2>
      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-center text-xl font-bold text-zinc-100">
        CAS Rating = <span className="text-[#ff6b35]">70 %</span> performance +{" "}
        <span className="text-[#ff6b35]">30 %</span> attendance
      </div>
      <p>
        Performance is calculated over the <b className={b}>last 10 races</b>, attendance over{" "}
        <b className={b}>all races driven</b>. The result is rounded to one decimal.
      </p>

      <H3>3.1 Points per race (max. 100)</H3>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={th}>Part</th>
            <th className={`${th} ${num}`}>max.</th>
            <th className={th}>Rule</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={td}>Place</td>
            <td className={`${td} ${num}`}>60</td>
            <td className={td}>Winner 60, last 0, evenly spread in between. DNF and DSQ = 0.</td>
          </tr>
          <tr>
            <td className={td}>Clean</td>
            <td className={`${td} ${num}`}>40</td>
            <td className={td}>40 minus 4 points per incident per 10 laps (not below 0).</td>
          </tr>
          <tr>
            <td className={td}>Penalties</td>
            <td className={`${td} ${num}`}>–</td>
            <td className={td}>
              Steward penalty category 1 / 2 / 3: −5 / −10 / −20 in the race concerned.
            </td>
          </tr>
        </tbody>
      </table>
      <p className="text-xs text-zinc-500">
        Example: 20 laps, 4 incidents = 2 per 10 laps = −8 → 32 clean points.
      </p>

      <H3>3.2 Performance</H3>
      <p>Average race points of the last 10 races, in whatever league.</p>

      <H3>3.3 Attendance</H3>
      <p>
        <b className={b}>Every race you drive counts</b> – in any league, the Fun League, Special Events
        like the Advents Cup and fill-in drives included. Everybody starts at 50 %, and every race closes part of the gap to 100 %:
        the first races are worth the most, each further one a little less.{" "}
        <b className={b}>After 20 races it is 90 %</b>; there is no cap. That way it stays visible
        who has been racing with us for a long time.
      </p>
      <table className="w-full max-w-sm text-sm">
        <thead>
          <tr>
            <th className={th}>Races in total</th>
            <th className={`${th} ${num}`}>Attendance</th>
          </tr>
        </thead>
        <tbody>
          {ATTENDANCE_STEPS.map(([n, p]) => (
            <tr key={n}>
              <td className={td}>{n}</td>
              <td className={`${td} ${num}`}>{p}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-zinc-500">
        Formula: attendance = 100 % − 50 % × 0.2<sup>races / 20</sup>.
      </p>
      <p>
        <b className={b}>Not racing costs nothing.</b> A race you do not drive – declined or not –
        changes neither performance nor attendance. There are no deductions for missing races in the
        CAS Rating. (Each league&apos;s own rules, e.g. no-show points in the championship, are not
        affected.)
      </p>
      <p>
        <b className={b}>Streaming counts as attendance:</b> whoever broadcasts a race on the official
        CAS stream gets it counted like a race driven. The CAS stream calendar decides – other streams
        do not count.
      </p>

      <H3>3.4 Start</H3>
      <p>
        At the introduction <b className={b}>every driver starts at 50</b>: missing races up to 10
        count as 50 points for performance, every real race replaces one of them; attendance starts
        at 50 %. So a single good race does not take you straight to the top – a win
        without incidents lifts performance from 50 to 55. Every race from 26 November 2026 counts;
        earlier results are not counted retroactively.
      </p>

      <H2>4. Special cases</H2>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={th}>Case</th>
            <th className={th}>Performance</th>
            <th className={th}>Attendance</th>
          </tr>
        </thead>
        <tbody>
          {SPECIAL_CASES_EN.map(([c, perf, att]) => (
            <tr key={c}>
              <td className={td}>{c}</td>
              <td className={td}>{perf}</td>
              <td className={td}>{att}</td>
            </tr>
          ))}
          <tr>
            <td className={td}>Later steward decision or result correction</td>
            <td className={td} colSpan={2}>
              The rating is recalculated automatically.
            </td>
          </tr>
        </tbody>
      </table>

      <H2>5. Example</H2>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={th}>Season with 12 races</th>
            <th className={`${th} ${num}`}>Performance</th>
            <th className={`${th} ${num}`}>Attendance</th>
            <th className={`${th} ${num}`}>CAS Rating</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={td}>A drives all 12, solid</td>
            <td className={`${td} ${num}`}>70</td>
            <td className={`${td} ${num}`}>81 %</td>
            <td className={`${td} ${num} font-bold text-zinc-100`}>73.3</td>
          </tr>
          <tr>
            <td className={td}>B drives only 5, just as solid (cannot make more)</td>
            <td className={`${td} ${num}`}>60</td>
            <td className={`${td} ${num}`}>67 %</td>
            <td className={`${td} ${num} font-bold text-zinc-100`}>62.0</td>
          </tr>
        </tbody>
      </table>
      <p className="text-xs text-zinc-500">
        B loses nothing in the weeks he does not race. He has simply collected fewer races: his 5
        missing races still count as 50 for performance, and his attendance is only at 67 %. Every
        further race lets him catch up.
      </p>

      <H2>6. Where to see it in CLS</H2>
      <p>
        The{" "}
        <Link href="/cas-rating/ranking?lang=en" className="text-[#ff6b35] hover:underline">
          ranking
        </Link>{" "}
        shows the CAS Rating of every driver. In addition, every driver sees in their CLS account
        (the CR badge at the top right, or{" "}
        <Link href="/rating?lang=en" className="text-[#ff6b35] hover:underline">
          My CAS Rating
        </Link>
        ):
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          their <b className={b}>CAS Rating card</b> with the current value, performance, attendance
          and the change since the last race,
        </li>
        <li>
          the <b className={b}>history</b> as a curve,
        </li>
        <li>
          the <b className={b}>last 10 races</b> with place, clean and penalty points,
        </li>
        <li>
          how many races count for their <b className={b}>attendance</b>.
        </li>
      </ul>
      <p>The rating is updated after every publication of results and after every steward decision.</p>

      <ExampleBlock lang="en" />

      <H2>7. Use: priority on the waiting list</H2>
      <p>
        When the grid of a season is full, further drivers go on the waiting list. The order of the
        waiting list follows the <b className={b}>CAS Rating – highest rating first</b>. With equal
        ratings the registration date decides.
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <b className={b}>Permanent seat:</b> when a seat in the grid becomes free (withdrawal from
          the season), the driver with the highest CAS Rating on the waiting list moves up.
        </li>
        <li>
          <b className={b}>Single race:</b> when a driver declines a race, the free seat for that race
          is offered first to the driver with the highest CAS Rating on the waiting list.
        </li>
        <li>The CAS Rating at the moment the seat becomes free decides.</li>
      </ul>
      <p className="text-xs text-zinc-500">
        So drivers who race regularly and cleanly have a better chance of a seat in a full league.
      </p>

      <H2>8. Entry into force and changes</H2>
      <p>
        First up was the <b className={b}>SFL Cup with its 9th season (first race on 25 November
        2026)</b>. Originally the other leagues were to follow only with their next new season.
      </p>
      <p>
        Because the calculation worked reliably at the start, the{" "}
        <b className={b}>CAS leadership decided to introduce the CAS Rating in all leagues right
        away</b>: since <b className={b}>26 November 2026</b> every race in GT3 WCT, IEC, Combined
        Cup, SFL Cup, Porsche Community Cup and Fun League counts for performance and attendance (since
        3 December 2026 the Special Events too, starting with the Advents Cup from its first race on
        29 November 2026) –
        also in seasons that are already running. The first race after that is the IEC race on
        28 November 2026. Races before 26 November 2026 (apart from the SFL opener on 25 November)
        do not count.
      </p>
      <p>
        Until their first counted race every driver is at 50. The CAS Rating is{" "}
        <b className={b}>public from the start</b>.
      </p>
      <p>
        The CAS leadership can adjust weights and rules if they do not work out in practice. Changes
        are announced beforehand. The weights are reviewed after the first full season. Please report
        mistakes in the rating to the admins – they will be corrected and the rating recalculated.
      </p>
      <div className="pt-4">
        <RatingLinks lang="en" />
      </div>
    </>
  );
}
