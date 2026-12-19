import { copy, type Lang } from "./copy";
import { BOOKING, CENA, EMAIL, GOOGLE_PROFIL, INSTAGRAM, SITE, TELEFON } from "./ponuda";

/** Fotografije sa stalnim adresama (za Google, mape i AI alate) */
export const FOTOGRAFIJE = ["spavaca-soba", "dva-francuska-lezaja", "dnevna-soba", "kuhinja", "kafa", "kupatilo", "kupatilo-led-svetlo", "dvoriste", "ulaz", "slatkisi"].map((n) => `${SITE}/slike/apartman-dragicevic-bogatic-${n}.jpg`);

const opis = {
  sr: "Apartman Dragićević je ceo apartman za najviše 4 osobe u Bogatiću, u Mačvi, na adresi Pavla Orlovića 11. Nalazi se 100 m od centra i 450 m od autobuske stanice. Ima spavaću sobu sa dva francuska ležaja, dnevnu sobu sa ugaonom garniturom na razvlačenje, opremljenu kuhinju, kupatilo sa tuš kabinom, klimu, besplatan Wi-Fi, besplatan parking i dvorište.",
  en: "Apartman Dragićević is a whole apartment for up to 4 guests in Bogatić, in the Mačva region of Serbia, at Pavla Orlovića 11. It is 100 m from the centre and 450 m from the bus station. It has a bedroom with two double beds, a living room with a corner sofa bed, an equipped kitchen, a bathroom with a shower cabin, air conditioning, free Wi-Fi, free parking and a yard.",
};
const oprema = {
  sr: ["Klima", "Besplatan Wi-Fi", "Besplatan parking", "Smart TV", "Opremljena kuhinja", "Indukciona ploča", "Mikrotalasna", "Frižider", "Kuvalo", "Aparat za kafu", "Veš mašina", "Pegla i daska", "Fen", "Tuš kabina", "Dvorište", "Peškiri i posteljina", "Higijenski set", "Besplatna kafa i slatkiši"],
  en: ["Air conditioning", "Free Wi-Fi", "Free parking", "Smart TV", "Equipped kitchen", "Induction hob", "Microwave", "Fridge", "Kettle", "Coffee machine", "Washing machine", "Iron and ironing board", "Hair dryer", "Shower cabin", "Yard", "Towels and bed linen", "Toiletries", "Free coffee and sweets"],
};

export function podaci(lang: Lang) {
  const c = copy[lang], url = SITE + (lang === "sr" ? "/" : "/en/"), jezik = lang === "sr" ? "sr-Latn-RS" : "en";
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${SITE}/#sajt`, name: "Apartman Dragićević", url: `${SITE}/`, inLanguage: ["sr-Latn-RS", "en"], publisher: { "@id": `${SITE}/#apartman` } },
      { "@type": "WebPage", "@id": `${url}#strana`, url, name: c.title, description: c.desc, inLanguage: jezik, isPartOf: { "@id": `${SITE}/#sajt` }, about: { "@id": `${SITE}/#apartman` }, primaryImageOfPage: FOTOGRAFIJE[0] },
      {
        "@type": ["VacationRental", "LodgingBusiness"],
        "@id": `${SITE}/#apartman`,
        identifier: "apartman-dragicevic-bogatic",
        additionalType: "Apartment",
        name: "Apartman Dragićević",
        url,
        description: opis[lang],
        image: FOTOGRAFIJE,
        logo: `${SITE}/android-chrome-512x512.png`,
        telephone: TELEFON,
        email: EMAIL,
        priceRange: "3500-9000 RSD",
        currenciesAccepted: "RSD",
        address: { "@type": "PostalAddress", streetAddress: "Pavla Orlovića 11", addressLocality: "Bogatić", postalCode: "15350", addressRegion: "Mačva", addressCountry: "RS" },
        latitude: 44.833022,
        longitude: 19.479516,
        geo: { "@type": "GeoCoordinates", latitude: 44.833022, longitude: 19.479516 },
        hasMap: GOOGLE_PROFIL,
        checkinTime: "14:00",
        checkoutTime: "11:00",
        petsAllowed: false,
        knowsLanguage: ["sr", "en"],
        sameAs: [GOOGLE_PROFIL, BOOKING, INSTAGRAM],
        amenityFeature: oprema[lang].map((name) => ({ "@type": "LocationFeatureSpecification", name, value: true })),
        containsPlace: {
          "@type": "Accommodation",
          additionalType: "EntirePlace",
          name: "Apartman Dragićević",
          occupancy: { "@type": "QuantitativeValue", maxValue: 4 },
          numberOfBedrooms: 1,
          numberOfBathroomsTotal: 1,
          smokingAllowed: true,
          bed: [{ "@type": "BedDetails", numberOfBeds: 2, typeOfBed: "Double" }, { "@type": "BedDetails", numberOfBeds: 1, typeOfBed: "SofaBed" }],
          amenityFeature: [["ac", true], ["wifi", true], ["kitchen", true], ["parkingType", "Free"], ["tv", true], ["ironingBoard", true], ["patio", true], ["childFriendly", true]].map(([name, value]) => ({ "@type": "LocationFeatureSpecification", name, value })),
        },
        makesOffer: Object.entries(CENA).map(([osoba, price]) => ({
          "@type": "Offer",
          name: lang === "sr" ? `Noćenje za ${osoba} ${osoba === "1" ? "osobu" : "osobe"}` : `One night for ${osoba} ${osoba === "1" ? "guest" : "guests"}`,
          url: `${url}#rez`,
          priceCurrency: "RSD",
          price,
          priceSpecification: { "@type": "UnitPriceSpecification", price, priceCurrency: "RSD", unitCode: "DAY" },
          eligibleQuantity: { "@type": "QuantitativeValue", value: Number(osoba), unitText: lang === "sr" ? "osoba" : "guests" },
        })),
        potentialAction: { "@type": "ReserveAction", target: { "@type": "EntryPoint", urlTemplate: `${url}#rez`, inLanguage: jezik }, result: { "@type": "LodgingReservation", name: c.cta } },
      },
      { "@type": "FAQPage", "@id": `${url}#pitanja`, inLanguage: jezik, isPartOf: { "@id": `${url}#strana` }, mainEntity: c.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    ],
  };
}
