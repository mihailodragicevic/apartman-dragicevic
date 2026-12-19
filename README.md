# Apartman Dragićević

Sajt i rezervacije za [apartmandragicevic.com](https://apartmandragicevic.com). Astro (statične strane), Cloudflare Pages i Functions, D1 baza, Resend za email.

## Lokalno

```
npm install
npm run db:local      # napravi lokalnu bazu
npm run build         # provera tipova, gradnja i bezbednosna zaglavlja
npm run preview       # http://localhost:8788
npm test              # testovi rezervacija, kalendara i panela
```

Lokalne vrednosti idu u `.dev.vars` (fajl nije u gitu): `SITE_URL`, `HOST_EMAIL`, `MAIL_FROM`, `RESEND_API_KEY`, `CRON_SECRET`, `ICAL_TOKEN`, `SALT`.

## Gde se šta menja

| Šta | Fajl |
|---|---|
| Cene, najviše noći, telefon, linkovi | `src/lib/ponuda.ts` |
| Svi tekstovi, srpski i engleski | `src/lib/copy.ts` |
| Poruke u formi i kalendaru | `src/lib/jezik.ts` |
| Emailovi | `server/posta.ts` |
| Izgled | `src/styles/` |
| Slike | `src/assets/slike/` (sajt) i `public/slike/` (Google, AI alati) |

## Kako radi rezervacija

1. Gost izabere noći. `POST /api/rezervacija` upisuje termin i noći u jednoj transakciji. `nights.date` je primarni ključ, pa ista noć ne može dvaput.
2. Termin se čuva 12 sati. Domaćin dobija email sa linkom za potvrdu, gost email sa linkom do svog termina.
3. Strana za potvrdu prvo pročita Booking kalendar, pa tek onda nudi potvrdu.
4. Worker iz foldera `cron/` na svakih 15 minuta zove `/api/posao`: oslobađa istekle termine, čita kalendare, ponovo šalje neuspele emailove i briše stare lične podatke.

Panel je na `/panel/`. Prijava ide linkom na email, bez lozinke.

## Objavljivanje

Push na granu `novi-sajt` pokreće gradnju na Cloudflare Pages (`npm run build`, izlaz `dist`). Promene baze idu kao nov fajl u `migrations/` i pokreću se na D1 bazi `apartman`.

Tajne su samo na Cloudflare-u: `RESEND_API_KEY`, `TURNSTILE_SECRET`, `CRON_SECRET`, `ICAL_TOKEN`, `SALT`.
