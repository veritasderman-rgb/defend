# Licence a původ mapových dat

`src/ui/mapa/zeme.ts` je vygenerovaný soubor s obrysem Ukrajiny, pevniny a hranic. Ručně se neupravuje.

| Co | Zdroj | Licence |
| --- | --- | --- |
| Obrysy států a pobřeží | Natural Earth | volné dílo (public domain) |
| Převod do TopoJSON | balíček `world-atlas` 2.0.2 | ISC |

Balíček `world-atlas` není závislostí hry. Použil se jednou mimo repozitář a do kódu se dostaly jen souřadnice.

## Úprava hranic

Zdrojová data přiřazují Krym Rusku. V souboru je Krym sloučený s Ukrajinou, hranice tedy odpovídá mezinárodně uznanému stavu. Při každém dalším generování se tahle úprava musí udělat znovu a zkontrolovat na mapě.

## Postup

1. Načíst státy z `world-atlas` (`countries-50m.json`).
2. Najít polygon Krymu, odebrat ho Rusku a sloučit s Ukrajinou.
3. Oříznout na výřez mapy, zjednodušit body a zapsat jako čísla do `zeme.ts`.

Reliéf, řeky, světla měst a záře na mapě kreslí kód v `src/ui/svet/teren.ts` a `src/ui/mapa/`. Jsou ilustrační, nepocházejí z družicových snímků.

## Modely a zvuky

Modely v `src/ui/svet/modely.ts` a `ukazky/3d` jsou napsané kódem podle veřejně známých celkových rozměrů. Detailní verze v `src/ui/svet/blender/` vznikly z týchž dílů skriptem v Blenderu. Žádná cizí fotka, model ani textura v nich není. Krátké zvuky skládá kód za běhu.

## Hlasy, hudba a velké zvuky

Soubory v `src/ui/zvuk/nahravky/` vznikly 21. 12. 2026 v ElevenLabs na placeném účtu autora (tarif Creator). Hlasy jsou z veřejné knihovny ElevenLabs:

| Jazyk | Hlas |
| --- | --- |
| čeština | Jirka - Deep & Warm Commercial Voice |
| ukrajinština | Ostap - Grim Monster Hunter |
| angličtina | Jerry B. - Military Commander |
| francouzština | Roland Lescalde - Epic Narrator |
| němčina | Commander Brake |
| italština | MarcoTrox - Italian Pro Voice Actor |

Hudba (2 smyčky) a zvuky (siréna, klakson, stíhačka, Patriot, výbuch) jsou z téhož nástroje. Podmínky užití pro veřejnou hru se sbírkou má autor ověřit v aktuálních podmínkách ElevenLabs.
