import { SITE } from "../lib/ponuda";
import { FOTOGRAFIJE } from "../lib/shema";

const IZMENA = "2026-12-19";
const parovi: [string, string, boolean][] = [["/", "/en/", true], ["/privatnost/", "/en/privacy/", false]];
const red = (loc: string, sr: string, en: string, slike: boolean) => `<url><loc>${SITE}${loc}</loc><lastmod>${IZMENA}</lastmod><xhtml:link rel="alternate" hreflang="sr" href="${SITE}${sr}"/><xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/><xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${sr}"/>${slike ? FOTOGRAFIJE.map((f) => `<image:image><image:loc>${f}</image:loc></image:image>`).join("") : ""}</url>`;
export const GET = () => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${parovi.flatMap(([a, b, s]) => [red(a, a, b, s), red(b, a, b, s)]).join("")}</urlset>\n`, { headers: { "content-type": "application/xml; charset=utf-8" } });
