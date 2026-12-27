import { zapocniRezervaciju } from "./rezervacija";

const root = document.getElementById("strana")!;
const doc = document.documentElement;
const $ = <T extends Element = HTMLElement>(s: string, e: ParentNode = root) => e.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, e: ParentNode = root) => [...e.querySelectorAll<T>(s)];
const tiho = matchMedia("(prefers-reduced-motion: reduce)");
const zaustavlja = matchMedia("(min-width: 901px) and (min-height: 680px)");
const stani = (a: number, b: number, x: number) => Math.max(a, Math.min(b, x));
const live = () => doc.classList.contains("live");
const pinuje = () => live() && zaustavlja.matches;

/* ---------- zaglavlje i meni ---------- */
const zag = $("#zaglavlje"), dugme = $<HTMLButtonElement>("#meniDugme"), meni = $("#meni"), zatamni = $("#zatamni");
let naVrhu = true, otvoren = false, tok: Animation[] = [];
const obojiZaglavlje = () => zag.classList.toggle("pun", !naVrhu || otvoren);
// krug koji se širi iz dugmeta, stavke uleću jedna za drugom
const krug = (r: string) => `circle(${r} at calc(100% - 34px) -38px)`;
const otvoriMeni = (da: boolean) => {
  if (da === otvoren) return;
  otvoren = da; dugme.setAttribute("aria-expanded", String(da)); obojiZaglavlje();
  tok.forEach((a) => a.cancel()); tok = [];
  const kraj = () => { meni.hidden = !otvoren; zatamni.hidden = !otvoren; };
  if (tiho.matches) { kraj(); return; }
  if (da) {
    kraj();
    tok.push(meni.animate([{ clipPath: krug("0px") }, { clipPath: krug("150%") }], { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" }));
    tok.push(zatamni.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease-out" }));
    $$("a", meni).forEach((a, i) => tok.push(a.animate([{ transform: "translateY(18px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 560, delay: 80 + i * 45, easing: "cubic-bezier(.34,1.45,.64,1)", fill: "backwards" })));
  } else {
    const a = meni.animate([{ clipPath: krug("150%") }, { clipPath: krug("0px") }], { duration: 380, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" });
    tok.push(a, zatamni.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: "ease-in", fill: "forwards" }));
    a.onfinish = () => { kraj(); tok.forEach((x) => x.cancel()); tok = []; };
  }
};
dugme.addEventListener("click", () => otvoriMeni(!otvoren));
zatamni.addEventListener("click", () => otvoriMeni(false));
meni.addEventListener("click", (e) => { if ((e.target as Element).closest("a")) otvoriMeni(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && otvoren) { otvoriMeni(false); dugme.focus(); } });

const doElementa = (e: Element, razmak = 0) => scrollBy({ top: e.getBoundingClientRect().top - $(".hdr").offsetHeight - 24 - razmak, behavior: tiho.matches ? "auto" : "smooth" });
root.addEventListener("click", (ev) => {
  const a = (ev.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a || ev.defaultPrevented) return;
  const e = document.getElementById(a.hash.slice(1)); if (!e) return;
  ev.preventDefault(); otvoriMeni(false);
  if (e.id === "vrh") scrollTo({ top: 0, behavior: tiho.matches ? "auto" : "smooth" }); else doElementa(e, e.id === "podaci" ? 16 : e.id === "sobe" && pinuje() ? -24 : 0);
  history.replaceState(null, "", e.id === "vrh" ? location.pathname : a.hash);
  if (a.classList.contains("skok")) $("#kalendar").focus({ preventScroll: true });
});

/* ---------- boja svetla: menja se sama dok se skroluje, dok gost ne izabere svoju ---------- */
const svetloSek = $("#svetlo"), svetloDugmici = $$<HTMLButtonElement>("[data-led]");
let th = 0, own = false;
const svetlo = (i: number, svoje: boolean) => {
  th = i; own = svoje; svetloSek.dataset.th = String(i);
  svetloDugmici.forEach((b) => { const ovo = Number(b.dataset.led) === i; b.classList.toggle("on", ovo); b.setAttribute("aria-pressed", String(own && ovo)); });
};
svetloDugmici.forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.led); svetlo(i, !(own && i === th)); }));
svetlo(0, false);

/* ---------- sobe ---------- */
const sobeSek = $("#sobe"), sobe = $$(".rll > div:not(.prg)"), slikeSoba = $$(".rimg"), N = sobe.length;
let soba = 0;
const prikaziSobu = (i: number) => {
  if (i === soba) return; const pre = soba; soba = i;
  sobe.forEach((d, k) => { d.classList.toggle("on", k === i); $("button", d).setAttribute("aria-expanded", String(k === i)); });
  slikeSoba.forEach((m, k) => { m.classList.toggle("on", k === i); m.classList.toggle("pre", k === pre); });
};
// poslednja soba se pojavi tek na samom kraju, pa se skrol odmah nastavlja dalje
const KRAJ = 0.96;
const sobaZa = (p: number) => Math.min(N - 1, Math.floor((p / KRAJ) * (N - 1)));
const mestoSobe = (i: number) => (i < N - 1 ? ((i + 0.5) / (N - 1)) * KRAJ : (1 + KRAJ) / 2);
const napredak = () => { const r = sobeSek.getBoundingClientRect(); return stani(0, 1, -r.top / Math.max(1, r.height - innerHeight)); };
sobe.forEach((d, i) => $("button", d).addEventListener("click", () => {
  if (pinuje()) { const r = sobeSek.getBoundingClientRect(); scrollBy({ top: r.top + (r.height - innerHeight) * mestoSobe(i), behavior: tiho.matches ? "auto" : "smooth" }); } else prikaziSobu(i);
}));

function scena() {
  const vh = innerHeight;
  if (pinuje()) { const r = sobeSek.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) { const p = napredak(); sobeSek.style.setProperty("--sp", p.toFixed(3)); prikaziSobu(sobaZa(p)); } }
  if (live() && !own) { const r = svetloSek.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) { const i = Math.min(3, Math.floor(stani(0, 1, (vh * 0.8 - r.top) / (r.height * 0.85)) * 4)); if (i !== th) svetlo(i, false); } }
}

/* ---------- opšti otkucaj na skrol ---------- */
const traka = $("#traka"), rez = $("#rez"), panel = $("#podaci");
let spremno = false, rafT = 0;
const rezervacija = zapocniRezervaciju({ doElementa, promena: () => { if (spremno) otkucaj(); } });
spremno = true;
function otkucaj() {
  const vh = innerHeight;
  scena();
  const vrh = scrollY < 8; if (vrh !== naVrhu) { naVrhu = vrh; obojiZaglavlje(); }
  const u = rez.getBoundingClientRect(), s = rezervacija.stanje();
  const daleko = root.getBoundingClientRect().top < -vh * 0.5 && (u.top > vh * 0.85 || u.bottom < 0);
  const ispod = s.noci > 0 && u.top < vh * 0.8 && panel.getBoundingClientRect().top > vh * 0.78;
  traka.hidden = !(s.bira && (daleko || ispod));
  const [b, m, a] = [$("b", traka), $("span span", traka), $<HTMLAnchorElement>("a", traka)];
  b.textContent = s.noci ? s.ukupno : traka.dataset.od!; m.textContent = s.noci ? s.opis : traka.dataset.za!; a.textContent = s.noci ? s.dalje : traka.dataset.izaberite!; a.hash = s.noci ? "podaci" : "rez";
}
const naSkrol = () => { if (!rafT) rafT = requestAnimationFrame(() => { rafT = 0; otkucaj(); }); };
function izmeri() {
  const vh = innerHeight, da = vh <= 2200 && vh >= 520 && !tiho.matches;
  if (da !== live()) doc.classList.toggle("live", da);
  otkucaj();
}
let sirina = innerWidth;
addEventListener("resize", () => { if (innerWidth === sirina && matchMedia("(pointer: coarse)").matches) { naSkrol(); return; } sirina = innerWidth; izmeri(); });
tiho.addEventListener("change", izmeri);
addEventListener("scroll", naSkrol, { passive: true });
izmeri();
