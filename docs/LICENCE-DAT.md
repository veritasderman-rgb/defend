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

Reliéf, řeky, světla měst a záře na mapě kreslí kód v `podklad.ts`. Jsou ilustrační, nepocházejí z družicových snímků.

## Modely v `ukazky/3d`

Modely jsou napsané kódem podle veřejně známých celkových rozměrů. Žádná cizí fotka, model ani textura v nich není.
