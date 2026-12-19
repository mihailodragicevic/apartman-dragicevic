import { jezici } from "../lib/jezik";
import { brojNoci, dan } from "../lib/datumi";
export const L = jezici.sr;
export const id = <T extends HTMLElement = HTMLElement>(s: string) => document.getElementById(s) as T;
type Osobine = Record<string, string | boolean | EventListener | undefined>;
/** Pravi element bez innerHTML, pa tekst koji je upisao gost ne može da postane kod */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, o: Osobine = {}, ...deca: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(o)) { if (typeof v === "function") e.addEventListener(k, v); else if (v === true) e.setAttribute(k, ""); else if (typeof v === "string") e.setAttribute(k, v); }
  e.append(...deca); return e;
}
export async function zovi(put: string, telo?: object): Promise<{ s: number; j: any }> {
  try { const r = await fetch("/api/" + put, telo ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(telo) } : {}); return { s: r.status, j: await r.json().catch(() => ({})) }; }
  catch { return { s: 0, j: {} }; }
}
export const raspon = (a: string, b: string) => { const x = dan(a), y = dan(b), isti = x.getUTCMonth() === y.getUTCMonth(); return `${x.getUTCDate()}.${isti ? "" : " " + L.m[x.getUTCMonth()]} do ${y.getUTCDate()}. ${L.m[y.getUTCMonth()]}`; };
export const nociT = (a: string, b: string) => L.n(brojNoci(a, b));
export const kratko = (d: string) => `${dan(d).getUTCDate()}. ${L.ms[dan(d).getUTCMonth()]}`;
export const jos = (ms: number) => `Ostalo je ${Math.floor(ms / 36e5)} h ${String(Math.floor(ms / 6e4) % 60).padStart(2, "0")} min`;
export const prozori = (e: Element, n: number) => e.querySelectorAll("i").forEach((x, i) => { x.style.transitionDelay = i * 70 + "ms"; x.classList.toggle("s", i >= n); });
