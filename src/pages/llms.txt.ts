import { copy } from "../lib/copy";
import { BOOKING, CENA, EMAIL, INSTAGRAM, SITE, TELEFON_PRIKAZ } from "../lib/ponuda";

const pitanja = (l: "sr" | "en") => copy[l].faq.map((f) => `- **${f.q}** ${f.a}`).join("\n");
export const GET = () => new Response(`# Apartman Dragićević

> Ceo apartman za najviše 4 osobe u Bogatiću (Mačva, Srbija), 100 m od centra. Direktna rezervacija na sajtu: gost izabere noći, vidi cenu i termin mu se čuva 12 sati bez plaćanja unapred.
> A whole apartment for up to 4 guests in Bogatić (Mačva, Serbia), 100 m from the centre. Book directly on the site: pick your nights, see the price, and the nights are held for 12 hours with nothing to pay in advance.

- Adresa / Address: Pavla Orlovića 11, 15350 Bogatić, Srbija (44.833022, 19.479516)
- Telefon / Phone: ${TELEFON_PRIKAZ}
- Email: ${EMAIL}
- Cena za noć / Price per night (RSD): ${Object.entries(CENA).map(([g, c]) => `${g}: ${c}`).join(", ")}
- Deca do 7 godina borave besplatno / Children up to 7 stay free
- Prijava / Check-in: 14:00, odjava / check-out: 11:00
- Ocene / Ratings: Booking 9.9 (47), Google 5.0 (15)
- Udaljenosti / Distances: ${copy.sr.dist.map((d) => `${d.n} ${d.t}`).join("; ")}

## Strane / Pages
- [Početna, srpski](${SITE}/)
- [Home, English](${SITE}/en/)
- [Booking](${BOOKING})
- [Instagram](${INSTAGRAM})

## Sobe i oprema
${copy.sr.rooms.map((r) => `- ${r.h}: ${r.p}`).join("\n")}

## Rooms and amenities
${copy.en.rooms.map((r) => `- ${r.h}: ${r.p}`).join("\n")}

## Česta pitanja
${pitanja("sr")}

## Questions
${pitanja("en")}
`, { headers: { "content-type": "text/plain; charset=utf-8" } });
