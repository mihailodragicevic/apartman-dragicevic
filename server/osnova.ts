export interface Env {
  DB: D1Database;
  SITE_URL: string;
  HOST_EMAIL: string;
  MAIL_FROM: string;
  RESEND_API_KEY?: string;
  TURNSTILE_SECRET?: string;
  CRON_SECRET?: string;
  ICAL_TOKEN?: string;
  SALT?: string;
}
export interface Ctx { waitUntil(p: Promise<unknown>): void }

export class Greska extends Error {
  constructor(public status: number, public sifra: string) { super(sifra); }
}

const ZAGLAVLJA = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
};
export const json = (telo: unknown, status = 200, jos: Record<string, string> = {}) => new Response(JSON.stringify(telo), { status, headers: { ...ZAGLAVLJA, ...jos } });

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
export const kljuc = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const jeKljuc = (x: unknown): x is string => typeof x === "string" && /^[\w-]{43}$/.test(x);
/** Poređenje tajni bez odavanja vremenom: porede se heševi iste dužine */
export async function isto(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]); let r = 0;
  for (let i = 0; i < x.length; i++) r |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return r === 0;
}

/** Samo JSON sa našeg sajta, najviše 4 kB */
export async function procitaj(req: Request): Promise<Record<string, unknown>> {
  const o = req.headers.get("origin"); if (!o || new URL(req.url).origin !== o) throw new Greska(403, "poreklo");
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) throw new Greska(415, "tip");
  if (Number(req.headers.get("content-length") ?? 0) > 4096) throw new Greska(413, "veliko");
  const t = await req.text(); if (t.length > 4096) throw new Greska(413, "veliko");
  let j: unknown; try { j = JSON.parse(t); } catch { throw new Greska(400, "json"); }
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new Greska(400, "json");
  return j as Record<string, unknown>;
}

/** Ograničenje broja pokušaja. IP adresa se ne čuva, samo njen otisak sa tajnom. */
export async function ogranici(env: Env, sta: string, ko: string, najvise: number, sekundi: number): Promise<boolean> {
  const sad = Date.now(), k = `${sta}:${(await sha256(`${env.SALT ?? ""}|${sta}|${ko}`)).slice(0, 32)}`;
  const r = await env.DB.prepare("INSERT INTO limits (key, n, reset_at) VALUES (?1, 1, ?2) ON CONFLICT (key) DO UPDATE SET n = CASE WHEN reset_at <= ?3 THEN 1 ELSE n + 1 END, reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END RETURNING n").bind(k, sad + sekundi * 1000, sad).first<{ n: number }>();
  return (r?.n ?? 1) <= najvise;
}
export const ip = (req: Request) => req.headers.get("cf-connecting-ip") ?? "lokalno";
