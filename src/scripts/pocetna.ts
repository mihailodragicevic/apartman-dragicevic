import { zapocniRezervaciju } from "./rezervacija";

const root = document.getElementById("strana")!;
const doc = document.documentElement;
const $ = <T extends Element = HTMLElement>(s: string, e: ParentNode = root) => e.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, e: ParentNode = root) => [...e.querySelectorAll<T>(s)];
const tiho = matchMedia("(prefers-reduced-motion: reduce)");
const stani = (a: number, b: number, x: number) => Math.max(a, Math.min(b, x));

/* ---------- zaglavlje i meni ---------- */
const zag = $("#zaglavlje"), dugme = $<HTMLButtonElement>("#meniDugme"), meni = $("#meni"), hero = $("#vrh");
let naVrhu = true;
const obojiZaglavlje = () => { zag.className = naVrhu && meni.hidden ? "sg hdt" : "sd"; };
const otvoriMeni = (da: boolean) => { meni.hidden = !da; dugme.setAttribute("aria-expanded", String(da)); obojiZaglavlje(); };
dugme.addEventListener("click", () => otvoriMeni(meni.hidden));
meni.addEventListener("click", (e) => { if ((e.target as Element).closest("a")) otvoriMeni(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !meni.hidden) { otvoriMeni(false); dugme.focus(); } });

const doElementa = (e: Element, razmak = 0) => scrollBy({ top: e.getBoundingClientRect().top - zag.offsetHeight - razmak, behavior: tiho.matches ? "auto" : "smooth" });
root.addEventListener("click", (ev) => {
  const a = (ev.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a || ev.defaultPrevented) return;
  const e = document.getElementById(a.hash.slice(1)); if (!e) return;
  ev.preventDefault(); otvoriMeni(false);
  const A = e.id === "sobe" && live() ? pin("sobe") : null;
  doElementa(e, e.id === "podaci" ? 16 : A ? -A.tr * 0.17 : 0);
  history.replaceState(null, "", e.id === "vrh" ? location.pathname : a.hash);
  if (a.classList.contains("skok")) $("#kalendar").focus({ preventScroll: true });
});

/* ---------- boja svetla ---------- */
let th = 0, own = false;
const ledProzor = $("#ledProzor");
const svetloDugmici = $$<HTMLButtonElement>("[data-led]");
const ucitajBoje = () => {
  const d = ledProzor.dataset.boje; if (!d) return; delete ledProzor.dataset.boje;
  (JSON.parse(d) as { src: string; srcset: string }[]).forEach((b, i) => {
    const im = new Image(); im.alt = ""; im.className = `led led${i + 1}`; im.sizes = ledProzor.dataset.sizes!; im.srcset = b.srcset; im.src = b.src;
    $(".win picture", ledProzor).after(im);
  });
};
const svetlo = (i: number, svoje: boolean) => {
  th = i; own = svoje; root.dataset.th = String(i); root.classList.toggle("own", own);
  svetloDugmici.forEach((b) => b.setAttribute("aria-pressed", String(own && Number(b.dataset.led) === i)));
};
["pointerenter", "focusin", "touchstart"].forEach((v) => $(".lbs").addEventListener(v, ucitajBoje, { once: true, passive: true }));
svetloDugmici.forEach((b) => b.addEventListener("click", () => { const i = Number(b.dataset.led); svetlo(i, !(own && i === th)); }));
hero.addEventListener("pointermove", (e) => { if (tiho.matches) return; const r = hero.getBoundingClientRect(); hero.style.setProperty("--mx", Math.round(e.clientX - r.left) + "px"); hero.style.setProperty("--my", Math.round(e.clientY - r.top) + "px"); }, { passive: true });

/* ---------- sobe ---------- */
const sobe = $$(".rll > div"), slikeSoba = $$(".rimg"), roletna = $("#roletna"), N = sobe.length;
let soba = 0, smena = 0;
const prikaziSobu = (i: number) => {
  if (i === soba) return; const pre = soba; soba = i;
  sobe.forEach((d, k) => { d.classList.toggle("on", k === i); $("button", d).setAttribute("aria-expanded", String(k === i)); });
  slikeSoba.forEach((m, k) => { m.classList.remove("iA", "oA"); m.classList.toggle("on", k === i); });
  if (!live()) { smena++; void roletna.offsetWidth; slikeSoba[i]!.classList.add("iA"); slikeSoba[pre]!.classList.add("oA"); roletna.className = "sh " + (smena % 2 ? "sA" : "sB"); }
};
sobe.forEach((d, i) => $("button", d).addEventListener("click", () => {
  if (live()) { const A = pin("sobe"); scrollBy({ top: A.r.top - A.hh + A.tr * (0.15 + (0.85 * (i + 0.48)) / N), behavior: "smooth" }); } else prikaziSobu(i);
}));

/* ---------- scene vezane za skrol ---------- */
const live = () => doc.classList.contains("live");
let hh = 86;
let baza: { x: number; y: number; w: number; h: number; W: number; H: number } | null = null;
let jos = false, rafS = 0, rafT = 0;
const glatko: Record<string, number> = {};
const pin = (id: string) => {
  const e = $(`[data-pin="${id}"]`), st = $(".stg", e), r = e.getBoundingClientRect(), tr = r.height - st.offsetHeight;
  return { e, st, hh, r, tr, p: tr > 40 ? stani(0, 1, (hh - r.top) / tr) : stani(0, 1, (innerHeight * 0.62 - r.top) / (r.height * 0.7)) };
};
const ublazi = (k: string, t: number) => { const s = glatko[k] ?? (glatko[k] = t), d = t - s; if (Math.abs(d) < 0.0006) glatko[k] = t; else { glatko[k] = s + d * 0.2; jos = true; } return glatko[k]!; };
const prozorSobe = $(".rmw"), klizne = $$(".wl, .wr"), reci = $$(".wd"), siri = $$("[data-np]"), put = $(".rdw"), stanice = $$("li", put);
const blizu = (r: DOMRect) => r.top < innerHeight * 1.2 && r.bottom > -innerHeight * 0.2;

function scena() {
  if (!live()) return;
  const W = innerWidth, vh = innerHeight; jos = false;
  const h = hero.getBoundingClientRect(); if (blizu(h)) hero.style.setProperty("--sy", Math.max(0, -h.top).toFixed(0));
  const A = pin("sobe");
  if (blizu(A.r)) {
    const w = prozorSobe, I = 0.15, p = ublazi("sobe", A.p);
    if (!baza) { w.style.transform = "none"; const a = w.getBoundingClientRect(), b = A.st.getBoundingClientRect(); baza = { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height - 21, W: b.width, H: b.height }; }
    const B = baza, q = Math.min(1, p / I), k = 1 - (q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2), S = Math.max(B.W / B.w, B.H / B.h) * 1.03 - 1;
    w.style.transform = k > 0.0005 ? `translate3d(${((B.W / 2 - B.x - (B.w * (1 + S)) / 2) * k).toFixed(1)}px,${((B.H / 2 - B.y - (B.h * (1 + S)) / 2) * k).toFixed(1)}px,0) scale(${(1 + S * k).toFixed(4)})` : "none";
    const u = stani(0, 0.9999, (p - I) / (1 - I)) * N, i = Math.floor(u), t = u - i, c = i < N - 1 && t > 0.8 ? (t - 0.8) / 0.2 : i > 0 && t < 0.2 ? 1 - t / 0.2 : 0;
    w.style.setProperty("--sh", (Math.round(c * 24) / 24).toFixed(3)); w.style.setProperty("--zt", t.toFixed(3));
    prikaziSobu(i);
  }
  const C = pin("sadrzaj");
  if (blizu(C.r)) {
    const p = ublazi("sad", C.p);
    klizne.map((e) => [e, e.offsetWidth] as const).forEach(([e, sir]) => e.style.setProperty("--x", (-p * Math.max(0, sir - W + 15)).toFixed(1)));
    reci.map((e) => [e, e.getBoundingClientRect().left] as const).forEach(([e, l]) => e.classList.toggle("off", C.r.top > vh * 0.55 || l > W * 0.8));
  }
  const D = pin("svetlo"); if (blizu(D.r) && !own) { const i = Math.min(3, Math.floor(D.p * 4)); if (i !== th) svetlo(i, false); }
  siri.forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.top < vh * 1.3 && r.bottom > -100) e.style.setProperty("--np", ublazi("np" + i, stani(0, 1, (vh - r.top) / (vh * 0.5 + r.height * 0.3))).toFixed(3)); });
  const g = put.getBoundingClientRect(); if (blizu(g)) { const p = ublazi("put", stani(0, 1, (vh * 0.93 - g.top) / (vh * 0.42))); put.style.setProperty("--rp", p.toFixed(4)); stanice.forEach((e, i) => e.style.setProperty("--on", p >= i * 0.2 + 0.02 || p > 0.97 ? "1" : "0")); }
  if (jos) { cancelAnimationFrame(rafS); rafS = requestAnimationFrame(scena); }
}

/* ---------- opšti otkucaj na skrol ---------- */
const traka = $("#traka"), rez = $("#rez"), panel = $("#podaci");
let cekaju: Element[] = [], spremno = false;
const rezervacija = zapocniRezervaciju({ doElementa, promena: () => { if (spremno) otkucaj(); } });
spremno = true;
function otkucaj() {
  const vh = innerHeight;
  scena();
  const dno = scrollY + vh >= doc.scrollHeight - 4;
  cekaju = cekaju.filter((e) => { if (!dno && e.getBoundingClientRect().top >= vh * 0.72) return true; e.classList.remove("pre"); return false; });
  if (!live() && !tiho.matches) reci.forEach((e) => { const r = e.getBoundingClientRect(); e.classList.toggle("off", r.top + (r.left / innerWidth) * r.height > vh * 0.7); });
  const vrh = root.getBoundingClientRect().top > -8; if (vrh !== naVrhu) { naVrhu = vrh; obojiZaglavlje(); }
  const u = rez.getBoundingClientRect(), s = rezervacija.stanje();
  const daleko = root.getBoundingClientRect().top < -vh * 0.5 && (u.top > vh * 0.85 || u.bottom < 0);
  const ispod = s.noci > 0 && u.top < vh * 0.8 && panel.getBoundingClientRect().top > vh * 0.78;
  traka.hidden = !(s.bira && (daleko || ispod));
  const [b, m, a] = [$("b", traka), $("span span", traka), $<HTMLAnchorElement>("a", traka)];
  b.textContent = s.noci ? s.ukupno : traka.dataset.od!; m.textContent = s.noci ? s.opis : traka.dataset.za!; a.textContent = s.noci ? s.dalje : traka.dataset.izaberite!; a.hash = s.noci ? "podaci" : "rez";
}
const naSkrol = () => { if (!rafT) rafT = requestAnimationFrame(() => { rafT = 0; otkucaj(); }); };
function izmeri() {
  const vh = innerHeight; baza = null;
  hh = $(".hdr").offsetHeight; if (Math.abs(hh - parseFloat(getComputedStyle(hero).paddingTop)) > 1) root.style.setProperty("--hh", hh + "px");
  const da = vh <= 2200 && vh >= 520 && !tiho.matches;
  if (da !== live()) { doc.classList.toggle("live", da); if (!da) { prozorSobe.removeAttribute("style"); } }
  roletna.className = da ? "sh shs" : "sh";
  otkucaj();
}
let sirina = innerWidth;
addEventListener("resize", () => { if (innerWidth === sirina && matchMedia("(pointer: coarse)").matches) { baza = null; naSkrol(); return; } sirina = innerWidth; izmeri(); });
tiho.addEventListener("change", izmeri);
addEventListener("scroll", naSkrol, { passive: true });
if (!tiho.matches) cekaju = $$("[data-v]").filter((e) => e.getBoundingClientRect().top > innerHeight * 0.8 && (e.classList.add("pre"), true));
izmeri();
document.fonts?.ready.then(() => { baza = null; otkucaj(); });
