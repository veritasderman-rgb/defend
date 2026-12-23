# Bezpečnost

Hra je politicky exponovaná a vede lidi k darování peněz. Počítáme s tím, že se ji někdo pokusí shodit, pozměnit nebo napodobit, včetně útočníků se státním zázemím.

Základní rozhodnutí: **hra je jen statické soubory.** Žádný server, žádná databáze, žádné účty, žádné formuláře, žádná osobní data. Co neexistuje, nejde napadnout ani ukrást.

## Co chráníme a před čím

| Co se může stát | Dopad | Hlavní obrana |
| --- | --- | --- |
| Záměna odkazu na sbírku za podvodný | Nejhorší: lidé pošlou peníze útočníkovi | Odkaz jen z konfigurace v repu, test s povolenými doménami, CSP, ochrana účtů a větve `main` |
| Zahlcení webu (DDoS) | Hra nejde načíst | Cloudflare před vším, vše v cache, žádný původní server k zahlcení |
| Převzetí účtu (GitHub, Cloudflare, doména) | Útočník nasadí vlastní verzi | Passkey nebo hardwarový klíč, žádné SMS, zámek domény, DNSSEC |
| Otrávená závislost v npm | Cizí kód ve hře | Málo závislostí, pevné verze, `npm ci`, audit v CI, žádné skripty z cizích CDN |
| Podvržený obsah (XSS) | Cizí kód u hráče | Přísná CSP, žádné `innerHTML`, žádné `eval`, vstupy z adresy a úložiště se ověřují |
| Napodobenina hry na podobné doméně | Podvodná sbírka pod naším jménem | Registrace hlavních variant domény, jedna kanonická adresa, sledování |
| Obtěžování a doxxing autora | Osobní | Skrytý vlastník domény, kontaktní adresa jen pro tento projekt |

## Pravidla pro kód

1. **Žádný serverový kód v první verzi.** Žebříček se nestaví. Je to jediná část, která by potřebovala databázi a přijímala data od cizích lidí.
2. **Žádné zdroje z cizích domén.** Písma, knihovny i obrázky jsou v repu. Hlášky, hudba a zvuky jsou soubory v repu (vyrobené v ElevenLabs předem), hra za běhu žádnou cizí službu nevolá.
3. **CSP bez `unsafe-inline` a `unsafe-eval`** (`public/_headers`). Soubor `_headers` čte jen Cloudflare, Vercel ho ignoruje. Stejné hlavičky proto drží i `vercel.json` a shodu hlídá test. Three.js je nepotřebuje. Navíc platí Trusted Types (`require-trusted-types-for 'script'; trusted-types 'none'`): prohlížeč, který je umí, odmítne vložit HTML z řetězce, i kdyby se to do kódu dostalo. Žádná cizí doména není povolená. Měření (Vercel Web Analytics) běží z téže domény, takže CSP zůstala beze změny. Je to jediný skript, který není v repu: dodává ho hosting, který stejně servíruje celou hru. Posílá název události, jazyk a pevné hodnoty, žádný text od hráče. Kdyby se měnilo na měření z cizí domény, musí se doména přidat vědomě a ve vlastním pull requestu. Styly jen v souborech CSS, žádné atributy `style` skládané z dat.
4. **Text do stránky jen přes `textContent`.** Překlady ani hodnoty z adresy se nikdy nevkládají jako HTML.
5. **Uložená hra je nedůvěryhodný vstup.** Po načtení z `localStorage` se ověří tvar a rozsahy, při chybě se zahodí. Nastavení zvuku se čte jen jako zapnuto, nebo vypnuto. Parametr `?lang=` se porovná se seznamem šesti jazyků.
6. **Odkaz na sbírku** se skládá jen z `config/sbirka.json`. Seznam povolených hostů je `POVOLENE_HOSTY` v `src/ui/sbirka.ts` (přesná shoda, jen `https://`, bez jména, hesla a portu). Platí třikrát: za běhu (`overAdresuSbirky`, jinak se odkaz vůbec nezobrazí), při sestavení (`tools/over-dist.ts` na konci `npm run build`, takže selže i nasazení bez testů) a v testu `sbirka.test.ts`. Změna seznamu je vidět v pull requestu. Odkaz se otevírá s `rel="noopener noreferrer"`. Hra nikdy nepřesměrovává podle parametru v adrese.
7. **Závislosti:** jen ty nutné (Vite, TypeScript, Vitest, Three.js), přesné verze bez `^`, `package-lock.json` v repu, v CI `npm ci --ignore-scripts`, `npm audit signatures` a `npm audit --audit-level=high`. Instalační skripty balíčků jsou vypnuté i v `.npmrc`. Dependabot navrhuje nové verze až týden po vydání. Nová závislost potřebuje zdůvodnění v pull requestu. Three.js nahradilo PixiJS 21. 12. 2026: hra má dál jedinou běhovou závislost. Blender se používá jen při výrobě modelů, do hry ani do CI nevstupuje.
8. **GitHub Actions** připnuté na hash commitu, ne na značku. Výchozí oprávnění tokenu jen ke čtení, `persist-credentials: false`. Žádná tajemství v repu. Hash se zjistí přes `git ls-remote --tags https://github.com/actions/<akce>`, které funguje i tam, kde `gh api` vrací 403.
9. **Denní režim (druhá verze):** data z hlášení jdou jako pull request a slučuje je člověk. Automat nesmí nasazovat sám.

## Nastavení účtů a provozu (Josef)

- [ ] GitHub: passkey nebo hardwarový klíč, SMS vypnuté, záložní kódy na papíře.
- [ ] Repo: ochrana větve `main`: jen přes pull request, povinné procházející CI, zákaz force push, zákaz mazání. Zapnout tajné skenování a upozornění Dependabot.
- [ ] Cloudflare: passkey nebo hardwarový klíč, API tokeny jen s nejmenším rozsahem.
- [ ] Doména u registrátora se zámkem převodu (Cloudflare Registrar), DNSSEC zapnuté, skrytý vlastník.
- [ ] Hosting na Cloudflare Pages. Důvod: přenos dat se neplatí, takže útok zahlcením nevyrobí účet. U hostingu s placeným přenosem by ano.
- [ ] Cloudflare: pravidlo „cache everything" pro celý web, připravený režim „Under Attack", upozornění na výpadek a na špičku provozu e-mailem.
- [ ] HSTS preload po ověření, že vše běží na HTTPS.
- [ ] Registrovat varianty domény (.cz, .com, .eu, s pomlčkou a bez) a přesměrovat je na hlavní.
- [ ] Záložní nasazení téhož buildu na druhé platformě (GitHub Pages) na záložní doméně.
- [ ] Kontaktní e-mail jen pro tento projekt, uvedený v `/.well-known/security.txt`.
- [ ] Nezávislé hlídání dostupnosti z více zemí.

## Hlídání po spuštění

- **Kontrola celistvosti:** denní úloha v CI stáhne ostrý web, spočítá otisky souborů a porovná je s buildem z `main`. Rozdíl znamená poplach.
- **Kontrola odkazu na sbírku:** tatáž úloha ověří, že odkaz v ostré verzi je ten z konfigurace.
- **Napodobeniny:** jednou týdně hledání názvu hry a podobných domén.

## Postup při incidentu

1. Web nejde: zapnout „Under Attack", ověřit stav Cloudflare, případně přepnout DNS na záložní nasazení.
2. Web je pozměněný: okamžitě vrátit poslední ověřené nasazení, změnit přístupy, projít historii nasazení a commitů, zveřejnit krátké oznámení.
3. Objevila se napodobenina: nahlásit registrátorovi a hostingu, upozornit partnera sbírky, zveřejnit kanonickou adresu.

## Co zůstává rizikem

Proti útočníkovi se státním zázemím nejde slíbit nedobytnost. Statický web za Cloudflare je pro tenhle rozpočet nejodolnější řešení. Zbytkové riziko leží v účtech (GitHub, Cloudflare, doména, e-mail) a v lidech, ne v kódu hry.
