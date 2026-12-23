import { dan } from "./datumi";
import type { Lang } from "./copy";

const hiljade = (n: number, z: string) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, z);
const dva = (n: number) => String(n).padStart(2, "0");
const NB = "\u00a0";
const M_SR = ["januar", "februar", "mart", "april", "maj", "jun", "jul", "avgust", "septembar", "oktobar", "novembar", "decembar"];
const M_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const N_SR = ["ned", "pon", "uto", "sre", "čet", "pet", "sub"];
const N_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const jezici = {
  sr: {
    m: M_SR, ms: ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"], h: ["pon", "uto", "sre", "čet", "pet", "sub", "ned"],
    dot: ". ", and: " i ", to: " do ", at: " u ",
    arr: "dolazak", dep: "odlazak", occ: "zauzeto", fre: "slobodno", past: "prošlo", cell: ["dolazak", "odlazak"],
    go: "Nastavite", tot: "Ukupno", none: ["izaberite dan", "izaberite dan"],
    date: (d: string) => `${N_SR[dan(d).getUTCDay()]}, ${dan(d).getUTCDate()}. ${M_SR[dan(d).getUTCMonth()]}`,
    full: (d: string) => `${dan(d).getUTCDate()}. ${M_SR[dan(d).getUTCMonth()]} ${dan(d).getUTCFullYear()}.`,
    num: (n: number) => hiljade(n, "."),
    n: (k: number) => k + NB + (k % 10 === 1 && k % 100 !== 11 ? "noć" : "noći"),
    g: (k: number) => k + NB + (k === 1 ? "osoba" : "osobe"),
    one: (g: string) => `za jednu noć, ${g}`,
    hint: ["Kliknite na dan dolaska, pa na dan odlaska. Precrtani dani su zauzeti.", "Sada kliknite na dan odlaska."],
    jump: "Između su zauzete noći, pa smo krenuli od novog dana dolaska.",
    now: "Dolazite već danas? Posle slanja nas odmah pozovite: +381 65 8103247.",
    dugo: "Na sajtu može da se rezerviše najviše 30 noći. Za duži boravak nas pozovite: +381 65 8103247.",
    okH: { ceka: "Termin je sačuvan", potvrdjeno: "Vidimo se u Bogatiću", isteklo: "Vreme je isteklo", odbijeno: "Termin nije potvrđen", otkazano: "Termin je otkazan" },
    okP: {
      ceka: (w: string, m: string) => `Čuvamo ga do ${w}. Čim ga potvrdimo, stiže vam email na ${m}.`,
      potvrdjeno: (_: string, m: string) => `Termin je potvrđen. Adresu i vreme prijave poslali smo na ${m}.`,
      isteklo: () => "Termin nije potvrđen za 12 sati, pa su noći ponovo slobodne. Pozovite nas ili izaberite noći ponovo.",
      odbijeno: () => "Nažalost, te noći ne možemo da potvrdimo. Pozovite nas ili izaberite druge noći.",
      otkazano: () => "Noći su ponovo slobodne i ne plaćate ništa.",
    },
    left: (h: number, m: number, s: number) => `${h} h ${dva(m)} min ${dva(s)} s`,
    leftH: { potvrdjeno: "Potvrđeno", isteklo: "0 h 00 min", odbijeno: "", otkazano: "" },
    leftN: { ceka: "Krug se smanjuje kako vreme prolazi.", potvrdjeno: "Plaćate po dolasku.", isteklo: "Noći su ponovo slobodne.", odbijeno: "Noći su ponovo slobodne.", otkazano: "Noći su ponovo slobodne." },
    okA: { ceka: "Pišite nam na WhatsApp", potvrdjeno: "Otvorite mapu", isteklo: "Pozovite nas", odbijeno: "Pozovite nas", otkazano: "Pozovite nas" },
    okB: { ceka: "Otkažite termin", potvrdjeno: "Nova rezervacija", isteklo: "Izaberite noći ponovo", odbijeno: "Izaberite druge noći", otkazano: "Izaberite noći ponovo" },
    siguran: "Da, otkažite termin",
    wa: (x: string) => `Zdravo, sačuvali ste mi termin u Apartmanu Dragićević: ${x}.`,
    saljem: "Čuvamo vaš termin...",
    greske: {
      zauzeto: "Neko je upravo uzeo neku od tih noći. Kalendar je osvežen, izaberite druge noći.",
      previse: "Već imate termin koji čeka potvrdu ili je bilo previše pokušaja. Pozovite nas: +381 65 8103247.",
      ugaseno: "Rezervacija preko sajta trenutno ne radi. Pozovite nas: +381 65 8103247.",
      robot: "Provera nije uspela. Osvežite stranu i pokušajte ponovo, ili nas pozovite: +381 65 8103247.",
      kvadratic: "Označite polje iznad dugmeta da potvrdite da niste robot, pa pošaljite ponovo.",
      greska: "Slanje nije uspelo. Pokušajte ponovo ili nas pozovite: +381 65 8103247.",
    },
    nepoznato: "Nismo uspeli da učitamo zauzete noći. Pozovite nas pre nego što krenete: +381 65 8103247.",
  },
  en: {
    m: M_EN, ms: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], h: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    dot: " ", and: " and ", to: " to ", at: " at ",
    arr: "arrival", dep: "departure", occ: "taken", fre: "free", past: "past", cell: ["arrive", "leave"],
    go: "Continue", tot: "Total", none: ["pick a day", "pick a day"],
    date: (d: string) => `${N_EN[dan(d).getUTCDay()]}, ${dan(d).getUTCDate()} ${M_EN[dan(d).getUTCMonth()]}`,
    full: (d: string) => `${dan(d).getUTCDate()} ${M_EN[dan(d).getUTCMonth()]} ${dan(d).getUTCFullYear()}`,
    num: (n: number) => hiljade(n, ","),
    n: (k: number) => k + NB + (k === 1 ? "night" : "nights"),
    g: (k: number) => k + NB + (k === 1 ? "guest" : "guests"),
    one: (g: string) => `for one night, ${g}`,
    hint: ["Click your arrival day, then your departure day. Crossed-out days are taken.", "Now click your departure day."],
    jump: "There are taken nights in between, so we started from your new arrival day.",
    now: "Arriving today? Please call us right after sending: +381 65 8103247.",
    dugo: "You can book up to 30 nights on the site. For a longer stay please call us: +381 65 8103247.",
    okH: { ceka: "Your nights are on hold", potvrdjeno: "See you in Bogatić", isteklo: "Time is up", odbijeno: "We could not confirm", otkazano: "Your hold is cancelled" },
    okP: {
      ceka: (w: string, m: string) => `We are holding them until ${w}. As soon as we confirm, you get an email at ${m}.`,
      potvrdjeno: (_: string, m: string) => `Your stay is confirmed. We sent the address and check-in time to ${m}.`,
      isteklo: () => "We did not confirm within 12 hours, so the nights are free again. Call us or pick your nights again.",
      odbijeno: () => "Unfortunately we cannot confirm those nights. Call us or pick other nights.",
      otkazano: () => "The nights are free again and you pay nothing.",
    },
    left: (h: number, m: number, s: number) => `${h} h ${dva(m)} min ${dva(s)} s`,
    leftH: { potvrdjeno: "Confirmed", isteklo: "0 h 00 min", odbijeno: "", otkazano: "" },
    leftN: { ceka: "The circle shrinks as time passes.", potvrdjeno: "You pay on arrival.", isteklo: "The nights are free again.", odbijeno: "The nights are free again.", otkazano: "The nights are free again." },
    okA: { ceka: "Message us on WhatsApp", potvrdjeno: "Open the map", isteklo: "Call us", odbijeno: "Call us", otkazano: "Call us" },
    okB: { ceka: "Cancel the hold", potvrdjeno: "New booking", isteklo: "Pick your nights again", odbijeno: "Pick other nights", otkazano: "Pick your nights again" },
    siguran: "Yes, cancel the hold",
    wa: (x: string) => `Hello, you are holding my nights at Apartman Dragićević: ${x}.`,
    saljem: "Holding your nights...",
    greske: {
      zauzeto: "Someone has just taken one of those nights. The calendar is up to date again, please pick other nights.",
      previse: "You already have a hold waiting for confirmation, or there were too many attempts. Please call us: +381 65 8103247.",
      ugaseno: "Booking on the site is not working right now. Please call us: +381 65 8103247.",
      robot: "The check did not go through. Reload the page and try again, or call us: +381 65 8103247.",
      kvadratic: "Tick the box above the button to show you are not a robot, then send again.",
      greska: "Sending did not work. Try again or call us: +381 65 8103247.",
    },
    nepoznato: "We could not load the taken nights. Please call us before you travel: +381 65 8103247.",
  },
} satisfies Record<Lang, unknown>;

export type Stanje = "ceka" | "potvrdjeno" | "isteklo" | "odbijeno" | "otkazano";
