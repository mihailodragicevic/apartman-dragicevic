// Datumi su svuda tekst "GGGG-MM-DD", bez vremenskih zona.
export const danas = (): string => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade" }).format(new Date());
const utc = (d: string) => Date.parse(d + "T00:00:00Z");
export const jeDatum = (d: unknown): d is string => {
  if (typeof d !== "string" || !/^20\d\d-\d\d-\d\d$/.test(d)) return false;
  const t = utc(d); return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
};
export const dodaj = (d: string, n: number): string => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10);
export const brojNoci = (od: string, doo: string): number => Math.round((utc(doo) - utc(od)) / 864e5);
export const noci = (od: string, doo: string): string[] => Array.from({ length: Math.max(0, brojNoci(od, doo)) }, (_, i) => dodaj(od, i));
export const dan = (d: string): Date => new Date(d + "T12:00:00Z");
/** Ponedeljak = 0 */
export const uNedelji = (d: string): number => (dan(d).getUTCDay() + 6) % 7;
