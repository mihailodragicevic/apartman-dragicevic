import { dan, dodaj, uNedelji } from "../lib/datumi";
import { el, id, jos, kratko, L, nociT, prozori, raspon, zovi } from "./domacin";

type Zahtev = { id: string; arrival: string; departure: string; guests: number; price: number; name: string; phone: string; email: string; expires_at: number };
type Boravak = Partial<Zahtev> & { arrival: string; departure: string; izvor: string };
type Stanje = { danas: string; sada: number; dani: Record<string, { k: string; ko?: string }>; ceka: Zahtev[]; boravci: Boravak[]; kalendari: Record<string, { ok: number | null; greska: boolean }>; nasKalendar: string | null; neposlato: number; radi: boolean };
let S: Stanje, mesec = 0, pomak = 0; const reseno = new Map<string, { z: Zahtev; t: string; ok: boolean }>();
const IME: Record<string, string> = { booking: "Booking", airbnb: "Airbnb", sajt: "Sajt" };

function pokazi(sta: "ulaz" | "tabla") { id("ulaz").hidden = sta !== "ulaz"; id("tabla").hidden = id("alat").hidden = sta !== "tabla"; }
const javi = (t: string) => { const p = id("upozorenje"); p.hidden = !t; p.textContent = t; };
async function radi(put: string, telo: object) {
  const r = await zovi("panel/" + put, telo);
  if (r.s === 401) { pokazi("ulaz"); return r; } if (r.j.stanje) primi(r.j.stanje); else if (r.s !== 409 && r.s >= 400 || r.s === 0) javi(r.s === 429 ? "Previše pokušaja. Sačekajte malo." : "Nije uspelo. Proverite internet i pokušajte ponovo."); return r;
}
function primi(s: Stanje) { S = s; pomak = s.sada - Date.now(); crtaj(); pokazi("tabla"); }
const pre = (t: number | null) => { if (!t) return "nije povezan"; const m = Math.max(0, Math.round((S.sada - t) / 6e4)); return m < 1 ? "upravo sada" : m < 60 ? `pre ${m} min` : m < 1440 ? `pre ${Math.floor(m / 60)} h` : `pre ${Math.floor(m / 1440)} d`; };

function crtaj() {
  javi(!S.radi ? "Slanje emailova još nije uključeno, pa sajt trenutno ne prima rezervacije." : S.neposlato ? `Emailovi koji nisu otišli: ${S.neposlato}. Proverite ih na Resend-u.` : "");
  const K = S.kalendari; id("syB").textContent = `Booking: ${K.booking?.greska ? "ne radi" : pre(K.booking?.ok ?? null)}`; id("syA").textContent = `Airbnb: ${K.airbnb?.greska ? "ne radi" : pre(K.airbnb?.ok ?? null)}`;
  // kalendar
  const a = dan(S.danas), prvi = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + mesec, 1)).toISOString().slice(0, 10), m = dan(prvi).getUTCMonth(); id("pMesec").textContent = `${L.m[m]} ${dan(prvi).getUTCFullYear()}`;
  id<HTMLButtonElement>("pPre").disabled = mesec === 0; id<HTMLButtonElement>("pSle").disabled = mesec >= 17; const g = id("pDani"); g.replaceChildren();
  for (let i = 0; i < uNedelji(prvi); i++) g.append(el("span"));
  for (let d = prvi; dan(d).getUTCMonth() === m; d = dodaj(d, 1)) {
    const x = S.dani[d], prosao = d < S.danas, sme = !prosao && (!x || x.k === "zatvoreno"), natpis = x ? (x.ko ?? (x.k === "zatvoreno" ? "zatvoreno" : IME[x.k]!)) : "", opis = prosao && !x ? "prošlo" : x ? { ceka: "čeka potvrdu, ", sajt: "sajt, " }[x.k as "ceka" | "sajt"] ?? "" : "slobodno";
    g.append(el("button", { class: ["c", x?.k ?? "", prosao && !x ? "prosao" : ""].filter(Boolean).join(" "), type: "button", disabled: !sme, "aria-label": `${L.full(d)}, ${opis}${natpis}`, click: () => void radi("dan", { dan: d, zatvoren: x?.k !== "zatvoreno" }) }, el("span", {}, String(dan(d).getUTCDate())), el("span", {}, natpis)));
  }
  // zahtevi
  const z = id("pZahtevi"); z.replaceChildren(...[...reseno.values()].map(({ z: r, t, ok }) => el("article", { class: ok ? "ok" : "ne" }, glava(r), el("p", { class: "k" }, `${raspon(r.arrival, r.departure)}, ${nociT(r.arrival, r.departure)}`), el("p", { role: "status" }, el("b", {}, t)))), ...S.ceka.map(zahtev));
  id("pCeka").textContent = S.ceka.length ? `Čeka potvrdu: ${S.ceka.length}` : "Ništa ne čeka";
  // boravci
  id("pBoravci").replaceChildren(...S.boravci.map((b) => el("tr", {}, el("th", { scope: "row" }, kratko(b.arrival)), el("td", {}, kratko(b.departure)), el("td", {}, b.name ?? IME[b.izvor]!), el("td", {}, b.phone ? el("a", { href: "tel:" + b.phone.replace(/[^\d+]/g, "") }, b.phone) : ""), el("td", {}, b.guests ? String(b.guests) : ""), el("td", {}, IME[b.izvor]!), el("td", {}, b.price ? `${L.num(b.price)} RSD` : `na ${IME[b.izvor]}-u`), el("td", {}, b.id ? otkazi(b.id) : "")))); id("pNema").hidden = !!S.boravci.length; id("pNema").previousElementSibling!.toggleAttribute("hidden", !S.boravci.length);
  // kalendari
  document.querySelectorAll<HTMLFormElement>("[data-kal]").forEach((f) => { const k = K[f.dataset.kal!], p = f.querySelector("p")!; f.querySelector<HTMLElement>("[data-ukloni]")!.hidden = !k; p.textContent = !k ? p.dataset.opis! : k.greska ? "Povezano, ali poslednje čitanje nije uspelo. Ako potraje, nalepite novi link." : `Povezano, pročitano ${pre(k.ok)}.`; });
  id<HTMLInputElement>("nas").value = S.nasKalendar ?? "";
}
const glava = (r: Zahtev) => el("div", { class: "g" }, el("span", {}, `${r.name}, ${L.g(r.guests)}`), el("span", {}, `${L.num(r.price)} RSD`));
const otkazi = (i: string) => { let s = false; const b = el("button", { class: "linkb", type: "button", click: () => { if (!s) { s = true; b.textContent = "Da, otkažite"; return; } void radi("otkazi", { id: i }); } }, "Otkažite"); return b; };
function zahtev(r: Zahtev) {
  const o = Math.max(0, r.expires_at - Date.now() - pomak), w = el("div", { class: "pr12", "aria-hidden": "true" }, ...Array.from({ length: 12 }, () => el("span", {}, el("i")))); prozori(w, Math.ceil(o / 36e5));
  const por = el("p", { class: "opo", role: "alert", hidden: true }); let ipak = false, sig = false;
  const odluka = async (d: "da" | "ne", b: HTMLElement) => {
    b.setAttribute("aria-busy", "true"); reseno.set(r.id, { z: r, t: d === "da" ? "Potvrđeno. Gost je dobio email. Zatvorite ove noći i na Booking-u." : "Odbijeno. Noći su ponovo slobodne.", ok: d === "da" });
    const x = await radi("odluka", { id: r.id, odluka: d, ipak }); b.removeAttribute("aria-busy"); if (x.s === 200 && x.j.status === (d === "da" ? "potvrdjeno" : "odbijeno")) return; reseno.delete(r.id);
    if (x.s === 409) { ipak = true; por.hidden = false; por.textContent = `Na drugom kalendaru je zauzeto: ${(x.j.sukob as { dan: string }[]).map((y) => kratko(y.dan)).join(", ")}. Ako ste te noći sami zatvorili, kliknite još jednom na „Potvrdite”.`; } else if (x.s === 200) crtaj();
  };
  const da = el("button", { class: "btn", type: "button", click: () => void odluka("da", da) }, "Potvrdite"), ne = el("button", { class: "obr", type: "button", click: () => { if (!sig) { sig = true; ne.textContent = "Sigurno?"; return; } void odluka("ne", ne); } }, "Odbijte");
  return el("article", { class: "mas" }, glava(r), el("p", { class: "k" }, `${raspon(r.arrival, r.departure)}, ${nociT(r.arrival, r.departure)}`, el("br"), el("a", { href: "tel:" + r.phone.replace(/[^\d+]/g, "") }, r.phone)), w, el("p", { class: "o" }, jos(o)), por, el("div", { class: "d" }, da, ne));
}

id("pPre").addEventListener("click", () => { mesec--; crtaj(); }); id("pSle").addEventListener("click", () => { mesec++; crtaj(); });
id("osvezi").addEventListener("click", async (e) => { const b = e.currentTarget as HTMLElement; b.setAttribute("aria-busy", "true"); await radi("osvezi", {}); b.removeAttribute("aria-busy"); });
id("odjava").addEventListener("click", async () => { await zovi("panel/odjava", {}); location.reload(); });
id("kopiraj").addEventListener("click", async (e) => { const n = id<HTMLInputElement>("nas"); n.select(); try { await navigator.clipboard.writeText(n.value); (e.target as HTMLElement).textContent = "Kopirano"; } catch { /* ostaje označeno */ } });
document.querySelectorAll<HTMLFormElement>("[data-kal]").forEach((f) => {
  const u = f.querySelector("input")!, salji = async (url: string) => { const r = await radi("kalendar", { izvor: f.dataset.kal, url }); const p = f.querySelector("p")!; if (r.s === 400) { javi(""); p.textContent = `To nije ${IME[f.dataset.kal!]} link. Treba da počinje sa https:// i da vodi na ${IME[f.dataset.kal!]}.`; } else if (r.s === 200) u.value = ""; };
  f.addEventListener("submit", (e) => { e.preventDefault(); if (u.value.trim()) void salji(u.value.trim()); }); f.querySelector("[data-ukloni]")!.addEventListener("click", () => void salji(""));
});
id("ulazForma").addEventListener("submit", async (e) => {
  e.preventDefault(); const { s } = await zovi("panel/link", { email: id<HTMLInputElement>("uEmail").value }), p = id("ulazPoruka"); p.hidden = false;
  p.textContent = s === 200 ? "Ako je to email apartmana, link je poslat. Važi 15 minuta. Pogledajte i Spam." : s === 429 ? "Previše pokušaja. Probajte ponovo za sat vremena." : s === 503 ? "Slanje emailova još nije uključeno na sajtu." : "Nije uspelo. Proverite internet i pokušajte ponovo.";
});

const ucitaj = async () => { const { s, j } = await zovi("panel/stanje"); if (s === 200) primi(j); else if (s === 401) pokazi("ulaz"); return s; };
(async () => {
  const k = /^#prijava=([\w-]+)$/.exec(location.hash)?.[1];
  if (k) { history.replaceState(null, "", "/panel/"); const { s } = await zovi("panel/prijava", { kljuc: k }); if (s !== 200) { pokazi("ulaz"); const p = id("ulazPoruka"); p.hidden = false; p.textContent = "Ovaj link je istekao ili je već iskorišćen. Zatražite novi."; return; } }
  const s = await ucitaj(); if (s !== 200 && s !== 401) { pokazi("tabla"); id("tabla").replaceChildren(el("p", { class: "opo" }, "Nema veze sa sajtom. Osvežite stranu.")); }
  setInterval(() => { if (!document.hidden && !id("tabla").hidden && !document.querySelector("[aria-busy=true]") && !id("kalendari").contains(document.activeElement)) void ucitaj(); }, 60000);
})();
