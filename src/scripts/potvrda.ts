import { dan, noci } from "../lib/datumi";
import { el, id, jos, kratko, L, nociT, prozori, raspon, zovi } from "./domacin";

type T = { stanje: string; od: string; do: string; osoba: number; cena: number; istice: number; sada: number; ime: string; telefon: string; email: string };
const kljuc = location.hash.slice(1), dno = id("dno"), BOOKING = "https://admin.booking.com";
let t: T, sukob: { dan: string; izvor: string }[] = [], procitano: number | null = null, sat = 0;

const tekst = (n: string, o: string, fokus = false) => { id("naslov").textContent = n; id("opis").textContent = o; if (fokus) id("tekst").focus(); };
const tel = (x: string) => "tel:" + x.replace(/[^\d+]/g, "");
const spisak = (d: string[]) => { const x = d.map((y) => dan(y).getUTCDate()); return (x.length > 1 ? x.slice(0, -1).join(", ") + ". i " : "") + x[x.length - 1] + ". " + L.m[dan(d[d.length - 1]!).getUTCMonth()]; };
const panel = () => el("a", { class: "btn zut", href: "/panel/" }, "Sve rezervacije");
const odbij = () => { let s = false; const b = el("button", { class: "linkb", type: "button", click: async () => { if (!s) { s = true; b.textContent = "Da, odbijte termin"; return; } await odluka("ne", b); } }, "Odbijte termin"); return b; };

async function odluka(o: "da" | "ne", b: HTMLElement) {
  b.setAttribute("aria-busy", "true"); const { s, j } = await zovi("potvrda/odluka", { kljuc, odluka: o, zatvoreno: o === "da" }); b.removeAttribute("aria-busy");
  if (s === 200) { t = j.termin; crtaj(true); } else dno.prepend(el("p", { class: "opo", role: "alert" }, "Nije uspelo. Proverite internet i pokušajte ponovo."));
}

function crtaj(posle = false) {
  clearInterval(sat); id("zbir").hidden = false; id("noci").hidden = true;
  id("zbir").replaceChildren(el("div", {}, el("dt", {}, `${t.ime}, ${L.g(t.osoba)}`), el("dd", {}, `${L.num(t.cena)} RSD`)), el("div", {}, el("dt", {}, raspon(t.od, t.do)), el("dd", {}, nociT(t.od, t.do))), el("div", {}, el("dt", {}, "Telefon"), el("dd", {}, el("a", { href: tel(t.telefon) }, t.telefon))));
  const strana = id("strana"), pomak = t.sada - Date.now();
  if (t.stanje === "ceka") {
    const osvezi = () => { const o = t.istice - Date.now() - pomak; if (o <= 0) { t = { ...t, stanje: "isteklo" }; crtaj(); return; } strana.textContent = jos(o); prozori(id("prozori"), Math.ceil(o / 36e5)); }; osvezi(); if (t.stanje !== "ceka") return; sat = window.setInterval(osvezi, 30000);
    const sve = noci(t.od, t.do);
    if (sukob.length) {
      const z = new Map(sukob.map((x) => [x.dan, x.izvor === "airbnb" ? "Airbnb" : "Booking"])), ko = [...new Set(z.values())].join(" i ");
      tekst(`${ko} je zauzeo ${spisak([...z.keys()])}`, "Neko je tu noć rezervisao na drugom mestu, pa ovaj termin ne bi trebalo da se potvrdi. Ako ste te noći upravo sami zatvorili, možete da potvrdite.");
      id("noci").hidden = false; id("noci").replaceChildren(...sve.map((d) => el("span", z.has(d) ? { class: "z" } : {}, kratko(d), el("small", {}, z.get(d) ?? "slobodno"))));
      const wa = `https://wa.me/${t.telefon.replace(/\D/g, "").replace(/^0/, "381")}?text=${encodeURIComponent(`Zdravo ${t.ime.split(" ")[0]}, ovde Apartman Dragićević. Nažalost, deo noći od ${raspon(t.od, t.do)} je u međuvremenu zauzet. Da li vam odgovara neki drugi termin?`)}`;
      const ja = el("button", { class: "linkb", type: "button", click: () => odluka("da", ja) }, "Te noći sam zatvorio ja, potvrdite termin");
      dno.replaceChildren(el("a", { class: "btn zut", href: wa, rel: "noopener" }, "Ponudite druge noći"), ja, odbij()); return;
    }
    tekst("Potvrđujete ovaj termin?", procitano ? "Booking smo upravo proverili i noći su tamo slobodne." : "Booking kalendar trenutno ne možemo da pročitamo. Pre potvrde sami proverite da li su noći tamo slobodne.");
    const polje = el("input", { type: "checkbox", change: () => { red.classList.remove("los"); upoz.hidden = true; } }), red = el("label", { class: "kv" }, polje, el("span", {}, `Zatvorene su i na Booking-u: ${spisak(sve)}`));
    const upoz = el("p", { class: "opo", role: "alert", hidden: true }, "Prvo zatvorite noći na Booking-u, pa označite polje iznad.");
    const da = el("button", { class: "btn zut", type: "button", click: () => { if (!polje.checked) { red.classList.add("los"); upoz.hidden = false; return; } void odluka("da", da); } }, "Potvrdite termin");
    dno.replaceChildren(el("a", { class: "link", href: BOOKING, target: "_blank", rel: "noopener" }, "Otvorite Booking kalendar"), red, upoz, da, odbij()); return;
  }
  const S: Record<string, [string, string, string, number]> = {
    potvrdjeno: ["Potvrđeno", "Termin je potvrđen", "Gost je dobio email sa adresom i vremenom prijave. Noći su zatvorene na sajtu.", 12],
    odbijeno: ["Odbijeno", "Termin je odbijen", "Gost je dobio email, a noći su ponovo slobodne na sajtu.", 0],
    isteklo: ["Isteklo", "Vreme je isteklo", "Prošlo je 12 sati, pa su noći ponovo slobodne i gost je dobio email. Ako i dalje želite ovog gosta, pozovite ga.", 0],
    otkazano: ["Otkazano", "Gost je otkazao termin", "Noći su ponovo slobodne na sajtu. Ako ste ih zatvorili na Booking-u, otvorite ih.", 0],
  };
  const [a, n, o, p] = S[t.stanje] ?? S.isteklo!; strana.textContent = a; prozori(id("prozori"), p); tekst(n, o, posle); dno.replaceChildren(panel());
}

(async () => {
  const { s, j } = kljuc ? await zovi("potvrda", { kljuc }) : { s: 404, j: {} };
  if (s === 200) { t = j.termin; sukob = j.sukob; procitano = j.procitano; crtaj(); return; }
  prozori(id("prozori"), 0);
  if (s === 404) { tekst("Ovaj link ne važi", "Otvorite ga direktno iz emaila ili pogledajte sve rezervacije u panelu."); dno.replaceChildren(panel()); }
  else { tekst("Nema veze sa sajtom", "Proverite internet, pa pokušajte ponovo."); dno.replaceChildren(el("button", { class: "btn zut", type: "button", click: () => location.reload() }, "Pokušajte ponovo")); }
})();
