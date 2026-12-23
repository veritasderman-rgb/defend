# Bezpečnostní revize (úkol 9b.5)

Datum: 21. 12. 2026. Větev `vyvoj`, stav po commitu 359c026. Rozsah: `src/ui/**`, `src/i18n/**`, `src/main.ts`, `index.html`, `public/_headers`, `public/.well-known/security.txt`, `config/sbirka.json`, `package.json`, `package-lock.json`, `vite.config.ts`, `.github/**`, `tools/**`, `texty/*.json` a sestavený `dist/`. Simulace (`src/sim/`) jen z pohledu odolnosti vůči podvrženému uložení.

Shrnutí: vysoká závažnost 0, střední 3 (všechny opravené), nízká 16 (3 opravené, 13 doporučení). Hra nemá žádnou cestu, kterou by šlo zvenku podvrhnout odkaz na sbírku nebo vložit kód. Hlavní slabiny byly v tom, co se děje kolem kódu: odkaz se kontroloval jen testem, který nasazení nespouští, a dodavatelský řetězec v CI.

## Nálezy

| # | Závažnost | Kde | Popis | Stav |
| --- | --- | --- | --- | --- |
| S1 | Střední | `src/ui/sbirka.ts`, `package.json` | Povolené domény sbírky hlídal jen test. Za běhu se ověřovalo jen `https:`, takže adresa s cizím hostem nebo s `jmeno@host` by se zobrazila. Cloudflare Pages spouští jen `npm run build`, testy ne: chybná konfigurace na `main` (například bez ochrany větve) by se nasadila. | Opraveno. `POVOLENE_HOSTY` a `overAdresuSbirky` v `src/ui/sbirka.ts` platí za běhu (jen https, přesný host, bez jména, hesla a portu). Nový `tools/over-dist.ts` běží na konci `npm run build` a sestavení selže. Testy pokrývají podvržené adresy. |
| S2 | Střední | `.github/workflows/ci.yml` | Akce `actions/checkout@v4` a `actions/setup-node@v4` připnuté na značku, kterou lze přesunout. | Opraveno. Připnuto na hash (v4.4.0 u obou), hash zjištěn přes `git ls-remote --tags`, které funguje i tam, kde `gh api` vrací 403. |
| S3 | Střední | CI, `.npmrc`, `.github/dependabot.yml` | `npm ci` spouštělo instalační skripty balíčků, checkout nechával token v `.git/config`, chyběla kontrola podpisů registru, Dependabot navrhoval verze hned po vydání (útoky typu otrávený balíček bývají odhaleny do pár dní). | Opraveno. `npm ci --ignore-scripts` (žádný balíček v locku nemá `hasInstallScript`), `.npmrc` s `ignore-scripts=true` a `save-exact=true`, `persist-credentials: false`, `npm audit signatures`, `timeout-minutes`, Dependabot s `cooldown` 7 dní a limitem PR. |
| N1 | Nízká | `texty/*.json` | Poznámky `_poznamka` se přibalují do klienta (Vite přibalí celý JSON, i když je překladač přeskočí) a obsahovaly křestní jméno autora. | Opraveno, poznámky mluví o „autorovi". |
| N2 | Nízká | `src/ui/ridic.ts` | Kdyby uložení prošlo ověřením a obrazovka z něj spadla, „Pokračovat" by padalo po každém obnovení (zůstávalo by tlačítko Nová hra). Skutečný případ nenalezen. | Opraveno preventivně: výjimka při pokračování uložení zahodí a spustí novou hru. Nový test `uloziste-odolnost.test.ts`. |
| N3 | Nízká | `src/ui/sbirka.ts` | `cfg.jazyky[jazyk]` četl i zděděné vlastnosti (`constructor`, `__proto__`). Jazyk je ověřený, takže nezneužitelné. | Opraveno (`hasOwnProperty`), test. |
| N4 | Nízká | `public/_headers` | CSP povoluje `static.cloudflareinsights.com` a `cloudflareinsights.com`, přestože měření v kódu není zapojené. Cizí skript má plný přístup ke stránce, tedy i k tlačítku sbírky. | Doporučení: povolit jen ve chvíli, kdy se Web Analytics opravdu zapne, nebo použít analytiku Cloudflare na úrovni zóny bez skriptu. |
| N5 | Nízká | `public/_headers` | `worker-src 'self' blob:`, `img-src data: blob:` a `manifest-src 'self'` sestavení nepotřebuje (v `dist/` není `new Worker`, `createObjectURL` ani manifest). | Doporučení: zúžit na `worker-src 'none'`, `img-src 'self'`, `manifest-src` vynechat, ale až po procházce `tools/prochazka.ts` v prohlížeči (zde se prohlížeč Playwright nestahoval). |
| N6 | Nízká | `public/_headers` | Chybí Trusted Types (`require-trusted-types-for 'script'`), které v Chromiu tvrdě zakážou vkládání HTML z řetězců. | Doporučení: přidat po ověření v prohlížeči. PixiJS má `innerHTML` v modulu přístupnosti (aktivuje se klávesou Tab) a v parseru SVG; hra je nepoužívá, ale ověřit stiskem Tab během noci. |
| N7 | Nízká | `dist/assets/*.js` | Knihovna PixiJS obsahuje `innerHTML` (SVG v `Graphics.svg`, ladicí výpis přístupnosti) a `DOMParser`. Náš kód tyto cesty nevolá a nepředává jim data. | Jen na vědomí. Test `zakazane-volani` hlídá jen `src/`. |
| N8 | Nízká | `public/.well-known/security.txt` | `Contact: mailto:DOPLNIT`, soubor je tak podle RFC 9116 neplatný. Chybí `Canonical`. | Na majiteli: doplnit projektový e-mail a `Canonical: https://<doména>/.well-known/security.txt`. |
| N9 | Nízká | `public/_headers` | HSTS už obsahuje `includeSubDomains; preload`. Pokud doména bude mít subdoménu bez HTTPS, přestane fungovat. | Na majiteli: před odesláním do seznamu preload ověřit všechny subdomény. |
| N10 | Nízká | `src/ui/obrazovky/konec.ts` | Sdílení bere `location.origin`, napodobenina tak sdílí svou adresu. Hraje roli jen u kopií, které by si útočník stejně upravil. | Doporučení: po spuštění dát kanonickou adresu do konfigurace a `<link rel="canonical">` do `index.html`. |
| N11 | Nízká | `docs/GDD.md`, `src/ui/obrazovky/stranky.ts` | GDD má v záhlaví celé jméno autora, hra zobrazuje adresu repozitáře s názvem osobního účtu GitHub. Je-li repo veřejné, je autor dohledatelný (riziko obtěžování podle modelu hrozeb). | Na majiteli: zvážit projektovou organizaci na GitHubu a odstranit jméno ze záhlaví GDD. GDD jsem neměnil. |
| N12 | Nízká | `tools/server.ts` | `decodeURIComponent` na poškozené adrese vyhodí výjimku a shodí server. Ochrana proti `..` funguje. Nástroj se nenasazuje. | Jen na vědomí. |
| N13 | Nízká | `public/_headers` | `Permissions-Policy` vypíná jen pět funkcí. COEP chybí. | Doporučení: COEP nepřidávat (hra nepotřebuje `SharedArrayBuffer`, rozbilo by měřicí skript). Permissions-Policy rozšířit opatrně, neznámé funkce Chrome hlásí v konzoli a procházka to bere jako chybu. |
| N14 | Nízká | `.gitignore` | Nepokrývá `.env*`. Dnes žádné tajemství není, pojistka pro budoucnost. | Doporučení. |
| N15 | Nízká | CI | Akce jsou na řadě v4, existuje v7. | Doporučení: povýšit přes pull request od Dependabotu a ověřit, že CI projde. |
| N16 | Nízká | `src/ui/uloziste.ts` | Hráč si úpravou `localStorage` může dát rozpočet až 10⁹ $. Podvádí jen sám sebe, hra nemá žebříček ani server. | Jen na vědomí. Kdyby vznikl žebříček, výsledky z klienta nebrat za pravdivé. |

## Co jsem ověřil a nenašel

- **Podvržení odkazu na sbírku:** odkaz se skládá jen z `config/sbirka.json` přibaleného při sestavení. Neovlivní ho parametr adresy, `localStorage`, překlady ani uložená hra. Žádné `window.open`, `location.assign` ani přesměrování podle vstupu (open redirect není). Značení `utm_*` z konfigurace nezmění host ani schéma (test). Odkaz má `target="_blank" rel="noopener noreferrer"`, jméno partnera jde do stránky jen přes `textContent`.
- **XSS:** ve `src/` není `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` ani `new Function` (hlídá test). `setAttribute` dostává jen konstanty, jazykové kódy ze seznamu, čísla a překlady do `aria-label`. `href` má jen tlačítko sbírky. Styly se nastavují přes CSSOM (`style.left`, `style.color` z konstantních barev), což CSP `style-src 'self'` nezakazuje a nejde přes ně spustit kód. Překlady se dosazují jako text.
- **Parametr `?lang=` a uložený jazyk:** porovnávají se se seznamem šesti jazyků, `__proto__` neprojde (test).
- **Uložená hra:** limit 200 000 znaků před `JSON.parse`, kontrola verze, stav se staví znovu jen z vyjmenovaných klíčů, balance se z uložení nikdy nebere. Prototype pollution není možné (nové objekty, žádné slučování). Fuzzing: 40 000 náhodně pozměněných uložení ze všech fází, z nich 9 731 prošlo ověřením a všechna šla dohrát do konce bez výjimky, bez zaseknutí a bez `NaN`. Všech 1 477 skutečných uložení ze 90 odehraných her ověřením prošlo (hráč nepřijde o rozehranou hru). Obě kontroly jsou teď v testu v menším rozsahu.
- **CSP a sestavení:** `npm run build` dává `dist/index.html` jen s `<script type="module" src="./assets/…">` a `<link rel="stylesheet">`, bez inline kódu a stylů. Jediný `fetch` mimo knihovnu je polyfill Vite pro `modulepreload` na vlastní doménu. Žádné zdrojové mapy. CSP nemá `unsafe-inline` ani `unsafe-eval`, PixiJS jde přes `pixi.js/unsafe-eval`, v sestavení není `new Function` ani `eval(`. Kontrolu teď dělá i `tools/over-dist.ts` při každém sestavení.
- **Závislosti:** 1 přímá běhová (`pixi.js` 8.24.0) a 11 vývojových, všechny přesné verze. Lock má 200 balíčků, všechny z `registry.npmjs.org` s `integrity`, žádný s instalačním skriptem. `npm audit`: 0 zranitelností. `npm audit signatures`: 150 nainstalovaných balíčků s ověřeným podpisem registru, 65 s ověřenou atestací.
- **CI:** jen `push` a `pull_request` (žádné `pull_request_target`), token jen ke čtení, žádná tajemství, nic se nenasazuje.
- **Soukromí** (stav k 21. 12. 2026; od 23. 12. 2026 je zapojené měření přes Vercel Web Analytics, viz `BEZPECNOST.md`)**:** hra nic neodesílá. `localStorage` drží jen stav hry a volbu jazyka. Měření je prázdná funkce. Sdílení a schránka jen po kliknutí, text obsahuje úspěšnost a adresu hry. Žádné cookies, formuláře, `sendBeacon` ani WebSocket.
- **Tajemství a osobní údaje v repu:** žádné klíče, tokeny ani hesla. Všechny commity jsou pod `noreply@anthropic.com`. Jediný e-mail v repu je zástupný `DOPLNIT`. Osobní údaje viz N1 a N11.
- **Odolnost:** jediné smyčky `while` v simulaci jsou omezené (rozdělení na skupiny s kladnou velikostí, fronta zrodů podle ticků), noc ve UI má strop 0,25 s na snímek.

## Co zůstává na majiteli účtů

- Nastavení podle seznamu v `docs/BEZPECNOST.md` (passkey nebo klíč na GitHubu, Cloudflare a u registrátora, zámek domény, DNSSEC).
- Ochrana větve `main` s povinnou kontrolou CI. Bez ní je `tools/over-dist.ts` v buildu poslední pojistkou.
- Na Cloudflare Pages nechat příkaz sestavení `npm run build` (ne `vite build`), jinak se kontrola sestavení obejde.
- `security.txt`: kontaktní adresa a `Canonical` (N8).
- Rozhodnout o měřicím skriptu Cloudflare v CSP (N4) a o veřejnosti jména autora (N11).
- Po získání souhlasu partnera přidat jeho host do `POVOLENE_HOSTY` v `src/ui/sbirka.ts` a ve stejném pull requestu zapnout `enabled` v `config/sbirka.json`.
- Po spuštění zúžit CSP a zvážit Trusted Types (N5, N6) s procházkou v prohlížeči.

## Změny 21. 12. 2026 (3D verze)

Revize výše popisuje verzi s PixiJS. Od té doby:

- **N4, N5, N6 vyřešeno.** CSP povoluje jen vlastní doménu, `worker-src` je `'none'`, `img-src` jen `'self'`, přibyly Trusted Types. Ověřeno procházkou `tools/prochazka.ts` v Chromiu: 0 chyb v konzoli. V jiných prohlížečích neověřeno.
- **N7 odpadlo.** PixiJS ve hře není. V sestavení se nevyskytuje `innerHTML`, `new Function` ani `eval(`.
- **Závislosti:** jediná běhová je `three` 0.187.0.
- Nová data v úložišti: nastavení zvuku. Nový příkaz simulace `nasvitit` ověřuje fázi, cíl i druh hrozby.
- Nezávislou revizi 3D verze zatím nikdo neudělal.
