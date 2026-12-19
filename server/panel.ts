import { danas, jeDatum } from "../src/lib/datumi";
import { osveziKalendar, osveziSve, proveriLink, type Izvor } from "./ical";
import { pisma, posaljiRed, uRed, type Rezervacija } from "./posta";
import { nadji, odluci, otkazi, sukob } from "./rezervacije";
import { Greska, ip, jeKljuc, json, kljuc, ogranici, procitaj, sha256, type Ctx, type Env } from "./osnova";

const DANA = 60, KOLAC = "__Host-panel";
const kolac = (v: string, s: number) => `${KOLAC}=${v}; Path=/; Max-Age=${s}; HttpOnly; Secure; SameSite=Lax`;
const izKolaca = (req: Request) => new RegExp(`(?:^|; )${KOLAC}=([\\w-]{43})(?:;|$)`).exec(req.headers.get("cookie") ?? "")?.[1];

async function prijavljen(env: Env, req: Request): Promise<string> {
  const k = izKolaca(req); if (!k) throw new Greska(401, "prijava");
  const h = await sha256(k), r = await env.DB.prepare("SELECT 1 FROM sessions WHERE key = ?1 AND kind = 'sesija' AND expires_at > ?2").bind(h, Date.now()).first();
  if (!r) throw new Greska(401, "prijava"); return h;
}

async function stanje(env: Env) {
  const sad = Date.now(), od = danas().slice(0, 8) + "01", dnes = danas();
  const [ceka, boravci, noci, spolja, kal, mejl] = await env.DB.batch([
    env.DB.prepare("SELECT id, arrival, departure, guests, price, name, phone, email, expires_at FROM bookings WHERE status = 'ceka' AND expires_at > ?1 ORDER BY expires_at").bind(sad),
    env.DB.prepare("SELECT id, arrival, departure, guests, price, name, phone FROM bookings WHERE status = 'potvrdjeno' AND departure >= ?1 ORDER BY arrival").bind(dnes),
    env.DB.prepare("SELECT n.date, n.kind, b.name, b.status, b.expires_at FROM nights n LEFT JOIN bookings b ON b.id = n.booking_id WHERE n.date >= ?1").bind(od),
    env.DB.prepare("SELECT date, source, stay FROM external_nights WHERE date >= ?1 ORDER BY date").bind(od),
    env.DB.prepare("SELECT source, ok_at, error FROM calendars"),
    env.DB.prepare("SELECT COUNT(*) AS n FROM outbox WHERE status = 'greska' OR (status = 'ceka' AND tries >= 3)"),
  ]);
  const dani: Record<string, { k: string; ko?: string }> = {};
  const S = spolja!.results as { date: string; source: string; stay: string }[];
  for (const x of S) dani[x.date] = { k: x.source };
  for (const x of noci!.results as { date: string; kind: string; name: string | null; status: string | null; expires_at: number }[]) {
    if (x.status === "ceka" && x.expires_at <= sad) continue;
    dani[x.date] = x.status ? { k: x.status === "ceka" ? "ceka" : "sajt", ko: x.name!.split(/\s+/)[0] } : { k: "zatvoreno" };
  }
  const nasi = boravci!.results as Pick<Rezervacija, "id" | "arrival" | "departure" | "guests" | "price" | "name" | "phone">[];
  const strani = [...new Set(S.map((x) => x.source + "|" + x.stay))].map((x) => { const [izvor, st] = x.split("|") as [string, string], [a, b] = st.split("/") as [string, string]; return { izvor, arrival: a, departure: b }; })
    .filter((x) => x.departure > dnes && !nasi.some((n) => n.arrival === x.arrival && n.departure === x.departure));
  return {
    danas: dnes, sada: sad, dani, ceka: ceka!.results,
    boravci: [...nasi.map((x) => ({ ...x, izvor: "sajt" })), ...strani].sort((a, b) => a.arrival.localeCompare(b.arrival)),
    kalendari: Object.fromEntries((kal!.results as { source: string; ok_at: number | null; error: string | null }[]).map((x) => [x.source, { ok: x.ok_at, greska: !!x.error }])),
    nasKalendar: env.ICAL_TOKEN ? `${env.SITE_URL}/kalendar/${env.ICAL_TOKEN}.ics` : null,
    neposlato: (mejl!.results[0] as { n: number }).n, radi: !!env.RESEND_API_KEY,
  };
}

export async function panel(put: string, req: Request, env: Env, ctx: Ctx): Promise<Response> {
  if (put === "stanje" && req.method === "GET") { await prijavljen(env, req); return json(await stanje(env)); }
  if (req.method !== "POST") throw new Greska(405, "metod");
  const t = await procitaj(req);

  if (put === "link") {
    const a = ip(req);
    if (!(await ogranici(env, "link", a, 5, 3600)) || !(await ogranici(env, "linkukupno", "svi", 20, 86400))) throw new Greska(429, "previse");
    if (!env.RESEND_API_KEY) throw new Greska(503, "ugaseno");
    if (typeof t.email === "string" && t.email.trim().toLowerCase() === env.HOST_EMAIL.toLowerCase()) {
      const k = kljuc();
      await env.DB.batch([env.DB.prepare("INSERT INTO sessions (key, kind, expires_at) VALUES (?1, 'link', ?2)").bind(await sha256(k), Date.now() + 15 * 60000), uRed(env, pisma.prijava(env, k))]);
      ctx.waitUntil(posaljiRed(env));
    }
    return json({ ok: true }); // isti odgovor za svaki email, da niko ne pogađa koji je pravi
  }
  if (put === "prijava") {
    if (!(await ogranici(env, "prijava", ip(req), 10, 3600))) throw new Greska(429, "previse");
    if (!jeKljuc(t.kljuc)) throw new Greska(400, "link");
    const r = await env.DB.prepare("DELETE FROM sessions WHERE key = ?1 AND kind = 'link' AND expires_at > ?2 RETURNING key").bind(await sha256(t.kljuc), Date.now()).first();
    if (!r) throw new Greska(403, "link");
    const k = kljuc(); await env.DB.prepare("INSERT INTO sessions (key, kind, expires_at) VALUES (?1, 'sesija', ?2)").bind(await sha256(k), Date.now() + DANA * 864e5).run();
    return json({ ok: true }, 200, { "set-cookie": kolac(k, DANA * 86400) });
  }

  const sesija = await prijavljen(env, req);
  switch (put) {
    case "odjava":
      await env.DB.prepare("DELETE FROM sessions WHERE key = ?1").bind(sesija).run();
      return json({ ok: true }, 200, { "set-cookie": kolac("", 0) });
    case "odluka": {
      if (typeof t.id !== "string" || (t.odluka !== "da" && t.odluka !== "ne")) throw new Greska(400, "podaci");
      if (t.odluka === "da" && t.ipak !== true) { await osveziSve(env, 60000); const s = await sukob(env, await nadji(env, "id", t.id)); if (s.length) return json({ sukob: s }, 409); }
      const r = await odluci(env, ctx, t.id, t.odluka === "da" ? "potvrdjeno" : "odbijeno");
      return json({ status: r.status, stanje: await stanje(env) });
    }
    case "otkazi":
      if (typeof t.id !== "string") throw new Greska(400, "podaci");
      await otkazi(env, ctx, t.id, "domacin"); return json({ stanje: await stanje(env) });
    case "dan": {
      if (!jeDatum(t.dan) || t.dan < danas()) throw new Greska(400, "datumi");
      if (t.zatvoren) await env.DB.prepare("INSERT OR IGNORE INTO nights (date, kind, booking_id) VALUES (?1, 'zatvoreno', NULL)").bind(t.dan).run();
      else await env.DB.prepare("DELETE FROM nights WHERE date = ?1 AND booking_id IS NULL").bind(t.dan).run();
      return json({ stanje: await stanje(env) });
    }
    case "osvezi":
      if (await ogranici(env, "osvezi", "svi", 6, 60)) await osveziSve(env);
      return json({ stanje: await stanje(env) });
    case "kalendar": {
      const izvor = t.izvor as Izvor; if (izvor !== "booking" && izvor !== "airbnb") throw new Greska(400, "podaci");
      if (t.url === "") { await env.DB.batch([env.DB.prepare("DELETE FROM calendars WHERE source = ?1").bind(izvor), env.DB.prepare("DELETE FROM external_nights WHERE source = ?1").bind(izvor)]); return json({ stanje: await stanje(env) }); }
      await env.DB.prepare("INSERT INTO calendars (source, url) VALUES (?1, ?2) ON CONFLICT (source) DO UPDATE SET url = ?2, ok_at = NULL, tried_at = NULL, error = NULL").bind(izvor, proveriLink(izvor, t.url)).run();
      const ok = await osveziKalendar(env, izvor); return json({ ok, stanje: await stanje(env) });
    }
  }
  throw new Greska(404, "nema");
}
