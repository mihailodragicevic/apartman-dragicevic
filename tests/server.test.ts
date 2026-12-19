import { readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { api, kalendar } from "../server/api";
import { procitajIcal, proveriLink } from "../server/ical";
import type { Env } from "../server/osnova";
import { danas, dodaj, jeDatum, noci } from "../src/lib/datumi";

const S = "https://test.rs";
let gasi: () => Promise<void>, DB: D1Database, env: Env, poslato: { to: string[]; subject: string; html: string; text: string }[] = [], booking = "", bookingRadi = true, resendRadi = true, cekanja: Promise<unknown>[] = [];
const ctx = { waitUntil: (p: Promise<unknown>) => { cekanja.push(p); } };
const sve = async () => { while (cekanja.length) await Promise.all(cekanja.splice(0)); };
const ics = (...e: [string, string][]) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...e.flatMap(([a, b], i) => ["BEGIN:VEVENT", `UID:u${i}`, `DTSTART;VALUE=DATE:${a.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${b.replace(/-/g, "")}`, "SUMMARY:CLOSED - Not", " available", "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
const D = (n: number) => dodaj(danas(), n);
async function zovi(put: string, telo?: unknown, o: { ip?: string; kolac?: string; origin?: string | null; h?: Record<string, string> } = {}) {
  const r = await api(put, new Request(`${S}/api/${put}`, telo === undefined ? { headers: { cookie: o.kolac ?? "" } } : { method: "POST", body: typeof telo === "string" ? telo : JSON.stringify(telo), headers: { "content-type": "application/json", "cf-connecting-ip": o.ip ?? "1.1.1.1", cookie: o.kolac ?? "", ...(o.origin === null ? {} : { origin: o.origin ?? S }), ...o.h } }), env, ctx);
  await sve(); return { s: r.status, j: (await r.json()) as any, h: r.headers };
}
const gost = (x: object = {}) => ({ from: D(20), to: D(23), guests: 2, name: "Ana Anić", phone: "+381 60 111 222", email: "ana@primer.rs", lang: "sr", website: "", ...x });
const izPisma = (k: string, re: RegExp) => re.exec(poslato.find((p) => p.subject.includes(k))!.html)![1]!;
async function prijava() { await zovi("panel/link", { email: "DOMACIN@test.rs" }); const k = izPisma("Prijava", /#prijava=([\w-]+)/); const r = await zovi("panel/prijava", { kljuc: k }); return { kolac: r.h.get("set-cookie")!.split(";")[0]!, k, ceo: r.h.get("set-cookie")! }; }

beforeAll(async () => {
  const p = await getPlatformProxy<{ DB: D1Database }>({ configPath: "tests/wrangler.jsonc", persist: false }); DB = p.env.DB; gasi = p.dispose;
  for (const q of readFileSync("migrations/0001_pocetak.sql", "utf8").replace(/^--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean)) await DB.prepare(q).run();
});
afterAll(() => gasi?.());
beforeEach(async () => {
  for (const t of ["nights", "bookings", "external_nights", "calendars", "outbox", "sessions", "limits"]) await DB.prepare(`DELETE FROM ${t}`).run();
  env = { DB, SITE_URL: S, HOST_EMAIL: "domacin@test.rs", MAIL_FROM: "A <a@test.rs>", RESEND_API_KEY: "k", CRON_SECRET: "tajna", ICAL_TOKEN: "ical-token", SALT: "so" };
  poslato = []; booking = ics(); bookingRadi = resendRadi = true;
  vi.stubGlobal("fetch", async (u: string | URL, o?: RequestInit) => {
    const url = String(u);
    if (url.startsWith("https://api.resend.com")) { if (!resendRadi) return new Response("x", { status: 500 }); poslato.push(JSON.parse(String(o!.body))); return Response.json({ id: "1" }); }
    if (url.includes("booking.com")) return bookingRadi ? new Response(booking) : new Response("<html>", { status: 200 });
    if (url.includes("turnstile")) return Response.json({ success: JSON.parse(String(o!.body)).response === "dobar" });
    throw new Error("nedozvoljen zahtev " + url);
  });
});
const povezi = () => DB.prepare("INSERT INTO calendars (source, url) VALUES ('booking', 'https://ical.booking.com/v1/export?t=1')").run();

describe("rezervacija", () => {
  it("sačuva termin, zauzme noći i pošalje oba emaila", async () => {
    const r = await zovi("rezervacija", gost());
    expect(r.s).toBe(201); expect(r.j.termin).toMatchObject({ stanje: "ceka", cena: 15600, osoba: 2 });
    expect(r.j.termin.istice - r.j.termin.sada).toBeGreaterThan(43190000);
    expect((await zovi("termini")).j.zauzeto).toEqual([D(20), D(21), D(22)]);
    expect(poslato.map((p) => p.to[0]).sort()).toEqual(["ana@primer.rs", "domacin@test.rs"]);
    expect(poslato.find((p) => p.to[0] === "domacin@test.rs")!.subject).toContain("15.600 RSD");
    expect((await DB.prepare("SELECT html, recipient FROM outbox").all()).results.every((x: any) => x.html === "" && x.recipient === "")).toBe(true);
  });
  it("ne dozvoljava duplu rezervaciju, ni kad stignu istovremeno", async () => {
    const r = await Promise.all([1, 2, 3, 4].map((i) => zovi("rezervacija", gost({ email: `g${i}@x.rs`, phone: `06011122${i}`, from: D(20 + (i % 2)), to: D(24) }), { ip: `2.2.2.${i}` })));
    expect(r.filter((x) => x.s === 201)).toHaveLength(1); expect(r.filter((x) => x.s === 409)).toHaveLength(3);
    expect((await DB.prepare("SELECT COUNT(*) n FROM bookings").first<{ n: number }>())!.n).toBe(1);
  });
  it("dan odlaska je slobodan za sledećeg gosta", async () => {
    expect((await zovi("rezervacija", gost())).s).toBe(201);
    expect((await zovi("rezervacija", gost({ from: D(23), to: D(24), email: "b@x.rs", phone: "0601234567" }))).s).toBe(201);
  });
  it("odbija loše podatke", async () => {
    for (const x of [{ from: D(-1) }, { to: D(20) }, { to: D(60) }, { from: "2026-13-40" }, { guests: 5 }, { guests: "2" }, { guests: 1.5 }, { name: "A" }, { name: "Vidi http://x.rs" }, { email: "nije" }, { email: "a@b.rs\nBcc: c@d.rs" }, { phone: "abc" }, { website: "bot" }, { from: D(700), to: D(701) }]) expect((await zovi("rezervacija", gost(x), { ip: JSON.stringify(x) })).s, JSON.stringify(x)).toBe(400);
    expect(poslato).toHaveLength(0);
  });
  it("traži isto poreklo, JSON i razumnu veličinu", async () => {
    expect((await zovi("rezervacija", gost(), { origin: "https://zlo.rs" })).s).toBe(403); expect((await zovi("rezervacija", gost(), { origin: null })).s).toBe(403);
    expect((await zovi("rezervacija", gost(), { h: { "content-type": "text/plain" } })).s).toBe(415); expect((await zovi("rezervacija", "{", {})).s).toBe(400); expect((await zovi("rezervacija", gost({ name: "x".repeat(5000) }))).s).toBe(413);
  });
  it("ograničava broj pokušaja i broj termina po gostu", async () => {
    for (let i = 0; i < 2; i++) expect((await zovi("rezervacija", gost({ from: D(30 + i * 3), to: D(31 + i * 3) }), { ip: "3.3.3." + i })).s).toBe(201);
    expect((await zovi("rezervacija", gost({ from: D(50), to: D(51) }), { ip: "3.3.3.9" })).s).toBe(429);
    const s = []; for (let i = 0; i < 8; i++) s.push((await zovi("rezervacija", gost({ email: `z${i}@x.rs`, phone: "06099900" + i, from: D(60 + i), to: D(61 + i) }), { ip: "4.4.4.4" })).s);
    expect(s).toEqual([201, 201, 201, 201, 201, 201, 429, 429]);
  });
  it("bez ključa za email ne prima rezervacije", async () => { env.RESEND_API_KEY = undefined; expect(await zovi("rezervacija", gost())).toMatchObject({ s: 503, j: { greska: "ugaseno" } }); });
  it("proverava Turnstile kad je uključen", async () => { env.TURNSTILE_SECRET = "t"; expect((await zovi("rezervacija", gost())).s).toBe(403); expect((await zovi("rezervacija", gost({ provera: "los" }))).s).toBe(403); expect((await zovi("rezervacija", gost({ provera: "dobar" }))).s).toBe(201); });
  it("ubačeni HTML ne prolazi u email", async () => { await zovi("rezervacija", gost({ name: "Ana & Co \"x\"" })); expect(poslato.find((p) => p.to[0] === "domacin@test.rs")!.html).toContain("Ana &amp; Co &quot;x&quot;"); });
  it("gost vidi i otkazuje svoj termin, a tuđi ključ ne radi", async () => {
    const { j } = await zovi("rezervacija", gost()); const k = izPisma("Čuvamo", /#termin=([\w-]+)/); expect(k).toBe(j.kljuc);
    expect((await zovi("termin", { kljuc: k })).j.termin.stanje).toBe("ceka"); expect((await zovi("termin", { kljuc: "x".repeat(43) })).s).toBe(404);
    expect((await zovi("termin/otkazi", { kljuc: k })).j.termin.stanje).toBe("otkazano"); expect((await zovi("termini")).j.zauzeto).toEqual([]);
    expect(poslato.some((p) => p.subject.startsWith("Gost je otkazao"))).toBe(true);
  });
  it("posle 12 sati noći su slobodne i gost dobija email", async () => {
    const { j } = await zovi("rezervacija", gost()); await DB.prepare("UPDATE bookings SET expires_at = ?1").bind(Date.now() - 1).run();
    expect((await zovi("termini")).j.zauzeto).toEqual([]); expect((await zovi("termin", { kljuc: j.kljuc })).j.termin.stanje).toBe("isteklo");
    expect((await zovi("posao", {}, { h: { authorization: "Bearer tajna" } })).j.isteklo).toBe(1); expect(poslato.some((p) => p.subject.startsWith("Termin nije potvrđen na vreme"))).toBe(true);
    expect((await zovi("rezervacija", gost({ email: "n@x.rs", phone: "0611231234" }))).s).toBe(201);
  });
  it("email koji ne ode pokušava ponovo", async () => {
    resendRadi = false; await zovi("rezervacija", gost()); expect(poslato).toHaveLength(0); resendRadi = true;
    await DB.prepare("UPDATE outbox SET next_at = 0").run(); await zovi("posao", {}, { h: { authorization: "Bearer tajna" } }); expect(poslato).toHaveLength(2);
  });
});

describe("Booking kalendar", () => {
  it("noć zauzeta na Booking-u ne može da se rezerviše", async () => { await povezi(); booking = ics([D(21), D(22)]); expect((await zovi("rezervacija", gost())).s).toBe(409); expect((await zovi("termini")).j.zauzeto).toEqual([D(21)]); });
  it("ako Booking vrati grešku, stare noći ostaju zauzete", async () => {
    await povezi(); booking = ics([D(21), D(23)]); await zovi("posao", {}, { h: { authorization: "Bearer tajna" } }); bookingRadi = false; await DB.prepare("UPDATE calendars SET tried_at = 0").run(); await zovi("posao", {}, { h: { authorization: "Bearer tajna" } });
    expect((await zovi("termini")).j.zauzeto).toEqual([D(21), D(22)]);
  });
  it("čita i slaže prelomljene redove i preskače otkazane", () => {
    expect(procitajIcal("BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;VALUE=DATE:2027\n 0115\nDTEND:20270118T110000Z\nEND:VEVENT\nBEGIN:VEVENT\nSTATUS:CANCELLED\nDTSTART:20270201\nDTEND:20270203\nEND:VEVENT\nEND:VCALENDAR")).toEqual([{ od: "2027-01-15", do: "2027-01-18", uid: "2027-01-15" }]);
    expect(() => procitajIcal("<html>")).toThrow();
  });
  it("link sme da vodi samo na Booking ili Airbnb", () => {
    expect(proveriLink("booking", "https://ical.booking.com/v1/export?t=abc")).toContain("ical.booking.com");
    for (const u of ["http://ical.booking.com/x", "https://booking.com.zlo.rs/", "https://zlobooking.com/", "https://127.0.0.1/", "https://ical.booking.com:8080/", "https://a@ical.booking.com/", "ftp://booking.com", "", 5]) expect(() => proveriLink("booking", u), String(u)).toThrow();
  });
  it("naš kalendar ima samo potvrđene i zatvorene noći, bez podataka o gostu", async () => {
    await zovi("rezervacija", gost()); expect(await (await kalendar("ical-token.ics", env)).text()).not.toContain("VEVENT");
    await zovi("potvrda/odluka", { kljuc: izPisma("Potvrdite", /potvrda\/#([\w-]+)/), odluka: "da", zatvoreno: true });
    const t = await (await kalendar("ical-token.ics", env)).text(); expect(t).toContain("DTSTART;VALUE=DATE:" + D(20).replace(/-/g, "")); expect(t).toContain("DTEND;VALUE=DATE:" + D(23).replace(/-/g, "")); expect(t).not.toMatch(/Ana|primer|381/);
    expect((await kalendar("pogresan.ics", env)).status).toBe(404);
  });
});

describe("potvrda iz emaila", () => {
  it("potvrđuje tek kad su noći zatvorene na Booking-u, i to samo jednom", async () => {
    await povezi(); const { j } = await zovi("rezervacija", gost()); const k = izPisma("Potvrdite", /potvrda\/#([\w-]+)/);
    expect((await zovi("potvrda", { kljuc: k })).j).toMatchObject({ termin: { ime: "Ana Anić", stanje: "ceka" }, sukob: [] }); expect((await zovi("potvrda", { kljuc: j.kljuc })).s).toBe(404);
    expect((await zovi("potvrda/odluka", { kljuc: k, odluka: "da" })).s).toBe(400);
    booking = ics([D(20), D(23)]); // domaćin ih je upravo zatvorio
    expect((await zovi("potvrda/odluka", { kljuc: k, odluka: "da", zatvoreno: true })).j.termin.stanje).toBe("potvrdjeno"); expect((await zovi("potvrda/odluka", { kljuc: k, odluka: "ne" })).j.termin.stanje).toBe("potvrdjeno");
    expect(poslato.filter((p) => p.subject.startsWith("Potvrđeno"))).toHaveLength(1);
  });
  it("javlja ako je Booking u međuvremenu zauzeo noć", async () => { await povezi(); await zovi("rezervacija", gost()); booking = ics([D(21), D(22)]); await DB.prepare("UPDATE calendars SET tried_at = 0").run(); expect((await zovi("potvrda", { kljuc: izPisma("Potvrdite", /potvrda\/#([\w-]+)/) })).j.sukob).toEqual([{ dan: D(21), izvor: "booking" }]); });
  it("odbijanje oslobađa noći i javlja gostu", async () => { await zovi("rezervacija", gost({ lang: "en" })); await zovi("potvrda/odluka", { kljuc: izPisma("Potvrdite", /potvrda\/#([\w-]+)/), odluka: "ne" }); expect((await zovi("termini")).j.zauzeto).toEqual([]); expect(poslato.some((p) => p.subject.startsWith("We could not confirm"))).toBe(true); });
});

describe("panel", () => {
  it("ne pušta bez prijave", async () => { for (const p of ["stanje"]) expect((await zovi("panel/" + p)).s).toBe(401); for (const p of ["odluka", "otkazi", "dan", "osvezi", "kalendar", "odjava"]) expect((await zovi("panel/" + p, {})).s, p).toBe(401); expect((await zovi("panel/stanje", undefined, { kolac: "__Host-panel=" + "a".repeat(43) })).s).toBe(401); expect((await zovi("posao", {})).s).toBe(401); });
  it("link za prijavu ide samo domaćinu i radi jednom", async () => {
    expect((await zovi("panel/link", { email: "napadac@x.rs" })).j).toEqual({ ok: true }); expect(poslato).toHaveLength(0);
    const { kolac, k, ceo } = await prijava(); expect(ceo).toMatch(/HttpOnly; Secure; SameSite=Lax/); expect((await zovi("panel/stanje", undefined, { kolac })).s).toBe(200); expect((await zovi("panel/prijava", { kljuc: k })).s).toBe(403);
    await zovi("panel/odjava", {}, { kolac }); expect((await zovi("panel/stanje", undefined, { kolac })).s).toBe(401);
  });
  it("link za prijavu ne važi kao sesija", async () => { await zovi("panel/link", { email: "domacin@test.rs" }); expect((await zovi("panel/stanje", undefined, { kolac: "__Host-panel=" + izPisma("Prijava", /#prijava=([\w-]+)/) })).s).toBe(401); });
  it("potvrđuje, zatvara dane, otkazuje i povezuje kalendar", async () => {
    await zovi("rezervacija", gost()); const { kolac } = await prijava(), o = { kolac }; const s = (await zovi("panel/stanje", undefined, o)).j; expect(s.ceka).toHaveLength(1); expect(s.dani[D(20)]).toEqual({ k: "ceka", ko: "Ana" });
    booking = ics([D(21), D(22)]); const b = await zovi("panel/kalendar", { izvor: "booking", url: "https://ical.booking.com/v1/export?t=1" }, o); expect(b.j.ok).toBe(true); expect((await zovi("panel/kalendar", { izvor: "booking", url: "https://zlo.rs/" }, o)).s).toBe(400);
    expect((await zovi("panel/odluka", { id: s.ceka[0].id, odluka: "da" }, o))).toMatchObject({ s: 409, j: { sukob: [{ dan: D(21) }] } }); const p = await zovi("panel/odluka", { id: s.ceka[0].id, odluka: "da", ipak: true }, o); expect(p.j.status).toBe("potvrdjeno"); expect(p.j.stanje.boravci[0]).toMatchObject({ izvor: "sajt", name: "Ana Anić" });
    expect((await zovi("panel/dan", { dan: D(5), zatvoren: true }, o)).j.stanje.dani[D(5)]).toEqual({ k: "zatvoreno" }); expect((await zovi("termini")).j.zauzeto).toContain(D(5)); await zovi("panel/dan", { dan: D(5), zatvoren: false }, o); await zovi("panel/dan", { dan: D(20), zatvoren: false }, o); expect((await zovi("termini")).j.zauzeto).toEqual([D(20), D(21), D(22)]);
    await zovi("panel/otkazi", { id: s.ceka[0].id }, o); expect((await zovi("termini")).j.zauzeto).toEqual([D(21)]); expect(poslato.some((x) => x.subject.startsWith("Termin je otkazan"))).toBe(true);
    expect((await zovi("panel/kalendar", { izvor: "booking", url: "" }, o)).j.stanje.kalendari).toEqual({}); expect((await zovi("termini")).j.zauzeto).toEqual([]);
  });
  it("ne otkriva link Booking kalendara", async () => { await povezi(); const { kolac } = await prijava(); expect(JSON.stringify((await zovi("panel/stanje", undefined, { kolac })).j)).not.toContain("ical.booking.com"); });
});

describe("ostalo", () => {
  it("nepoznate adrese i metodi", async () => { expect((await zovi("nema", {})).s).toBe(404); expect((await zovi("rezervacija")).s).toBe(405); expect((await zovi("termini", {})).s).toBe(405); });
  it("briše stare lične podatke", async () => { await zovi("rezervacija", gost()); await DB.prepare("DELETE FROM nights").run(); await DB.prepare("UPDATE bookings SET status = 'odbijeno', decided_at = ?1").bind(Date.now() - 31 * 864e5).run(); await zovi("posao", {}, { h: { authorization: "Bearer tajna" } }); expect(await DB.prepare("SELECT 1 FROM bookings").first()).toBeNull(); });
  it("datumi preko letnjeg računanja i prestupne godine", () => { expect(noci("2027-03-27", "2027-03-30")).toEqual(["2027-03-27", "2027-03-28", "2027-03-29"]); expect(noci("2028-02-28", "2028-03-01")).toHaveLength(2); expect(jeDatum("2027-02-29")).toBe(false); });
});
