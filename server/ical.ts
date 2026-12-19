import { dodaj, danas, jeDatum, noci } from "../src/lib/datumi";
import { Greska, type Env } from "./osnova";

export type Izvor = "booking" | "airbnb";
const DOZVOLJENO: Record<Izvor, RegExp> = { booking: /^([a-z0-9-]+\.)*booking\.com$/, airbnb: /^([a-z0-9-]+\.)*airbnb\.(com|rs|me|hr|co\.uk|de|at|fr|it)$/ };

/** Link sme da vodi samo na Booking ili Airbnb, preko https */
export function proveriLink(izvor: Izvor, url: unknown): string {
  if (typeof url !== "string" || url.length > 600) throw new Greska(400, "link");
  let u: URL; try { u = new URL(url.trim()); } catch { throw new Greska(400, "link"); }
  if (u.protocol !== "https:" || u.port || u.username || !DOZVOLJENO[izvor].test(u.hostname)) throw new Greska(400, "link");
  return u.href;
}

const datum = (v: string | undefined) => { const m = /(\d{4})(\d\d)(\d\d)/.exec(v ?? ""); const d = m ? `${m[1]}-${m[2]}-${m[3]}` : ""; return jeDatum(d) ? d : ""; };
export function procitajIcal(tekst: string): { od: string; do: string; uid: string }[] {
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(tekst) || !/END:VCALENDAR/i.test(tekst)) throw new Error("nije kalendar");
  const redovi = tekst.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n"), out: { od: string; do: string; uid: string }[] = [];
  let e: Record<string, string> | null = null;
  for (const r of redovi) {
    if (/^BEGIN:VEVENT/i.test(r)) e = {};
    else if (/^END:VEVENT/i.test(r)) {
      const od = datum(e?.DTSTART), kraj = datum(e?.DTEND) || (od && dodaj(od, 1));
      if (od && kraj > od && (e?.STATUS ?? "").toUpperCase() !== "CANCELLED") out.push({ od, do: kraj, uid: (e?.UID ?? od).slice(0, 120) });
      e = null;
    } else if (e) { const i = r.indexOf(":"); if (i > 0) e[r.slice(0, i).split(";")[0]!.toUpperCase()] = r.slice(i + 1).trim(); }
  }
  return out;
}

async function preuzmi(izvor: Izvor, url: string): Promise<string> {
  let u = url;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { accept: "text/calendar", "user-agent": "ApartmanDragicevic/1.0 (+https://apartmandragicevic.com)" } });
    if (r.status >= 300 && r.status < 400) { u = proveriLink(izvor, new URL(r.headers.get("location") ?? "", u).href); continue; }
    if (!r.ok) throw new Error("odgovor " + r.status);
    const t = await r.text(); if (t.length > 1_000_000) throw new Error("prevelik"); return t;
  }
  throw new Error("preusmerenja");
}

/** Čita jedan kalendar. Ako čitanje ne uspe, stare noći ostaju, da se ništa ne oslobodi greškom. */
export async function osveziKalendar(env: Env, izvor: Izvor): Promise<boolean> {
  const k = await env.DB.prepare("SELECT url FROM calendars WHERE source = ?1").bind(izvor).first<{ url: string }>(); if (!k) return true;
  const sad = Date.now();
  try {
    const dnes = danas(), kraj = dodaj(dnes, 800), mapa = new Map<string, string>();
    for (const e of procitajIcal(await preuzmi(izvor, k.url))) for (const d of noci(e.od < dnes ? dnes : e.od, e.do > kraj ? kraj : e.do)) mapa.set(d, `${e.od}/${e.do}`);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM external_nights WHERE source = ?1").bind(izvor),
      env.DB.prepare("INSERT OR REPLACE INTO external_nights (date, source, stay) SELECT json_extract(value, '$[0]'), ?1, json_extract(value, '$[1]') FROM json_each(?2)").bind(izvor, JSON.stringify([...mapa])),
      env.DB.prepare("UPDATE calendars SET ok_at = ?2, tried_at = ?2, error = NULL WHERE source = ?1").bind(izvor, sad),
    ]);
    return true;
  } catch (e) {
    await env.DB.prepare("UPDATE calendars SET tried_at = ?2, error = ?3 WHERE source = ?1").bind(izvor, sad, String((e as Error).message ?? e).slice(0, 200)).run();
    return false;
  }
}
export async function osveziSve(env: Env, starijeOd = 0): Promise<void> {
  const r = await env.DB.prepare("SELECT source FROM calendars WHERE COALESCE(tried_at, 0) <= ?1").bind(Date.now() - starijeOd).all<{ source: Izvor }>();
  await Promise.all(r.results.map((x) => osveziKalendar(env, x.source)));
}

/** Kalendar koji Booking i Airbnb čitaju od nas: samo zauzete noći, bez ijednog podatka o gostu */
export async function nasKalendar(env: Env): Promise<string> {
  const r = await env.DB.prepare("SELECT n.date, n.booking_id FROM nights n LEFT JOIN bookings b ON b.id = n.booking_id WHERE n.date >= ?1 AND (n.booking_id IS NULL OR b.status = 'potvrdjeno') ORDER BY n.date").bind(danas()).all<{ date: string; booking_id: string | null }>();
  const grupe: { od: string; do: string; k: string }[] = [];
  for (const x of r.results) { const g = grupe[grupe.length - 1], k = x.booking_id ?? "zatvoreno"; if (g && g.do === x.date && g.k === k) g.do = dodaj(x.date, 1); else grupe.push({ od: x.date, do: dodaj(x.date, 1), k }); }
  const c = (d: string) => d.replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Apartman Dragicevic//Rezervacije//SR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...grupe.flatMap((g) => ["BEGIN:VEVENT", `UID:${c(g.od)}-${c(g.do)}@apartmandragicevic.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${c(g.od)}`, `DTEND;VALUE=DATE:${c(g.do)}`, "SUMMARY:Zauzeto", "END:VEVENT"]), "END:VCALENDAR", ""].join("\r\n");
}
