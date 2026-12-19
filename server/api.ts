import { nasKalendar, osveziSve } from "./ical";
import { panel } from "./panel";
import { nadji, napravi, odluci, otkazi, otkucaj, sukob, zaGosta, zauzeteNoci } from "./rezervacije";
import { Greska, ip, isto, jeKljuc, json, ogranici, procitaj, type Ctx, type Env } from "./osnova";
import type { Rezervacija } from "./posta";

/** Ono što domaćin vidi na strani za potvrdu */
const zaDomacina = (r: Rezervacija) => ({ ...zaGosta(r), ime: r.name, telefon: r.phone });

async function obradi(put: string, req: Request, env: Env, ctx: Ctx): Promise<Response> {
  if (put.startsWith("panel/")) return panel(put.slice(6), req, env, ctx);
  if (put === "termini") {
    if (req.method !== "GET") throw new Greska(405, "metod");
    const z = await zauzeteNoci(env); ctx.waitUntil(osveziSve(env, 15 * 60000));
    return json({ zauzeto: z }, 200, { "cache-control": "private, max-age=15" });
  }
  if (req.method !== "POST") throw new Greska(405, "metod");
  if (put === "posao") {
    const a = req.headers.get("authorization") ?? ""; if (!env.CRON_SECRET || !(await isto(a, `Bearer ${env.CRON_SECRET}`))) throw new Greska(401, "prijava");
    return json(await otkucaj(env));
  }
  const t = await procitaj(req);
  if (put === "rezervacija") return json(await napravi(env, ctx, t, ip(req)), 201);

  if (!jeKljuc(t.kljuc)) throw new Greska(404, "nepoznat");
  if (!(await ogranici(env, "kljuc", ip(req), 240, 3600))) throw new Greska(429, "previse");
  if (put === "termin") return json({ termin: zaGosta(await nadji(env, "guest_key", t.kljuc)) });
  if (put === "termin/otkazi") return json({ termin: zaGosta(await otkazi(env, ctx, (await nadji(env, "guest_key", t.kljuc)).id, "gost")) });
  if (put === "potvrda") {
    const r = await nadji(env, "host_key", t.kljuc);
    if (r.status !== "ceka" || r.expires_at <= Date.now()) return json({ termin: zaDomacina(r), sukob: [], procitano: null });
    await osveziSve(env, 60000);
    const k = await env.DB.prepare("SELECT ok_at, error FROM calendars WHERE source = 'booking'").first<{ ok_at: number | null; error: string | null }>();
    return json({ termin: zaDomacina(r), sukob: await sukob(env, r), procitano: k && !k.error ? k.ok_at : null });
  }
  if (put === "potvrda/odluka") {
    const r = await nadji(env, "host_key", t.kljuc);
    if (t.odluka !== "da" && t.odluka !== "ne") throw new Greska(400, "podaci");
    if (t.odluka === "da" && t.zatvoreno !== true) throw new Greska(400, "booking");
    return json({ termin: zaDomacina(await odluci(env, ctx, r.id, t.odluka === "da" ? "potvrdjeno" : "odbijeno")) });
  }
  throw new Greska(404, "nema");
}

export async function api(put: string, req: Request, env: Env, ctx: Ctx): Promise<Response> {
  try { return await obradi(put, req, env, ctx); }
  catch (e) {
    if (e instanceof Greska) return json({ greska: e.sifra }, e.status, e.status === 429 ? { "retry-after": "3600" } : {});
    console.error("api", put, (e as Error)?.message); return json({ greska: "greska" }, 500);
  }
}

export async function kalendar(fajl: string, env: Env): Promise<Response> {
  if (!env.ICAL_TOKEN || !(await isto(fajl, `${env.ICAL_TOKEN}.ics`))) return new Response("Nema", { status: 404 });
  return new Response(await nasKalendar(env), { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff", "content-disposition": 'inline; filename="apartman-dragicevic.ics"' } });
}
