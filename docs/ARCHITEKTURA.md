# Architektura

Dvě vrstvy, které o sobě vědí jen jedním směrem: `src/ui/` čte stav simulace a posílá jí příkazy, `src/sim/` o rozhraní neví nic.

```
data/balance.json ──► src/sim/ (čistý TypeScript, testy, roboti) ──► src/ui/ (Three.js, DOM)
texty/<jazyk>.json ────────────────────────────────────────────────► src/ui/
config/sbirka.json ────────────────────────────────────────────────► src/ui/
```

## Simulace (`src/sim/`)

- **Pevný krok 0,1 s.** Noc trvá 120 s, tedy 1 200 kroků. UI volá `step` podle skutečného času, roboti v cyklu.
- **Náhoda jen ze semínka** (`mulberry32`). Generátor je součást stavu.
- **Stav je prostý objekt**, dá se uložit jako JSON (uložení hry, přehrání záznamu).

### Stav

```ts
type Phase = 'brifink' | 'rozmisteni' | 'noc' | 'rano' | 'odveta' | 'konec';

interface GameState {
  rng: number;                 // stav generátoru
  night: 1 | 2 | 3 | 4 | 5;
  phase: Phase;
  time: number;                // sekundy od začátku noci, 0..120
  budget: number;              // dolary
  stock: { zachytne: number; protidronove: number; stredni: number; patriot: number }; // počet zásahů / střel
  targets: Target[];           // 12: 6 měst × (obytná čtvrť, energetický uzel), hp 0..10
  units: Unit[];               // 19 jednotek, typ, koridor, úsek, přebití, zákazy palby
  threats: Threat[];           // letící cíle
  spawnQueue: Spawn[];         // co ještě tuto noc přiletí a kdy
  mods: { drony: number; plocheDrahyNoc5: number };   // oslabení z úderů (0..0,32 a 0 nebo 0,25)
  aid: { requestedThisNight: Package | null; arriving: Package | null; delivered: number };
  strikes: { sklad: number; letiste: boolean; rafinerie: number };
  nasviceni: … | null;         // cíl, na který svítí světlomet, a do kdy
  pausesLeft: number;
  nightStats: NightStats;      // běžící noc
  history: NightStats[];       // odehrané noci
  ending: 'odveta' | 'ubraneno' | 'tezke-ztraty' | null;
}
```

### Veřejné rozhraní

```ts
createGame(seed: number, balance: Balance): GameState
command(state: GameState, cmd: Command): CommandResult   // ok nebo důvod odmítnutí
step(state: GameState): void                             // jeden krok 0,1 s, jen ve fázi 'noc'
visibleThreats(state: GameState): VisibleThreat[]        // co hráč vidí (návnady maskované)
briefing(state: GameState): Briefing                     // odhad rozvědky, 70% přesnost
```

Příkazy:

| Příkaz | Fáze | Co dělá |
| --- | --- | --- |
| `zadostOPomoc(balicek)` | brífink | jednou za noc, dorazí další ráno |
| `koupit(druh, pocetZasahu)` | rozmístění | záchytné drony po 30 000 $, protidronové rakety po 125 000 $ za zásah na skupinu |
| `stahnout(unitId)` | rozmístění | vrátí jednotku do zálohy; co zůstane v záloze, rozešle při startu noci `doplneniZalohy` |
| `rozmistit(unitId, koridor, usek)` | rozmístění | Patriot se místo úseku váže na město |
| `zacitNoc()` | rozmístění | vygeneruje `spawnQueue` |
| `presunout(unitId, koridor, usek)` | noc | jen mobilní skupina, přesun 5 s |
| `stihacka(threatId)` | noc | od 2. noci 2 vzlety za noc, každý až 3 cíle, mezi vzlety 30 s |
| `patriot(unitId, threatId, pocet 1\|2)` | noc | jen cíle mířící na město baterie |
| `zakazPalby(threatId, ano)` | noc | automatické jednotky cíl ignorují |
| `nasvitit(threatId)` | noc | světlomet zvedne na pár sekund šanci mobilních skupin a dá cíli přednost, svítí jen na jeden |
| `pauza()` | noc | nejvýš 3× za noc |
| `uder(cil)` | ráno | sklad, letiště, rafinerie podle GDD |
| `dalsiNoc()` | ráno | připíše příjem, bonus a balíček pomoci |
| `zaverecnaOdveta(cil)` | odveta | jen konec „Odveta" |

### Pravidla boje

- Koridor má 4 úseky, poloha cíle je číslo 0 až 4. Na 4 cíl dopadá.
- Cíl se při zrodu rozhodne, kam míří: obytná čtvrť, nebo energetický uzel (poměr v `balance.json`, v 5. noci víc na energetiku).
- Jednotka kryje úseky `usek` až `usek + dosah − 1`. Patriot kryje poslední úsek svého města. Stíhačky celou mapu.
- Automatická jednotka po přebití vystřelí na cíl ve svém dosahu, který je nejblíž městu a nemá zákaz palby. Spotřebuje zásobu a hodí kostkou podle tabulky účinnosti.
- REB hodí jednou za cíl při vstupu do svého úseku. Návnadu v tom úseku odhalí.
- Neodhalená návnada se v `visibleThreats` hlásí jako vrtulový Šáhed. Odhalí se sama po dosažení 3. úseku (poloha ≥ 2).
- Jedna ikona dronů je skupina 5 kusů. Zásah zničí celou skupinu. Statistiky se vedou ve skutečných kusech.

### Ráno

1. Uzavřít noc: statistiky, oběti podle modelu z GDD, kontrola odolnosti cílů.
2. Hráč smí poslat úder (nejvýš jeden na sklad za ráno).
3. `dalsiNoc()`: +1,1 mil. $, +50 000 $ za každý energetický uzel nad 50 %, doručení balíčku pomoci.
4. Po 5. noci: vyhodnocení konce podle GDD.

## Roboti (`src/bots/`)

Tři hráči nad stejným rozhraním jako UI: pasivní (rozmístí a nic neřeší), průměrný (reaguje s chybami a zpožděním), optimální (ignoruje návnady, šetří Patriot na balistiku, posílá údery). `npm run balance` odehraje 1 000 her na robota a vypíše úspěšnost, oběti, zbylý rozpočet a podíl konců.

Cílová pásma: průměrný robot 70–85 % zneškodněných cílů, optimální pod 95 %, konec „Odveta" u průměrného 15–25 %.

## Rozhraní (`src/ui/`)

- `mapa/mapa.ts` je 3D bojiště: terén, města, stroje, střely a klepání. Když WebGL nejde spustit, hraje se dál jen v tabulce. Obrysy země jsou v `mapa/zeme.ts` (původ v `docs/LICENCE-DAT.md`).
- `svet/` drží všechno ostatní ve 3D: `platno.ts` (jeden vykreslovač pro mapu i pozemní scény, rozlišení se samo snižuje podle plynulosti), `zemni.ts` (úvod, pohled střelce, odveta), `modely.ts` (stroje napsané kódem), `prohlizec.ts` (karty a náhledy), `castice.ts` a `kusy.ts` (hromadné kreslení).
- **Dvě úrovně modelů.** Jednoduchý model z kódu je vidět hned. Detailní z `svet/blender/*.json` se stáhne až ve chvíli, kdy je potřeba, a vymění ho (`detailni.ts`). Vyrábí je `tools/blender/`: `export-dily.ts` vypíše díly z `modely.ts`, `detaily.py` jim v Blenderu přidá zkosené hrany, detaily a zapečené stíny. Soubory JSON se ručně neupravují.
- `ukol.ts` vybírá jediný pokyn pro hráče (co teď udělat a kam ukázat). Je to čistá funkce nad stavem a má testy.
- `zvuk/zvuk.ts` skládá krátké zvuky za běhu přes Web Audio a pouští nahrávky (`zvuk/nahravky/`): hudbu pro přípravu a poplach, sirény, stíhačky. Hudba v noci sílí s počtem a blízkostí cílů.
- `zvuk/hlas.ts` pouští hlášky velitele v jazyce hry. Každý jazyk má složku se stejnými 41 soubory (hlídá test), stahuje se jen ten zvolený.
- `obrazovky/mesta.ts` je seznam šesti měst: v rozmístění počítadla + a −, v noci vzdálenost nejbližších cílů. Úsek koridoru hráč nevybírá, určuje ho `obvyklyUsek` v simulaci.
- Náhoda v efektech je jen v `src/ui/`, do simulace se nikdy nedostane.
- `step(state, udalosti?)` umí do pole zapsat výstřely, zásahy a dopady. Slouží jen k vykreslení efektů, hru neovlivní. Hlídá to `udalosti.test.ts`.
- `npm run zkusebni` sestaví hru do jednoho souboru na vyzkoušení. Na produkci se nenasazuje, má vložený skript.
- `npx tsx tools/prochazka.ts` projde sestavenou hru v prohlížeči, uloží snímky a selže při chybě v konzoli.
- Three.js kreslí mapu a boj, DOM kreslí brífink, nákup, ranní hlášení a závěr.
- Jedna obrazovka = jeden modul. Stav čte ze simulace každý snímek, sám si herní stav nedrží.
- Uložení: `GameState` do `localStorage` v try/catch po každé fázi.
- Měření: `udalost(nazev, data)` v `mereni.ts` řadí události do fronty `window.vaq`, kterou převezme skript Vercel Web Analytics (`/_vercel/insights/script.js`). Dokud není statistika v projektu na Vercelu zapnutá, skript se nenačte a nic se neposílá.
- Vysvětlení přicházejí postupně: před 1. nocí ovládání, před 2. stíhačky, před 4. balistické střely, kulomet v první volné chvíli první noci (`NOVINKY` v `noc.ts`).
- `obrazek.ts` kreslí v prohlížeči obrázek výsledku ke sdílení. Oběti na něm nejsou.

## Jazyky (`src/i18n/`)

- Šest jazyků: cs, uk, en, fr, de, it. Zdrojový je `texty/cs.json`.
- Výběr jazyka: parametr `?lang=` v adrese, pak uložená volba, pak `navigator.languages`, jinak angličtina. Přepínač je na úvodní obrazovce a v patičce.
- `t(klic, promenne)` vrací text, chybějící klíč spadne na angličtinu a pak na češtinu. Proměnné jsou ve složených závorkách.
- Čísla, dolary a data formátuje `Intl.NumberFormat` a `Intl.DateTimeFormat`. Množná čísla řeší `Intl.PluralRules` (čeština a ukrajinština mají víc tvarů), klíče s počtem mají tvary `_one`, `_few`, `_many`, `_other`.
- Jazykový soubor se načítá líně, do prvního načtení jde jen zvolený jazyk.
- Simulace jazyk nezná. Vrací jen klíče a čísla.
- Sbírka je v `config/sbirka.json` zvlášť pro každý jazyk, s výchozí položkou `default`. Každá položka má vlastní `enabled`.
- `<html lang>` se nastavuje podle jazyka, náhled pro sdílení má jazykové varianty.

## Testy

Každé pravidlo z GDD má test v `src/sim/__tests__/`. Povinné kontrolní body:

- součty plné obrany: 10 175 000 $, 85 a 61 skupin
- strop rozpočtu 7 900 000 $
- salva dvou střel Patriot zastaví balistický cíl v 80 % ±1 % z 10 000 pokusů
- žádost o pomoc z 5. brífinku nedorazí
- stejné semínko a příkazy dají stejný stav
- čtyři údery na sklad dají oslabení 32 % a pátý je odmítnut
- všech šest jazykových souborů má stejné klíče a v každém textu stejné proměnné jako čeština

## Účet zahraniční pomoci a pocit ohrožení

- `aid.zbyva` drží munici z balíčků, která ještě leží ve skladu. `vydejMunici` ji odebírá jako první a `NightStats.kusuPomoci` počítá, co zastavila. `kusuBezMunice` počítá cíle, které měla na dostřel nabitá jednotka s prázdným skladem (`Threat.bezMunice`) a které potom prošly. Na náhodu ani výsledek hry to vliv nemá.
- `doporucenaPomoc` vybere balíček, který se hodí na příští noc: Patriot na balistické střely, jinak střední dosah (nedá se koupit), pak záchytné drony.
- `doporucenyNakup` kupuje podle čekané spotřeby, záchytné drony napřed, zbytek na rakety.
- `src/ui/__tests__/pokyny.test.ts` hraje hru jen podle pokynů na obrazovce a hlídá, že rady hráče nevedou do prohry.
- `src/ui/obrazovky/hrozba.ts` je jen vzhled: poplach, otřes, rudý okraj, zprávy z měst, vibrace.
- Uložená hra má verzi 2, starší uložení se zahodí.
