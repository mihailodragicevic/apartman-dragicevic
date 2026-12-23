import { jezici } from "../src/lib/jezik";
import { brojNoci, dan } from "../src/lib/datumi";
import { CENA, MAPA, TELEFON_PRIKAZ } from "../src/lib/ponuda";
import type { Lang } from "../src/lib/copy";
import type { Env } from "./osnova";

export interface Rezervacija {
  id: string; status: "ceka" | "potvrdjeno" | "odbijeno" | "otkazano" | "isteklo"; arrival: string; departure: string; guests: number; price: number;
  name: string; phone: string; email: string; lang: Lang; created_at: number; expires_at: number; decided_at: number | null;
}
export interface Pismo { to: string; subject: string; html: string; text: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const jedanRed = (s: string) => s.replace(/[\s\u00a0]+/g, " ").trim();
const F = "font-family:'Bricolage Grotesque','Segoe UI',Arial,sans-serif";
export const doKad = (t: number, lang: Lang) => {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade" }).format(t), v = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Belgrade", hour: "2-digit", minute: "2-digit" }).format(t);
  return jezici[lang].date(d) + jezici[lang].at + v;
};
/** "15. do 18. januar", "30. januar do 2. februar" */
export const raspon = (a: string, b: string, lang: Lang = "sr") => {
  const L = jezici[lang], x = dan(a), y = dan(b), isti = x.getUTCMonth() === y.getUTCMonth();
  return lang === "sr" ? `${x.getUTCDate()}.${isti ? "" : " " + L.m[x.getUTCMonth()]} do ${y.getUTCDate()}. ${L.m[y.getUTCMonth()]}` : `${x.getUTCDate()}${isti ? "" : " " + L.m[x.getUTCMonth()]} to ${y.getUTCDate()} ${L.m[y.getUTCMonth()]}`;
};

interface Deo { lang: Lang; to: string; subject: string; upaljeno: number; natpis: string; naslov: string; uvod: string; redovi: [string, string, string?][]; dugme?: [string, string]; drugo?: [string, string]; kraj: string }
function pismo(env: Env, d: Deo): Pismo {
  const prozori = Array.from({ length: 12 }, (_, i) => `<td width="8%" style="padding:0 3px"><div style="height:30px;line-height:30px;font-size:0;border-radius:999px;background:${i < d.upaljeno ? "#EC8037" : "#E6D5BB"}">&nbsp;</div></td>`).join("");
  const red = ([a, b, href]: [string, string, string?]) => `<tr><td style="${F};width:32%;padding:12px 12px 12px 0;border-top:1px solid #E6D5BB;font-size:17px;line-height:1.4;color:#6B5241;vertical-align:top">${esc(a)}</td><td style="${F};padding:12px 0;border-top:1px solid #E6D5BB;font-size:17px;line-height:1.4;font-weight:600;color:#3B2A1E;vertical-align:top">${href ? `<a href="${esc(href)}" style="color:#3B2A1E">${esc(b)}</a>` : esc(b)}</td></tr>`;
  const html = `<!doctype html><html lang="${d.lang === "sr" ? "sr-Latn" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(d.subject)}</title></head>
<body style="margin:0;padding:0;background:#F1E6D4"><div style="display:none;max-height:0;overflow:hidden">${esc(d.uvod)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F1E6D4"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#FBF6EE;border-radius:28px">
<tr><td style="padding:26px 28px 6px"><img src="${env.SITE_URL}/email/logo.png" alt="Apartman Dragićević" width="112" height="78" style="display:block;border:0;color:#3B2A1E;${F};font-size:18px;margin:0 0 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${prozori}</tr></table><p style="${F};margin:14px 0 0;font-size:17px;line-height:1.4;font-weight:600;color:#6B5241">${esc(d.natpis)}</p></td></tr>
<tr><td style="padding:30px 28px 34px"><h1 style="${F};margin:0;font-size:32px;line-height:1.1;font-weight:700;letter-spacing:-.5px;color:#3B2A1E">${esc(d.naslov)}</h1><p style="${F};margin:16px 0 24px;font-size:18px;line-height:1.5;color:#3B2A1E">${esc(d.uvod)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${d.redovi.map(red).join("")}</table>
${d.dugme ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px"><tr><td align="center" bgcolor="#EC8037" style="background:#EC8037;border-radius:999px"><a href="${esc(d.dugme[1])}" style="${F};display:block;padding:20px 12px;font-size:20px;font-weight:700;color:#3B2A1E;text-decoration:none">${esc(d.dugme[0])}</a></td></tr></table>` : ""}
${d.drugo ? `<p style="${F};margin:18px 0 0;text-align:center;font-size:17px"><a href="${esc(d.drugo[1])}" style="color:#3B2A1E;font-weight:600">${esc(d.drugo[0])}</a></p>` : ""}
<p style="${F};margin:24px 0 0;font-size:16px;line-height:1.5;color:#6B5241">${esc(d.kraj)}</p></td></tr></table></td></tr></table></body></html>`;
  const text = [d.naslov, "", d.uvod, "", ...d.redovi.map(([a, b]) => `${a}: ${b}`), "", ...(d.dugme ? [`${d.dugme[0]}: ${d.dugme[1]}`] : []), ...(d.drugo ? [`${d.drugo[0]}: ${d.drugo[1]}`] : []), "", d.kraj, "", `Apartman Dragićević, Pavla Orlovića 11, 15350 Bogatić, ${TELEFON_PRIKAZ}`].join("\n").replace(/\u00a0/g, " ");
  return { to: d.to, subject: jedanRed(d.subject), html, text };
}

const osnovno = (r: Rezervacija, lang: Lang): [string, string][] => {
  const L = jezici[lang], n = brojNoci(r.arrival, r.departure), y = (d: string) => `${L.date(d)} ${d.slice(0, 4)}`;
  return lang === "sr"
    ? [["Dolazak", `${y(r.arrival)}, od 14 h`], ["Odlazak", `${y(r.departure)}, do 11 h`], ["Gosti", L.g(r.guests)], ["Cena", `${L.n(n)} × ${L.num(CENA[r.guests]!)} = ${L.num(r.price)} RSD`]]
    : [["Arrival", `${y(r.arrival)}, from 2 pm`], ["Departure", `${y(r.departure)}, by 11 am`], ["Guests", L.g(r.guests)], ["Price", `${L.n(n)} × ${L.num(CENA[r.guests]!)} = RSD ${L.num(r.price)}`]];
};
const ime = (r: Rezervacija) => r.name.split(/\s+/)[0]!;
const stranaGosta = (env: Env, r: Rezervacija, k: string) => `${env.SITE_URL}${r.lang === "sr" ? "/" : "/en/"}#termin=${k}`;

export const pisma = {
  domacinuNovi: (env: Env, r: Rezervacija, k: string, procitano: string) => pismo(env, {
    lang: "sr", to: env.HOST_EMAIL, subject: `Potvrdite termin: ${raspon(r.arrival, r.departure)}, ${jezici.sr.g(r.guests)}, ${jezici.sr.num(r.price)} RSD`, upaljeno: 12, natpis: `Odgovorite do: ${doKad(r.expires_at, "sr")}`,
    naslov: "Novi termin čeka vašu potvrdu", uvod: `${r.name} želi da rezerviše ${jezici.sr.n(brojNoci(r.arrival, r.departure))}. Čuvamo ih 12 sati i za to vreme niko drugi ne može da ih uzme na sajtu.`,
    redovi: [...osnovno(r, "sr"), ["Gost", r.name], ["Telefon", r.phone, "tel:" + r.phone.replace(/[^\d+]/g, "")], ["Email", r.email, "mailto:" + r.email]],
    dugme: ["Potvrdite termin", `${env.SITE_URL}/potvrda/#${k}`], drugo: ["Odbijte termin", `${env.SITE_URL}/potvrda/#${k}`], kraj: `${procitano} Ako ne odgovorite na vreme, termin se sam oslobađa.` }),
  gostuCuvamo: (env: Env, r: Rezervacija, k: string) => pismo(env, r.lang === "sr" ? {
    lang: "sr", to: r.email, subject: "Čuvamo vam termin u Apartmanu Dragićević", upaljeno: 12, natpis: `Sačuvano do: ${doKad(r.expires_at, "sr")}`, naslov: "Vaše noći su sačuvane", uvod: `${ime(r)}, čim potvrdimo termin, stiže vam novi email. Do tada ne treba ništa da radite i ne plaćate ništa.`, redovi: osnovno(r, "sr"),
    dugme: ["Pogledajte svoj termin", stranaGosta(env, r, k)], kraj: `Termin možete da otkažete na istoj strani. Za pitanja pozovite ${TELEFON_PRIKAZ} ili nam pišite na WhatsApp.` } : {
    lang: "en", to: r.email, subject: "We are holding your nights at Apartman Dragićević", upaljeno: 12, natpis: `On hold until: ${doKad(r.expires_at, "en")}`, naslov: "Your nights are on hold", uvod: `${ime(r)}, you get another email as soon as we confirm. There is nothing to do until then and you pay nothing.`, redovi: osnovno(r, "en"),
    dugme: ["See your booking", stranaGosta(env, r, k)], kraj: `You can cancel on the same page. Questions? Call ${TELEFON_PRIKAZ} or message us on WhatsApp.` }),
  gostuPotvrdjeno: (env: Env, r: Rezervacija) => pismo(env, r.lang === "sr" ? {
    lang: "sr", to: r.email, subject: `Potvrđeno: ${raspon(r.arrival, r.departure)} u Bogatiću`, upaljeno: 12, natpis: "Vaš termin je potvrđen.", naslov: "Vidimo se u Bogatiću", uvod: `${ime(r)}, apartman je vaš od ${raspon(r.arrival, r.departure)}. Peškiri, posteljina, higijenski set i kafa vas čekaju, vi ponesite samo garderobu.`,
    redovi: [...osnovno(r, "sr"), ["Plaćanje", "po dolasku"], ["Adresa", "Pavla Orlovića 11, 15350 Bogatić, ulaz iz dvorišta, parking ispred"]], dugme: ["Otvorite mapu", MAPA], kraj: `Dolazite kasno ili vam se promenio plan? Pozovite ${TELEFON_PRIKAZ}.` } : {
    lang: "en", to: r.email, subject: `Confirmed: ${raspon(r.arrival, r.departure, "en")} in Bogatić`, upaljeno: 12, natpis: "Your stay is confirmed.", naslov: "See you in Bogatić", uvod: `${ime(r)}, the apartment is yours from ${raspon(r.arrival, r.departure, "en")}. Towels, bed linen, toiletries and coffee are waiting, just bring your clothes.`,
    redovi: [...osnovno(r, "en"), ["Payment", "on arrival"], ["Address", "Pavla Orlovića 11, 15350 Bogatić, entrance from the yard, parking in front"]], dugme: ["Open the map", MAPA], kraj: `Arriving late or changed your plans? Call ${TELEFON_PRIKAZ}.` }),
  gostuNije: (env: Env, r: Rezervacija, zasto: "odbijeno" | "isteklo" | "otkazano") => {
    const sr = { odbijeno: ["Termin nije potvrđen", "nažalost, te noći ne možemo da potvrdimo. Ne plaćate ništa."], isteklo: ["Termin nije potvrđen na vreme", "nismo stigli da potvrdimo termin za 12 sati, pa su noći ponovo slobodne. Ne plaćate ništa."], otkazano: ["Termin je otkazan", "vaš termin u Apartmanu Dragićević je otkazan."] }[zasto];
    const en = { odbijeno: ["We could not confirm your nights", "unfortunately we cannot confirm those nights. You pay nothing."], isteklo: ["We did not confirm in time", "we did not confirm within 12 hours, so the nights are free again. You pay nothing."], otkazano: ["Your stay is cancelled", "your stay at Apartman Dragićević is cancelled."] }[zasto];
    const [naslov, tekst] = (r.lang === "sr" ? sr : en) as [string, string], sajt = env.SITE_URL + (r.lang === "sr" ? "/" : "/en/");
    return pismo(env, { lang: r.lang, to: r.email, subject: `${naslov}: ${raspon(r.arrival, r.departure, r.lang)}`, upaljeno: 0, natpis: raspon(r.arrival, r.departure, r.lang), naslov, uvod: `${ime(r)}, ${tekst}`, redovi: osnovno(r, r.lang), dugme: r.lang === "sr" ? ["Izaberite druge noći", sajt] : ["Pick other nights", sajt], kraj: r.lang === "sr" ? `Najbrže ćemo se dogovoriti telefonom: ${TELEFON_PRIKAZ}.` : `The quickest way is to call us: ${TELEFON_PRIKAZ}.` });
  },
  domacinuOtkazano: (env: Env, r: Rezervacija) => pismo(env, {
    lang: "sr", to: env.HOST_EMAIL, subject: `Gost je otkazao: ${raspon(r.arrival, r.departure)}`, upaljeno: 0, natpis: "Noći su ponovo slobodne na sajtu.", naslov: "Gost je otkazao termin", uvod: `${r.name} ne čeka više potvrdu za ove noći. Ako ste ih već zatvorili na Booking-u, otvorite ih ponovo.`, redovi: [...osnovno(r, "sr"), ["Telefon", r.phone, "tel:" + r.phone.replace(/[^\d+]/g, "")]], dugme: ["Sve rezervacije", `${env.SITE_URL}/panel/`], kraj: "Ne treba ništa da radite na sajtu." }),
  prijava: (env: Env, k: string) => pismo(env, {
    lang: "sr", to: env.HOST_EMAIL, subject: "Prijava u panel sa rezervacijama", upaljeno: 12, natpis: "Link važi 15 minuta i radi samo jednom.", naslov: "Prijavite se u panel", uvod: "Kliknite na dugme da otvorite rezervacije. Na tom uređaju ostajete prijavljeni 60 dana.", redovi: [], dugme: ["Otvorite panel", `${env.SITE_URL}/panel/#prijava=${k}`], kraj: "Ako niste vi tražili prijavu, samo obrišite ovaj email. Bez njega niko ne može da uđe u panel." }),
  kalendarNeRadi: (env: Env, izvor: string, od: string) => pismo(env, {
    lang: "sr", to: env.HOST_EMAIL, subject: `Sajt ne može da pročita ${izvor} kalendar`, upaljeno: 0, natpis: `Poslednje čitanje: ${od}`, naslov: `${izvor} kalendar nije osvežen`, uvod: `Sajt već jedan dan ne uspeva da pročita ${izvor} kalendar. Dok se to ne reši, pre svake potvrde sami proverite da li su noći tamo slobodne.`, redovi: [], dugme: ["Otvorite panel", `${env.SITE_URL}/panel/`], kraj: `Najčešće pomaže da na ${izvor}-u napravite novi link za kalendar i upišete ga u panel, u deo Kalendari.` }),
};

export const uRed = (env: Env, p: Pismo): D1PreparedStatement => env.DB.prepare("INSERT INTO outbox (id, recipient, subject, html, body, next_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)").bind(crypto.randomUUID(), p.to, p.subject, p.html, p.text, Date.now());

/** Šalje sve što čeka. Neuspelo pokušava ponovo, sve ređe, najviše 8 puta. Posle slanja briše sadržaj. */
export async function posaljiRed(env: Env): Promise<void> {
  if (!env.RESEND_API_KEY) return;
  const sad = Date.now();
  const r = await env.DB.prepare("UPDATE outbox SET tries = tries + 1, next_at = ?1 + 60000 * (1 << tries) WHERE id IN (SELECT id FROM outbox WHERE status = 'ceka' AND next_at <= ?1 ORDER BY created_at LIMIT 8) RETURNING id, recipient, subject, html, body, tries").bind(sad).all<{ id: string; recipient: string; subject: string; html: string; body: string; tries: number }>();
  for (const m of r.results) {
    let greska = "";
    try {
      const o = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(10000), headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": m.id }, body: JSON.stringify({ from: env.MAIL_FROM, to: [m.recipient], reply_to: env.HOST_EMAIL, subject: m.subject, html: m.html, text: m.body }) });
      if (!o.ok) greska = `${o.status} ${(await o.text()).slice(0, 180)}`;
    } catch (e) { greska = String((e as Error).message ?? e).slice(0, 180); }
    await env.DB.prepare(greska ? "UPDATE outbox SET error = ?2, status = CASE WHEN tries >= 8 THEN 'greska' ELSE status END WHERE id = ?1" : "UPDATE outbox SET status = 'poslato', html = '', body = '', recipient = '', error = NULLIF(?2, '') WHERE id = ?1").bind(m.id, greska).run();
  }
}
