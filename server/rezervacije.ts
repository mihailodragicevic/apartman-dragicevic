import { CENA, CUVANJE_SATI, MESECI_UNAPRED, NAJVISE_NOCI, NAJVISE_OSOBA } from "../src/lib/ponuda";
import { brojNoci, danas, dodaj, jeDatum, noci } from "../src/lib/datumi";
import { osveziSve } from "./ical";
import { pisma, posaljiRed, uRed, doKad, type Rezervacija } from "./posta";
import { Greska, kljuc, ogranici, sha256, type Ctx, type Env } from "./osnova";

const POLJA = "id, status, arrival, departure, guests, price, name, phone, email, lang, created_at, expires_at, decided_at";
const tekst = (x: unknown, od: number, doo: number) => { const s = typeof x === "string" ? x.normalize("NFC").replace(/[\u0000-\u001f\u007f]+/g, " ").trim() : ""; if (s.length < od || s.length > doo) throw new Greska(400, "podaci"); return s; };

/** Ono što gost sme da vidi o svom terminu */
export const zaGosta = (r: Rezervacija) => ({ stanje: r.status === "ceka" && r.expires_at <= Date.now() ? "isteklo" : r.status, od: r.arrival, do: r.departure, osoba: r.guests, cena: r.price, email: r.email, istice: r.expires_at, sada: Date.now() });

export async function zauzeteNoci(env: Env): Promise<string[]> {
  const r = await env.DB.prepare("SELECT n.date AS d FROM nights n LEFT JOIN bookings b ON b.id = n.booking_id WHERE n.date >= ?1 AND (n.booking_id IS NULL OR b.status = 'potvrdjeno' OR (b.status = 'ceka' AND b.expires_at > ?2)) UNION SELECT date FROM external_nights WHERE date >= ?1 ORDER BY 1").bind(danas(), Date.now()).all<{ d: string }>();
  return r.results.map((x) => x.d);
}

/** Oslobađa noći kojima je isteklo 12 sati i javlja gostima */
export async function istekli(env: Env): Promise<number> {
  const r = await env.DB.prepare(`UPDATE bookings SET status = 'isteklo', decided_at = ?1 WHERE status = 'ceka' AND expires_at <= ?1 RETURNING ${POLJA}`).bind(Date.now()).all<Rezervacija>();
  if (r.results.length) await env.DB.batch(r.results.flatMap((b) => [env.DB.prepare("DELETE FROM nights WHERE booking_id = ?1").bind(b.id), uRed(env, pisma.gostuNije(env, b, "isteklo"))]));
  return r.results.length;
}

async function proveriRobota(env: Env, token: unknown, adresa: string): Promise<void> {
  if (!env.TURNSTILE_SECRET) return;
  if (typeof token !== "string" || !token || token.length > 2048) throw new Greska(403, "robot");
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", signal: AbortSignal.timeout(8000), headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: adresa === "lokalno" ? undefined : adresa }) }).then((x) => x.json() as Promise<{ success?: boolean; action?: string }>).catch(() => ({ success: false }) as { success?: boolean; action?: string });
  if (!r.success || (r.action && r.action !== "rezervacija")) throw new Greska(403, "robot");
}

export async function napravi(env: Env, ctx: Ctx, t: Record<string, unknown>, adresa: string) {
  if (!env.RESEND_API_KEY) throw new Greska(503, "ugaseno"); // bez emaila domaćin ne bi saznao za termin
  if (t.website) throw new Greska(400, "podaci");
  const od = t.from, doo = t.to, osoba = t.guests, dnes = danas();
  if (!jeDatum(od) || !jeDatum(doo) || od < dnes || doo <= od || brojNoci(od, doo) > NAJVISE_NOCI || doo > dodaj(dnes, MESECI_UNAPRED * 31)) throw new Greska(400, "datumi");
  if (typeof osoba !== "number" || !Number.isInteger(osoba) || osoba < 1 || osoba > NAJVISE_OSOBA) throw new Greska(400, "podaci");
  const name = tekst(t.name, 2, 80), phone = tekst(t.phone, 6, 30), email = tekst(t.email, 6, 120).toLowerCase(), lang = t.lang === "en" ? "en" : "sr";
  if (!/^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[a-z]{2,}$/i.test(email) || !/^[+\d][\d\s()./-]+$/.test(phone) || phone.replace(/\D/g, "").length < 6 || /https?:|www\.|[<>]/i.test(name)) throw new Greska(400, "podaci");
  if (!(await ogranici(env, "rez", adresa, 6, 3600)) || !(await ogranici(env, "rezdan", adresa, 12, 86400))) throw new Greska(429, "previse");
  await proveriRobota(env, t.provera, adresa);
  await istekli(env);
  const ceka = await env.DB.prepare("SELECT COUNT(*) AS n FROM bookings WHERE status = 'ceka' AND (email = ?1 OR phone = ?2)").bind(email, phone).first<{ n: number }>();
  if ((ceka?.n ?? 0) >= 2) throw new Greska(429, "previse");
  await osveziSve(env, 5 * 60000); // sveže stanje sa Booking-a pre nego što uzmemo noći

  const sad = Date.now(), gost = kljuc(), domacin = kljuc();
  const r: Rezervacija = { id: crypto.randomUUID(), status: "ceka", arrival: od, departure: doo, guests: osoba, price: CENA[osoba]! * brojNoci(od, doo), name, phone, email, lang, created_at: sad, expires_at: sad + CUVANJE_SATI * 36e5, decided_at: null };
  const b = await env.DB.prepare("SELECT ok_at FROM calendars WHERE source = 'booking'").first<{ ok_at: number | null }>();
  const procitano = b?.ok_at ? `Kalendar sa Booking-a je pročitan ${doKad(b.ok_at, "sr")} i ove noći su tamo slobodne.` : "Booking kalendar nije povezan sa sajtom, pa pre potvrde proverite da li su ove noći tamo slobodne.";
  try {
    // Sve ili ništa: ako je ijedna noć u međuvremenu zauzeta, baza odbija ceo upis
    await env.DB.batch([
      env.DB.prepare("INSERT INTO bookings (id, status, arrival, departure, guests, price, name, phone, email, lang, guest_key, host_key, created_at, expires_at) VALUES (?1,'ceka',?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13)").bind(r.id, od, doo, osoba, r.price, name, phone, email, lang, await sha256(gost), await sha256(domacin), sad, r.expires_at),
      ...noci(od, doo).map((d) => env.DB.prepare("INSERT INTO nights (date, kind, booking_id) VALUES (?1, CASE WHEN EXISTS (SELECT 1 FROM external_nights WHERE date = ?1) THEN NULL ELSE 'sajt' END, ?2)").bind(d, r.id)),
      uRed(env, pisma.domacinuNovi(env, r, domacin, procitano)),
      uRed(env, pisma.gostuCuvamo(env, r, gost)),
    ]);
  } catch (e) {
    if (/constraint/i.test(String((e as Error).message))) throw new Greska(409, "zauzeto");
    throw e;
  }
  ctx.waitUntil(posaljiRed(env));
  return { kljuc: gost, termin: zaGosta(r) };
}

export async function nadji(env: Env, polje: "guest_key" | "host_key" | "id", k: string): Promise<Rezervacija> {
  const r = await env.DB.prepare(`SELECT ${POLJA} FROM bookings WHERE ${polje} = ?1`).bind(polje === "id" ? k : await sha256(k)).first<Rezervacija>();
  if (!r) throw new Greska(404, "nepoznat"); return r;
}

/** Noći iz termina koje su u međuvremenu zauzete na drugom kalendaru */
export async function sukob(env: Env, r: Rezervacija): Promise<{ dan: string; izvor: string }[]> {
  const x = await env.DB.prepare("SELECT date AS dan, source AS izvor FROM external_nights WHERE date >= ?1 AND date < ?2 ORDER BY date").bind(r.arrival, r.departure).all<{ dan: string; izvor: string }>();
  return x.results;
}

export async function odluci(env: Env, ctx: Ctx, id: string, odluka: "potvrdjeno" | "odbijeno"): Promise<Rezervacija> {
  const sad = Date.now();
  const r = await env.DB.prepare(`UPDATE bookings SET status = ?2, decided_at = ?3 WHERE id = ?1 AND status = 'ceka' AND expires_at > ?3 RETURNING ${POLJA}`).bind(id, odluka, sad).first<Rezervacija>();
  if (!r) { await istekli(env); return nadji(env, "id", id); } // već odlučeno ili isteklo: vraćamo pravo stanje
  await env.DB.batch(odluka === "potvrdjeno" ? [uRed(env, pisma.gostuPotvrdjeno(env, r))] : [env.DB.prepare("DELETE FROM nights WHERE booking_id = ?1").bind(id), uRed(env, pisma.gostuNije(env, r, "odbijeno"))]);
  ctx.waitUntil(posaljiRed(env)); return r;
}

/** Gost može sam da otkaže samo termin koji još čeka. Potvrđen otkazuje domaćin iz panela. */
export async function otkazi(env: Env, ctx: Ctx, id: string, ko: "gost" | "domacin"): Promise<Rezervacija> {
  const r = await env.DB.prepare(`UPDATE bookings SET status = 'otkazano', decided_at = ?2 WHERE id = ?1 AND status = ?3 RETURNING ${POLJA}`).bind(id, Date.now(), ko === "gost" ? "ceka" : "potvrdjeno").first<Rezervacija>();
  if (!r) return nadji(env, "id", id);
  await env.DB.batch([env.DB.prepare("DELETE FROM nights WHERE booking_id = ?1").bind(id), uRed(env, ko === "gost" ? pisma.domacinuOtkazano(env, r) : pisma.gostuNije(env, r, "otkazano"))]);
  ctx.waitUntil(posaljiRed(env)); return r;
}

/** Posao na svakih 15 minuta */
export async function otkucaj(env: Env): Promise<{ isteklo: number }> {
  const sad = Date.now(), n = await istekli(env);
  await osveziSve(env, 10 * 60000);
  const stari = await env.DB.prepare("SELECT source, ok_at FROM calendars WHERE error IS NOT NULL AND COALESCE(ok_at, 0) < ?1").bind(sad - 864e5).all<{ source: string; ok_at: number | null }>();
  for (const k of stari.results) if (await ogranici(env, "kalendar", k.source, 1, 86400)) await uRed(env, pisma.kalendarNeRadi(env, k.source === "booking" ? "Booking" : "Airbnb", k.ok_at ? doKad(k.ok_at, "sr") : "nikad")).run();
  await posaljiRed(env);
  // Lični podaci ne ostaju duže nego što trebaju: neuspeli termini 30 dana, boravci godinu dana posle odlaska
  await env.DB.batch([
    env.DB.prepare("DELETE FROM bookings WHERE status IN ('odbijeno','otkazano','isteklo') AND COALESCE(decided_at, created_at) < ?1").bind(sad - 30 * 864e5),
    env.DB.prepare("DELETE FROM nights WHERE date < ?1").bind(dodaj(danas(), -370)),
    env.DB.prepare("DELETE FROM bookings WHERE departure < ?1").bind(dodaj(danas(), -365)),
    env.DB.prepare("DELETE FROM outbox WHERE created_at < ?1").bind(sad - 14 * 864e5),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?1").bind(sad),
    env.DB.prepare("DELETE FROM limits WHERE reset_at < ?1").bind(sad),
    env.DB.prepare("DELETE FROM external_nights WHERE date < ?1").bind(dodaj(danas(), -60)),
  ]);
  return { isteklo: n };
}
