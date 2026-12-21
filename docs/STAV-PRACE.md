# Stav práce na 3D verzi

**Stav: ROZPRACOVÁNO** (změní se na HOTOVO, až bude vše níže odškrtnuté)
**Pracuje:** hlavní session, od 21. 12. 2026 21:10 UTC

## Zadání od Josefa (21. 12. 2026)

- Modely napsat kódem, Three.js, hra maximálně 3D, zajímavá, interaktivní a hodně akční.
- Zvuky vytvořit kódem. Hráč musí na první dobrou vědět, co má dělat.
- Na detaily a modely použít Blender (balíček `bpy` z PyPI funguje bez okna).

## Hotovo

- [x] 3D bojiště místo PixiJS (`src/ui/mapa/mapa.ts`, `src/ui/svet/`)
- [x] Modely všech strojů kódem (`src/ui/svet/modely.ts`), karty a náhledy (`prohlizec.ts`)
- [x] Pohled střelce, úvod a odveta ve 3D (`src/ui/svet/zemni.ts`)
- [x] Světlomet v pravidlech, GDD a robotech, tlačítko „Připravit za mě“
- [x] Zvuky a mluvené pokyny (`src/ui/zvuk/`), pruh s pokynem (`src/ui/ukol.ts`), texty v šesti jazycích

## Zbývá

- [x] Detailní modely z Blenderu (`tools/blender/`), napojit na karty, náhledy a kulomet střelce
- [x] Testy pro `ukol.ts`, světlomet a doporučené rozmístění
- [ ] Průchod hrou na šířku telefonu a počítače, 0 chyb v konzoli, kontrola všech jazyků
- [ ] `docs/ARCHITEKTURA.md`, `BEZPECNOST.md` (PixiJS → Three.js), `GRAFIKA.md`, `PREKLADY.md`, `PLAN.md`, `tools/prochazka.ts`
- [ ] `npm run zkusebni`, aktualizovat soukromou zkušební stránku, nový pull request z větve `3d-detaily`

## Pravidla převzetí

1. Převzít jen tehdy, když stav není HOTOVO a poslední commit ve větvi `3d-detaily` je starší než 75 minut.
2. Nejdřív změnit řádek „Pracuje“ a commit nahrát. Když GitHub nahrání odmítne, převzal to někdo jiný: skončit.
3. Commitovat a nahrávat aspoň jednou za 45 minut. Neslučovat do `main`, nic veřejně nenasazovat.
