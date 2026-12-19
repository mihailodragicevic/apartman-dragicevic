// Posle gradnje: pravi _headers sa strogim CSP-om. Dozvoljeni su samo baš oni ugrađeni stilovi i skripte koji su na stranama.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const fajlovi = readdirSync("dist", { recursive: true }).map(String).filter((f) => f.endsWith(".html"));
// Skripte koje strana tek kasnije otkrije najavljujemo odmah, da ne čekaju jedna drugu
for (const f of fajlovi) {
  const put = join("dist", f), html = readFileSync(put, "utf8"), glavne = [...html.matchAll(/<script type="module" src="(\/_a\/[^"]+)"/g)].map((m) => m[1]);
  const jos = new Set(glavne.flatMap((g) => [...readFileSync(join("dist", g), "utf8").matchAll(/from\s*"\.\/([^"]+\.js)"/g)].map((m) => "/_a/" + m[1])));
  if (jos.size && !html.includes('rel="modulepreload"')) writeFileSync(put, html.replace("</head>", [...jos].map((u) => `<link rel="modulepreload" href="${u}">`).join("") + "</head>"));
}
const strane = fajlovi.map((f) => readFileSync(join("dist", f), "utf8"));
const stil = new Set(), skripta = new Set(), h = (s) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;
for (const s of strane) {
  for (const m of s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) stil.add(h(m[1]));
  for (const m of s.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) if (!/application\/ld\+json/.test(m[1])) skripta.add(h(m[2]));
  if (/\sstyle="/.test(s)) throw new Error("Na strani je style atribut, CSP bi ga blokirao");
  if (/\son[a-z]+="/.test(s)) throw new Error("Na strani je on... atribut, CSP bi ga blokirao");
}
const csp = ["default-src 'none'", `script-src 'self' ${[...skripta].join(" ")} https://challenges.cloudflare.com`, `style-src 'self' ${[...stil].join(" ")}`, "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "frame-src https://challenges.cloudflare.com", "manifest-src 'self'", "form-action 'self'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'", "upgrade-insecure-requests"].join("; ");
const trajno = "  Cache-Control: public, max-age=31536000, immutable";
const out = `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin
  ! Access-Control-Allow-Origin

/_a/*
${trajno}

/fontovi/*
${trajno}

/slike/*
  Cache-Control: public, max-age=2592000

/logo.svg
  Cache-Control: public, max-age=2592000

/logo-tamni.svg
  Cache-Control: public, max-age=2592000

/panel/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store

/potvrda/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
  Referrer-Policy: no-referrer

https://:projekat.pages.dev/*
  X-Robots-Tag: noindex
`;
for (const r of out.split("\n")) if (r.length > 2000) throw new Error("Red u _headers je predugačak: " + r.length);
writeFileSync("dist/_headers", out);
console.log(`_headers: ${skripta.size} skripti, ${stil.size} stilova, CSP ${csp.length} znakova`);
