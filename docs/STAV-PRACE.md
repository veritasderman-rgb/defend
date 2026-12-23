# Stav práce na 3D verzi

**Stav: HOTOVO** (23. 12. 2026; nasazeno na defend-five.vercel.app, čeká na Josefovu zkoušku na telefonu)
**Pracuje:** nikdo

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
- [x] Průchod hrou na šířku telefonu a počítače, 0 chyb v konzoli, kontrola všech jazyků
- [x] `docs/ARCHITEKTURA.md`, `BEZPECNOST.md` (PixiJS → Three.js), `GRAFIKA.md`, `PREKLADY.md`, `PLAN.md`, `tools/prochazka.ts`
- [x] `npm run zkusebni`, aktualizovat soukromou zkušební stránku, nový pull request z větve `3d-detaily`

## Pravidla převzetí

1. Převzít jen tehdy, když stav není HOTOVO a poslední commit ve větvi `3d-detaily` je starší než 75 minut.
2. Nejdřív změnit řádek „Pracuje“ a commit nahrát. Když GitHub nahrání odmítne, převzal to někdo jiný: skončit.
3. Commitovat a nahrávat aspoň jednou za 45 minut. Neslučovat do `main`, nic veřejně nenasazovat.

## Kola vylepšení 22. 12. 2026

- [x] Rozmístění po městech, stíhačky na rozkaz, velitel v šesti jazycích, hudba (PR #7)
- [x] Dárek pro Putina ve všech jazycích, účet zahraniční pomoci, letecký poplach, zprávy z měst, odpočet balistiky (PR #8)
- [x] Scéna odvety, výpadek proudu a požáry u kulometu, graf pěti nocí, žádost o pomoc jako hlavní krok brífinku, náhled odkazu, vibrace, telefon v noci nezhasne
- [x] Kratší čekání v noci, světlomet i pro záchytné drony, kamera se sama vrací, šest měst na jedné obrazovce, rady pro nákup a pomoc podle skutečné spotřeby, test hráče, který jen poslouchá pokyny
- [x] Nová krajina a moře, města z Blenderu, záření, panelové město u kulometu, zásoby jako ikony, na počítači karty Zásoby a Hlášení, klávesové zkratky
- [x] Kolo 8 (23. 12. 2026): závěr se sbírkou nahoře, obrázek výsledku, měření, rozmístění bez posouvání na počítači, poplach nezakrývá města, postupný návod, těžší první noc, cíle odvety a Šáhed z Blenderu
- [x] Web Analytics zapnuté v projektu defend na Vercelu (23. 12. 2026, základní varianta v ceně tarifu)
- [ ] Zkouška na skutečných telefonech, poslech zvuků, kontrola překladů rodilými mluvčími
