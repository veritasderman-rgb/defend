# Defend Ukraine – plán práce

Stav k 21. 12. 2026. Repozitář je prázdný, tento soubor je první commit.

Zadání hry je v herním design dokumentu (GDD):
https://claude.ai/artifact/XRJFwrZ7ztPHYmS99a5gnX

Všechna čísla (ceny, účinnosti, scénáře nocí, rozpočet) platí podle GDD. Když se plán a GDD rozejdou, platí GDD.

## Jak číst tabulky

- **Model** je nejslabší model, který na úkol podle mého odhadu stačí. Není to změřené, je to úsudek podle povahy úkolu. Když slabší model úkol dvakrát nedá, posuň ho o stupeň výš.
- **Velikost:** S = jedna krátká session, M = jedna delší session, L = víc sessions nebo práce na několik večerů.
- **Kdo:** „agent" = jde zadat Claude Code, „Josef" = vyžaduje člověka.

### Kdy který model

| Model | Na co stačí | Typické úkoly tady |
| --- | --- | --- |
| Haiku 5.5 | Mechanická práce s jasným zadáním v jednom až dvou souborech | scaffold, konfigurace, přepis tabulek do JSON, analytické události, komprese modelů |
| Sonnet 5.6 | Běžná implementace funkce podle specifikace, včetně testů | herní obrazovky, 3D mapa, ovládání, UI, prohlížeč modelů |
| Opus 5.6 | 3D modely a scény psané kódem, vizuální kontrola, návrh architektury, práce napříč celým kódem, ladění vyvážení, citlivé texty | jádro simulace, vyvážení, ověření faktů, texty o obětech a sbírce |
| Fable 5.2 | Jen tam, kde Opus nestačí nebo jde o závěrečnou kontrolu celku | revize před spuštěním, zaseknuté chyby |

Odhad rozdělení práce: zhruba 20 % úkolů Haiku, 55 % Sonnet, 20 % Opus, 5 % Fable.

## Pořadí fází

```
0 Základ ──► 1 Simulace ──► 2 Noc 1 hratelná ──► 3 Celá smyčka ──► 4 Údery a pomoc
                 │                                      │
                 └──► 1b Vyvážení (běží průběžně) ◄─────┘
5 Mapa a data ──► (vstup do 2)        6 Modely ──► (vstup do 3)
7 Texty ──► 8 Mobil a výkon ──► 9 Měření ──► 10 Ověření faktů ──► 11 Playtest ──► 12 Spuštění
```

Kritická cesta: 0 → 1 → 2 → 3 → 4 → 11 → 12. Fáze 5, 6 a 7 jdou souběžně.

## Fáze 0 – Základ repozitáře

Cíl: prázdná stránka nasazená na veřejné adrese, každý další commit se nasadí sám.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 0.1 | Vite + TypeScript, ESLint, Prettier, Vitest | Haiku | S | agent | `npm run build` a `npm test` projdou |
| 0.2 | Export GDD do `docs/GDD.md` | Haiku | S | agent | soubor v repu, tabulky čitelné |
| 0.3 | `CLAUDE.md`: pravidla repa (čeština v UI, čísla jen z `data/`, žádné oběti jako skóre) | Sonnet | S | agent | agent v nové session ví, kde co je |
| 0.4 | Nasazení na Cloudflare Pages, náhledy pro větve | Haiku | S | Josef + agent | hlavní větev běží na veřejné adrese |
| 0.5 | GitHub Actions: build + testy na každý push | Haiku | S | agent | červený build zablokuje merge |

## Fáze 1 – Jádro simulace (bez grafiky)

Cíl: celá hra jde odehrát v testu bez prohlížeče. Tohle je nejdůležitější fáze, chyba v návrhu tady se propíše všude.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 1.1 | Návrh architektury: stav hry, deterministický krok simulace, oddělení od vykreslování | Opus | M | agent | `docs/ARCHITEKTURA.md` schválená Josefem |
| 1.2 | `data/balance.json` z tabulek GDD (hrozby, jednotky, účinnosti, scénáře, ceny) + validace schématu | Haiku | S | agent | test porovná součty s GDD (9 875 000 $, 75 a 61 skupin) |
| 1.3 | Hrozby: pohyb koridorem, vlny 30/30/40 %, odhalení návnad | Sonnet | M | agent | testy na časy průletu |
| 1.4 | Jednotky: dosah, přebití, výběr cíle, účinnost, zákaz palby | Sonnet | M | agent | testy na každou jednotku |
| 1.5 | Patriot a stíhačky: ruční rozkazy, salvy, vzlety | Sonnet | S | agent | salva 2 střel = 80 % v 10 000 pokusech ±1 % |
| 1.6 | Škody, odolnost cílů, model obětí | Sonnet | S | agent | kalibrační test na noc 19. 12. dá 4–5 |
| 1.7 | Ekonomika: start, ranní příjem, bonus za energetiku, nákup | Sonnet | S | agent | strop 7,9 mil. $ ověřený testem |
| 1.8 | Údery do týlu a zahraniční pomoc (zpoždění o jednu noc) | Sonnet | M | agent | žádost z 5. brífinku nedorazí |
| 1.9 | Tři konce a vyhodnocení | Haiku | S | agent | testy na hranice (8 cílů, 550 000 $) |

## Fáze 1b – Vyvážení

Cíl: čísla z GDD drží cílová pásma dřív, než hru uvidí první člověk.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 1b.1 | Tři roboti-hráči (pasivní, průměrný, optimální) nad simulací | Sonnet | M | agent | `npm run balance` vypíše tabulku výsledků |
| 1b.2 | Vyhodnocení 1 000 her na robota a návrh úprav čísel | Opus | M | agent + Josef | průměrný robot 70–85 %, optimální pod 95 % |
| 1b.3 | Kontrola, že úder po 1. noci není vždy nejlepší volba | Opus | S | agent | zpráva s doporučením (8 % → 6 %?) |

## Fáze 2 – První hratelná noc

Cíl: noc 1 hratelná na telefonu s placeholder grafikou.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 2.1 | 3D scéna: mapa, 6 koridorů po 4 úsecích, 12 cílů | Sonnet | M | agent | mapa se vykreslí na 360 px šířky |
| 2.2 | Ikony hrozeb a jednotek napojené na simulaci | Sonnet | M | agent | noc 1 běží 120 s a skončí |
| 2.3 | Dotykové ovládání: přetažení jednotky, přesun mobilní skupiny | Sonnet | M | agent | jde ovládat palcem na iPhonu i Androidu |
| 2.4 | Lišta: hodiny 18:00–06:00, rozpočet, zásoby, pauza | Haiku | S | agent | čísla sedí se stavem simulace |
| 2.5 | První interní hraní a seznam potíží | — | S | Josef | zápis v `docs/playtest-01.md` |

## Fáze 3 – Celá smyčka pěti nocí

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 3.1 | Brífink: odhad rozvědky se 70% přesností | Sonnet | S | agent | obrazovka před každou nocí |
| 3.2 | Nákup a rozmístění | Sonnet | M | agent | nejde utratit víc, než hráč má |
| 3.3 | Ranní hlášení: pět řádků + skutečné číslo předlohy | Sonnet | S | agent | čísla odpovídají simulaci |
| 3.4 | Noci 2–5: návnady, proudové drony, balistika, střely s plochou dráhou letu | Sonnet | L | agent | všech 5 nocí jde dohrát |
| 3.5 | Ruční rozkazy Patriotu a stíhaček v UI, varování 85 : 1 | Sonnet | M | agent | balistický cíl jde zastavit do 4 s |
| 3.6 | Tři závěrečné obrazovky | Sonnet | S | agent | každý konec dosažitelný v testu |
| 3.7 | Uložení rozehrané hry v prohlížeči | Haiku | S | agent | obnovení stránky hru neztratí |

## Fáze 4 – Údery, pomoc a sbírka

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 4.1 | Ranní volba úderu (sklad, letiště, rafinerie) | Sonnet | M | agent | oslabení se projeví v další noci |
| 4.2 | Tlačítko žádosti o pomoc + výběr balíčku | Sonnet | S | agent | balíček dorazí další ráno |
| 4.3 | Karta sbírky v brífinku a závěrečná obrazovka sbírky | Sonnet | M | agent | odkazy se liší značením |
| 4.4 | Závěrečná odveta s krátkou animací | Sonnet | S | agent | jen u konce „Odveta" |
| 4.5 | Sbírka jako konfigurace (`config/sbirka.json`): bez souhlasu vypnutá, hra ukazuje neutrální kartu bez jména partnera | Haiku | S | agent | zapnutí je změna jednoho souboru |

## Fáze 5 – Mapa a data (souběžně)

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 5.1 | Obrys Ukrajiny a poloha 6 měst jako SVG nebo GeoJSON s volnou licencí | Sonnet | S | agent | licence zapsaná v `docs/LICENCE-DAT.md` |
| 5.2 | Směry náletů z hlášení ukrajinského letectva za prosinec 2026 → finální koridory | Opus + web | M | agent + Josef | každý koridor má zdroj |
| 5.3 | Radarový vizuální styl mapy | Sonnet | M | agent | čitelné na telefonu na slunci |

## Fáze 6 – 3D modely (souběžně)

Návrh z 21. 12. 2026: modely psát kódem s Opusem 5.6, Meshy nechat jako zálohu. Úplný seznam modelů a funkcí i s prioritami je v `docs/GRAFIKA.md`. **Rozhodnuto 21. 12. 2026:** modely se píšou kódem a detaily přidává skript v Blenderu, Meshy se nepoužilo. Hotové jsou i karty a prohlížeč. Tabulka níž je původní postup, platí z ní jen kontrola siluet proti fotkám.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 6.1 | Referenční fotky 8 strojů s licencí k použití | Sonnet + web | M | agent + Josef | složka `assets/ref/` se zdroji |
| 6.2 | Generování v Meshy (placený tarif), výběr nejlepší varianty | — | L | Josef (Meshy skill) | 8 souborů GLB |
| 6.3 | Dočištění v Blenderu: proporce, siluety | — | L | Josef | modely poznatelné na první pohled |
| 6.4 | Skript na kompresi (gltf-transform, Draco, KTX2), limit 1,5 MB | Haiku | S | agent | `npm run models` hlídá limit |
| 6.5 | Prohlížeč modelů v Three.js, líné načítání | Sonnet | M | agent | první načtení hry zůstává pod 3 MB |
| 6.6 | Karty techniky: tři řádky faktů a cena ke každému stroji | Sonnet | S | agent | texty z `data/`, ne napevno |

## Fáze 7 – Texty

Citlivé texty píše silnější model a čte je člověk. Slabší model tu šetřit nemá smysl, textu je málo a chyba v tónu je drahá.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 7.1 | Texty rozhraní (tlačítka, nápověda, tutoriál první noci) | Sonnet | M | agent | vše v jednom souboru `texty/cs.json` |
| 7.2 | Ranní hlášení, oběti, tři konce, karta sbírky | Opus | M | agent + Josef | Josef schválil každou větu |
| 7.3 | Poznámky „herní zjednodušení" tam, kde hra uhýbá od reality | Opus | S | agent | společný rozpočet a oslabení útoků vysvětlené |
| 7.4 | Kontrola češtiny a tónu celé hry | Sonnet | S | agent | žádná věta nezní jako oslava |
| 7.5 | Vrstva jazyků: `t()`, výběr jazyka, přepínač, `Intl` pro čísla a měnu, množná čísla | Sonnet | M | agent | hra jde přepnout mezi 6 jazyky bez obnovení |
| 7.6 | Překlad do ukrajinštiny, angličtiny, francouzštiny, němčiny a italštiny | Sonnet, citlivé texty Opus | M | agent | test na shodu klíčů a proměnných projde |
| 7.7 | Kontrola každého překladu rodilým mluvčím, ukrajinštiny Ukrajincem | — | M | Josef | ukrajinská verze se bez ní nespustí |
| 7.8 | Sbírka podle jazyka: česky Dárek pro Putina, jinde mezinárodní sbírka (návrh: UNITED24) | — | S | Josef | rozhodnutí a souhlasy, do té doby vypnuto |

## Fáze 8 – Mobil a výkon

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 8.1 | Měření načtení a snímkové frekvence na slabším telefonu | Sonnet | S | agent + Josef | do 3 MB, do 5 s, 30 snímků za sekundu |
| 8.2 | Oprava nalezených úzkých míst | Sonnet, těžké případy Opus | M | agent | limity z 8.1 splněné |
| 8.3 | Přístupnost: kontrast, velikost dotykových ploch, méně pohybu | Sonnet | S | agent | plochy aspoň 44 px |
| 8.4 | Zkouška v Safari na iOS a v Chrome na Androidu | — | S | Josef | seznam chyb prázdný |

## Fáze 9 – Měření

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 9.1 | Vercel Web Analytics (v kódu hotovo 23. 12. 2026, zbývá zapnout v projektu) | Haiku | S | agent | návštěvy vidět v přehledu |
| 9.2 | Události: start, noc 1–5, konec, klik na sbírku (brífink vs. závěr), sdílení | Haiku | S | agent | události chodí z ostrého webu |
| 9.3 | Žebříček se v první verzi nestaví (bezpečnost: jediná část se serverem a cizími daty) | — | — | — | — |

## Fáze 9b – Bezpečnost

Podrobně `docs/BEZPECNOST.md`. Hra je politicky exponovaná a vede k darům, počítáme s cílenými útoky.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 9b.1 | Hlavičky a CSP v `public/_headers` bez `unsafe-eval` | Sonnet | S | agent | hra běží s CSP bez chyb v konzoli |
| 9b.2 | Test povolených domén sbírky, ověření uložené hry a parametrů adresy | Sonnet | S | agent | podvržený stav se zahodí, cizí doména neprojde testem |
| 9b.3 | CI: `npm audit`, akce připnuté na hash, token jen ke čtení, Dependabot | Haiku | S | agent | workflow projde |
| 9b.4 | Denní kontrola celistvosti ostrého webu proti buildu z `main` | Sonnet | M | agent | pozměněný soubor vyvolá poplach |
| 9b.5 | Bezpečnostní revize celého kódu a konfigurace | Opus | M | agent | zpráva bez nálezů vysoké závažnosti |
| 9b.6 | Účty, doména, Cloudflare, záložní nasazení (seznam v `docs/BEZPECNOST.md`) | — | M | Josef | všechny body odškrtnuté |

## Fáze 10 – Ověření faktů

Čísla v GDD jsou z úryvků vyhledávání. Před spuštěním musí každé projít původním článkem.

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 10.1 | Každé reálné číslo ve hře otevřít ve zdroji a potvrdit | Opus + web | M | agent | tabulka číslo–zdroj–citace v `docs/ZDROJE.md` |
| 10.2 | Doplnit chybějící: počet balistických střel 11. 12., cena Ch-22/32 | Opus + web | S | agent | doplněno, nebo označeno jako herní hodnota |
| 10.3 | Stránka „Odkud čísla jsou" přímo ve hře | Sonnet | S | agent | odkaz z patičky |

## Fáze 11 – Playtest a ladění

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 11.0 | HOTOVO 22. 12. 2026 (souhlas potvrdil Josef). Ukázat hotovou hru Dárku pro Putina a získat souhlas se jménem, adresou a značením odkazů | — | S | Josef | písemný souhlas; do té doby je sbírka v konfiguraci vypnutá |
| 11.1 | Playtest s 10–15 lidmi mimo projekt | — | L | Josef | data z měření + poznámky |
| 11.2 | Vyhodnocení proti cílovým pásmům z GDD | Opus | M | agent + Josef | návrh úprav čísel |
| 11.3 | Úpravy vyvážení a UI podle playtestu | Sonnet | M | agent | druhé kolo playtestu v pásmech |

## Fáze 12 – Spuštění

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 12.1 | Český název a doména | — | S | Josef | doména míří na Cloudflare Pages |
| 12.2 | Náhled pro sdílení (obrázek, titulek, popis), sdílení výsledku | Sonnet | S | agent | náhled se zobrazí na Facebooku i X |
| 12.3 | Závěrečná revize celku: bezpečnost, tón, fakta, odkazy | Fable | M | agent | zpráva bez blokujících nálezů |
| 12.4 | Texty na sítě a tisková zpráva | Opus | S | agent + Josef | schváleno Josefem |
| 12.5 | Rozhodnutí o termínu vzhledem k dění na Ukrajině | — | S | Josef | datum |

## Po spuštění – denní režim

| # | Úkol | Model | Velikost | Kdo | Hotovo, když |
| --- | --- | --- | --- | --- | --- |
| 13.1 | Formát `data/denni/RRRR-MM-DD.json` a režim jedné noci | Sonnet | M | agent | hra umí načíst den |
| 13.2 | Denní úloha: přepis hlášení letectva do JSON a pull request | Haiku, kontrola Sonnet | M | agent | PR každé ráno, slučuje člověk |

## Co blokuje spuštění

1. Souhlas Dárku pro Putina nad hotovou hrou (11.0).
2. Ověřená čísla (10.1).
3. Schválené texty o obětech a sbírce (7.2) a překlady zkontrolované rodilými mluvčími (7.7).
4. Playtest v cílových pásmech (11.3).
5. Bezpečnostní revize bez nálezů vysoké závažnosti (9b.5) a zabezpečené účty (9b.6).

## Rizika plánu

- **Vyvážení se rozsype po přidání úderů a pomoci.** Proto fáze 1b běží nad simulací dřív než grafika.
- **Meshy nedá věrné vojenské modely.** Záloha: stylizované siluety, věrnost jen v kartách techniky.
- **Mobilní Safari.** Zvuk, dotyky a WebGL se tam chovají jinak, proto vlastní bod 8.4.
- **Odhad modelů je úsudek.** První týden práce ukáže, jestli Haiku a Sonnet na své úkoly stačí, tabulku pak uprav.
