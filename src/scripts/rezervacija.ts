import type { Lang } from "../lib/copy";
import { CENA, CUVANJE_SATI, MAPA, MESECI_UNAPRED, NAJVISE_NOCI, TELEFON, TURNSTILE } from "../lib/ponuda";
import { brojNoci, dan, danas, dodaj, noci, uNedelji } from "../lib/datumi";
import { jezici, type Stanje } from "../lib/jezik";

type Termin = { stanje: Stanje; od: string; do: string; osoba: number; cena: number; email: string; istice: number; sada: number };
type Veza = { doElementa: (e: Element, razmak?: number) => void; promena: () => void };
declare global { interface Window { turnstile?: { render: (e: HTMLElement, o: object) => string; reset: (id: string) => void } } }

const KLJUC = "apartman-termin";
const id = <T extends HTMLElement = HTMLElement>(s: string) => document.getElementById(s) as T;

export function zapocniRezervaciju({ doElementa, promena }: Veza) {
  const lang: Lang = document.documentElement.lang === "en" ? "en" : "sr";
  const L = jezici[lang];
  const dani = id("dani"), forma = id<HTMLFormElement>("forma"), polja = id("polja"), prazno = id("prazno"), kartica = id("stanje"), poruka = id("poruka"), posalji = id<HTMLButtonElement>("posalji"), natpis = posalji.textContent!;
  const pre = id<HTMLButtonElement>("mPre"), sle = id<HTMLButtonElement>("mSle");
  const dnes = danas();
  let zauzeto = new Set<string>(), mesec = 0, od = "", doo = "", nad = "", kursor = "", osoba = 2, prikazano = CENA[2]!, rafC = 0, saljemo = false, probano = false, obavest = "", greskaUcitavanja = false;
  let termin: Termin | null = null, kljuc = "", pomak = 0, sat = 0, sigurno = false, provera = "", proveraId = "";

  const slobodno = (d: string) => d >= dnes && !zauzeto.has(d);
  const prolazi = (a: string, b: string) => noci(a, b).every(slobodno);
  const n = () => (od && doo ? brojNoci(od, doo) : 0);
  const pomeraj = (d: string) => (dan(d).getUTCFullYear() - dan(dnes).getUTCFullYear()) * 12 + dan(d).getUTCMonth() - dan(dnes).getUTCMonth();
  const bira = () => !termin;
  const iskljucen = (d: string) => d < dnes || (!slobodno(d) && !(bira() && od && !doo && d > od && prolazi(od, d)));

  /* ---------- kalendar ---------- */
  const celije = Array.from({ length: 42 }, (_, i) => {
    const b = document.createElement("button"); b.type = "button"; b.style.setProperty("--d", ((i * 37) % 42) * 22 + "ms");
    b.append(document.createElement("span"), document.createElement("span")); (b.lastChild as HTMLElement).className = "cl"; return b;
  });
  dani.replaceChildren(...celije);

  function crtaj() {
    const a = dan(dnes), prvi = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + mesec, 1)), m = prvi.getUTCMonth();
    const od0 = mesec ? prvi.toISOString().slice(0, 10) : dnes, start = dodaj(od0, -uNedelji(od0));
    const kraj = doo || (od && nad > od && prolazi(od, nad) ? nad : "");
    const svi = celije.map((_, i) => dodaj(start, i)), mes = (d: string) => dan(d).getUTCMonth();
    const tab = [kursor, od].find((d) => d && svi.includes(d) && !iskljucen(d)) || svi.find((d) => mes(d) === m && !iskljucen(d)) || svi.find((d) => !iskljucen(d));
    const zadnji = mes(svi[41]!);
    id("mesec").textContent = mesec || zadnji === m ? `${L.m[m]} ${prvi.getUTCFullYear()}` : L.m[m] + L.and + L.m[zadnji];
    const gotovo = !!termin && termin.stanje !== "ceka" && termin.stanje !== "potvrdjeno";
    svi.forEach((d, i) => {
      const b = celije[i]!, prosao = d < dnes, zauzet = !prosao && !slobodno(d) && !(termin && !gotovo && d >= od && d < doo), A = !gotovo && d === od, B = !gotovo && d === kraj;
      const upaljen = !gotovo && (A || !!(od && kraj && d > od && d < kraj)), drugi = mesec > 0 && mes(d) !== m;
      b.className = ["cell", "n" + ((i * 29) % 5), prosao ? "prosao" : upaljen ? "upaljen" : zauzet ? "zauzet" : drugi ? "drugi" : "", B ? "kraj" : "", upaljen && termin?.stanje === "ceka" ? "cuva" : ""].filter(Boolean).join(" ");
      b.dataset.d = d; b.disabled = iskljucen(d) || !bira(); b.tabIndex = d === tab ? 0 : -1;
      b.setAttribute("aria-pressed", String(A || (B && !!doo)));
      b.setAttribute("aria-label", `${L.full(d)}, ${A ? L.arr : B && doo ? L.dep : prosao ? L.past : zauzet ? L.occ : L.fre}`);
      const broj = dan(d).getUTCDate(); b.firstChild!.textContent = broj + (broj === 1 || i === 0 ? L.dot + L.ms[mes(d)] : "");
      b.lastChild!.textContent = A ? L.cell[0]! : B ? L.cell[1]! : "";
    });
    pre.disabled = mesec === 0; sle.disabled = mesec >= MESECI_UNAPRED - 1;
  }
  const izaberi = (d: string) => {
    if (!bira()) return; obavest = "";
    if (od && !doo && d > od) {
      if (!prolazi(od, d)) { obavest = L.jump; od = d; } else if (brojNoci(od, d) > NAJVISE_NOCI) obavest = L.dugo; else doo = d;
    } else { od = d; doo = ""; }
    nad = ""; kursor = d; osvezi();
  };
  dani.addEventListener("click", (e) => { const b = (e.target as Element).closest<HTMLButtonElement>("button"); if (b && !b.disabled) izaberi(b.dataset.d!); });
  const prelaz = (e: Event) => { const b = (e.target as Element).closest?.("button"); if (b && bira() && od && !doo && nad !== b.dataset.d) { nad = b.dataset.d!; crtaj(); } };
  dani.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") prelaz(e); }); dani.addEventListener("focusin", prelaz);
  dani.addEventListener("keydown", (e) => {
    const k = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key], b = (e.target as Element).closest("button"); if (!k || !b) return; e.preventDefault();
    let t = dodaj(b.dataset.d!, k), i = 0; while (iskljucen(t) && t >= dnes && i++ < 60) t = dodaj(t, k > 0 ? 1 : -1);
    if (t < dnes || pomeraj(t) >= MESECI_UNAPRED) return; kursor = t; mesec = Math.max(0, pomeraj(t)); crtaj(); dani.querySelector<HTMLElement>(`[data-d="${t}"]`)?.focus();
  });
  pre.addEventListener("click", () => { mesec = Math.max(0, mesec - 1); crtaj(); }); sle.addEventListener("click", () => { mesec++; crtaj(); });

  /* ---------- cena i forma ---------- */
  function cena() {
    const t = CENA[osoba]! * (n() || 1), el = id("ukupno"), a = prikazano; cancelAnimationFrame(rafC);
    if (a === t || matchMedia("(prefers-reduced-motion: reduce)").matches) { prikazano = t; el.textContent = L.num(t); return; }
    const t0 = performance.now(), f = (x: number) => { const k = stegni((x - t0) / 550), e = 1 - (1 - k) ** 3; prikazano = k < 1 ? Math.round((a + (t - a) * e) / 100) * 100 : t; el.textContent = L.num(prikazano); if (k < 1) rafC = requestAnimationFrame(f); };
    rafC = requestAnimationFrame(f);
  }
  const stegni = (x: number) => Math.max(0, Math.min(1, x));
  function osvezi() {
    crtaj(); cena();
    id("racun").textContent = n() ? `${L.n(n())} × ${L.num(CENA[osoba]!)} RSD, ${L.g(osoba)}` : L.one(L.g(osoba));
    id("dOd").textContent = od ? L.date(od) : L.none[0]!; id("dDo").textContent = doo ? L.date(doo) : L.none[1]!;
    id("uputstvo").textContent = L.hint[od ? 1 : 0]!;
    const p = obavest || (n() && od === dnes ? L.now : "") || (greskaUcitavanja ? L.nepoznato : ""); poruka.hidden = !p; poruka.lastElementChild!.textContent = p;
    prazno.hidden = !!n(); polja.hidden = !n(); if (n()) ucitajProveru();
    forma.hidden = !!termin; kartica.hidden = !termin; promena();
  }
  forma.addEventListener("change", (e) => { const t = e.target as HTMLInputElement; if (t.name === "guests") { osoba = Number(t.value); osvezi(); } });

  const pravila: [string, (v: string) => boolean][] = [["name", (v) => v.length >= 2], ["phone", (v) => v.replace(/\D/g, "").length >= 6], ["email", (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)]];
  const vrednost = (i: string) => id<HTMLInputElement>("f-" + i).value.trim();
  const proveri = () => pravila.filter(([k, f]) => { const los = !f(vrednost(k)); id("f-" + k).setAttribute("aria-invalid", String(los)); id("g-" + k).hidden = !los; return los; });
  polja.addEventListener("input", () => { if (probano) proveri(); });

  /* Turnstile: učitava se tek kad gost izabere noći, pa ne usporava stranu */
  let proveraPocela = false;
  function ucitajProveru() {
    if (location.hostname === "localhost" || proveraPocela) return; proveraPocela = true;
    const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true;
    s.onload = () => { proveraId = window.turnstile!.render(id("provera"), { sitekey: TURNSTILE, action: "rezervacija", theme: "light", appearance: "interaction-only", language: lang === "sr" ? "sr-ba" : "en", callback: (t: string) => { provera = t; }, "expired-callback": () => { provera = ""; }, "error-callback": () => { provera = ""; return true; } }); };
    document.head.append(s);
  }
  const sacekajProveru = async () => { if (!proveraPocela) return; for (let i = 0; i < 40 && !provera; i++) await new Promise((r) => setTimeout(r, 200)); };

  const posaljiJson = async (put: string, telo: object) => {
    const r = await fetch(put, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(telo) });
    const j = (await r.json().catch(() => ({}))) as Record<string, unknown>; return { ok: r.ok, j };
  };
  forma.addEventListener("submit", async (e) => {
    e.preventDefault(); if (!n() || saljemo) return; probano = true; obavest = "";
    const lose = proveri(); if (lose.length) { id("f-" + lose[0]![0]).focus(); return; }
    saljemo = true; posalji.setAttribute("aria-busy", "true"); posalji.textContent = L.saljem; let greska = "greska";
    try {
      await sacekajProveru();
      if (proveraPocela && !provera && id("provera").offsetHeight > 20) throw "kvadratic"; // Cloudflare traži da gost sam označi polje
      const { ok, j } = await posaljiJson("/api/rezervacija", { from: od, to: doo, guests: osoba, name: vrednost("name"), phone: vrednost("phone"), email: vrednost("email"), lang, website: vrednost("sajt"), provera });
      if (ok) { kljuc = String(j.kljuc); zapamti(kljuc); primi(j.termin as Termin); greska = ""; } else if (typeof j.greska === "string") greska = j.greska;
    } catch (x) { if (x === "kvadratic") greska = x; }
    saljemo = false; posalji.removeAttribute("aria-busy"); posalji.textContent = natpis; provera = ""; if (proveraId && greska !== "kvadratic") window.turnstile?.reset(proveraId);
    if (greska) { obavest = L.greske[greska as keyof typeof L.greske] ?? L.greske.greska; if (greska === "zauzeto") { await ucitaj(); od = doo = ""; } osvezi(); if (poruka.getBoundingClientRect().top < 110) doElementa(poruka, 30); return; }
    kartica.focus({ preventScroll: true }); if (kartica.getBoundingClientRect().top < 110) doElementa(kartica, 46);
  });

  /* ---------- sačuvan termin ---------- */
  const zapamti = (k: string) => { try { if (k) localStorage.setItem(KLJUC, k); else localStorage.removeItem(KLJUC); } catch { /* privatni režim */ } };
  function primi(t: Termin) {
    termin = t; od = t.od; doo = t.do; osoba = t.osoba; pomak = t.sada - Date.now(); sigurno = false;
    mesec = Math.max(0, pomeraj(od)); clearInterval(sat); if (t.stanje === "ceka") sat = window.setInterval(otkucaj, 1000);
    crtajStanje(); osvezi();
  }
  let poslednjaProvera = Date.now();
  function otkucaj() {
    if (!termin || termin.stanje !== "ceka") return;
    if (termin.istice - Date.now() - pomak <= 0) { termin = { ...termin, stanje: "isteklo" }; clearInterval(sat); crtajStanje(); void ucitaj().then(osvezi); return; }
    sati(); if (Date.now() - poslednjaProvera > 60000 && !document.hidden) { poslednjaProvera = Date.now(); void proveriTermin(kljuc, false); }
  }
  function sati() {
    const t = termin!, jos = Math.max(0, t.istice - Date.now() - pomak), h = t.stanje === "potvrdjeno" ? CUVANJE_SATI : t.stanje === "ceka" ? jos / 36e5 : 0, s = Math.floor(jos / 1000);
    id("sati").querySelectorAll("i").forEach((e, i) => { e.style.transform = `translateY(${-Math.round(stegni(h - i) * 101)}%)`; });
    id("stOstalo").textContent = t.stanje === "ceka" ? L.left(Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60) : L.leftH[t.stanje];
  }
  function crtajStanje() {
    const t = termin!, s = t.stanje, k = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade", dateStyle: "short" }).format(t.istice), v = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Belgrade", hour: "2-digit", minute: "2-digit" }).format(t.istice);
    id("stNaslov").textContent = L.okH[s]; id("stOpis").textContent = L.okP[s](L.date(k) + L.at + v, t.email); id("stNap").textContent = L.leftN[s];
    const kad = L.date(t.od) + L.to + L.date(t.do); id("stZbir").textContent = `${kad}, ${L.n(brojNoci(t.od, t.do))}, ${L.g(t.osoba)}. ${L.tot} ${L.num(t.cena)}\u00a0RSD.`;
    const a = id<HTMLAnchorElement>("stA"); a.textContent = L.okA[s]; a.rel = "noopener"; a.href = s === "ceka" ? `https://wa.me/${TELEFON.slice(1)}?text=${encodeURIComponent(L.wa(kad))}` : s === "potvrdjeno" ? MAPA : `tel:${TELEFON}`;
    id("stB").textContent = s === "ceka" && sigurno ? L.siguran : L.okB[s]; sati();
  }
  id("stB").addEventListener("click", async () => {
    if (termin?.stanje === "ceka") {
      if (!sigurno) { sigurno = true; crtajStanje(); return; }
      const { ok, j } = await posaljiJson("/api/termin/otkazi", { kljuc }).catch(() => ({ ok: false, j: {} as Record<string, unknown> }));
      if (ok) { await ucitaj(); primi(j.termin as Termin); zapamti(""); } return;
    }
    termin = null; kljuc = ""; zapamti(""); od = doo = ""; obavest = ""; probano = false; clearInterval(sat); osvezi(); id("kalendar").focus({ preventScroll: true });
    const k = id("kalendar"); if (k.getBoundingClientRect().top < 110) doElementa(k, 46);
  });
  async function proveriTermin(k: string, pomeri: boolean) {
    try {
      const { ok, j } = await posaljiJson("/api/termin", { kljuc: k }); if (!ok) { if (j.greska === "nepoznat") zapamti(""); return; }
      kljuc = k; zapamti(k); primi(j.termin as Termin); if (pomeri) doElementa(id("podaci"), 16);
    } catch { /* probaćemo kasnije */ }
  }

  async function ucitaj() {
    try { const r = await fetch("/api/termini", { headers: { accept: "application/json" } }); if (!r.ok) throw 0; zauzeto = new Set(((await r.json()) as { zauzeto: string[] }).zauzeto); greskaUcitavanja = false; }
    catch { greskaUcitavanja = true; }
  }

  osvezi();
  void ucitaj().then(async () => {
    // veza iz emaila: /#termin=KLJUC
    const iz = /^#termin=([\w-]{20,80})$/.exec(location.hash)?.[1]; if (iz) history.replaceState(null, "", location.pathname);
    let sacuvan = ""; try { sacuvan = localStorage.getItem(KLJUC) ?? ""; } catch { /* privatni režim */ }
    osvezi(); if (iz || sacuvan) await proveriTermin(iz || sacuvan, !!iz);
  });

  return { stanje: () => ({ bira: bira(), noci: termin ? 0 : n(), ukupno: `${L.num(CENA[osoba]! * n())}\u00a0RSD`, opis: n() ? `${L.n(n())}, ${L.g(osoba)}` : "", dalje: L.go }) };
}
