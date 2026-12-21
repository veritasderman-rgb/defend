# Defend Ukraine – pravidla repozitáře

Prohlížečová hra o protivzdušné obraně Ukrajiny. Pět nocí, do 15 minut, cílem je dovést hráče na sbírku.

## Kde co je

- `docs/GDD.md` – herní design dokument. Zdroj pravdy pro pravidla a čísla.
- `docs/ARCHITEKTURA.md` – jak je kód rozdělený. Čti před každou změnou v `src/sim/`.
- `PLAN.md` – plán práce a přiřazení modelů.
- `docs/BEZPECNOST.md` – model hrozeb a závazná bezpečnostní pravidla. Čti před každou změnou v `src/ui/`, závislostech, CI a konfiguraci.
- `docs/GRAFIKA.md` – seznam 3D modelů a grafických funkcí s prioritami.
- `data/balance.json` – všechna herní čísla. Jediné místo, kde čísla žijí.
- `config/sbirka.json` – odkaz na sbírku Dárek pro Putina. Souhlas potvrdil Josef Pavlovic 22. 12. 2026, sbírka je zapnutá ve všech jazycích.
- `texty/<jazyk>.json` – všechny texty rozhraní. Jazyky: cs (výchozí a zdrojový), uk, en, fr, de, it.
- `src/sim/` – simulace bez DOM a bez grafiky. `src/ui/` – vykreslování a vstup.

## Závazná pravidla

1. **Čísla jen z `data/balance.json`.** Žádná herní konstanta napevno v kódu. Když číslo chybí, doplň ho do JSON a do GDD.
2. **Simulace je deterministická.** Stejné semínko a stejné příkazy dají stejný výsledek. V `src/sim/` se nesmí volat `Math.random`, `Date.now` ani nic z prohlížeče.
3. **Texty jen z `texty/<jazyk>.json`.** Žádný text napevno v kódu. Zdrojový jazyk je čeština: nový klíč vzniká v `cs.json` a ve stejném commitu se doplní do všech šesti jazyků. Test hlídá, že všechny soubory mají stejné klíče a proměnné. Čísla, měnu a data formátuje `Intl` podle jazyka.
4. **Oběti nejsou skóre.** Žádné body, zvuky ani efekty za mrtvé. Ranní hlášení je ukazuje střízlivě.
5. **Odveta míří na sklady dronů, letiště a rafinerie.** Nikdy na města.
6. **Hra nesmí jít vyhrát na 100 %.** Změna čísel, která to umožní, je chyba. Hlídá to `npm run balance`.
7. **Jméno partnera sbírky se ve hře neobjeví, dokud `config/sbirka.json` nemá `enabled: true`.** Novou adresu nebo jiného partnera zapíná jen Josef.
8. **Herní odměna nezávisí na skutečném daru.** Balíček pomoci dostane každý, kdo požádá.
9. **Správně je „Ukraine", ne „the Ukraine".**
10. **Bezpečnost má přednost před pohodlím** (podrobně `docs/BEZPECNOST.md`): žádný serverový kód, žádné zdroje z cizích domén, žádné `innerHTML`, `eval` ani inline skripty a styly, přesné verze závislostí, nová závislost jen se zdůvodněním. Uložená hra a parametry adresy jsou nedůvěryhodný vstup. Odkaz na sbírku jen z konfigurace a jen na povolenou doménu.

## Příkazy

- `npm run dev` – vývojový server
- `npm test` – testy simulace (Vitest)
- `npm run build` – statický výstup do `dist/`
- `npm run zkusebni` – celá hra v jednom souboru na vyzkoušení, do produkce nepatří
- `npm run balance` – roboti-hráči odehrají stovky her a vypíšou tabulku vyvážení

## Před commitem

`npm test` a `npm run build` musí projít. Commit zprávy česky.
