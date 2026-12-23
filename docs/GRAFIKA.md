# Grafika a 3D: stav a co zbývá

Stav k 21. 12. 2026, po přechodu na 3D. Priorita: **A** = před ukázkou partnerovi, **B** = před veřejným spuštěním, **C** = až potom. Priority jsou odhad.

## Jak to je

- Celá hra běží v Three.js: bojiště, úvod, pohled střelce, odveta, karty strojů.
- Každý stroj má dva modely. Jednoduchý je napsaný kódem a je vidět hned. Detailní vznikl z týchž dílů v Blenderu a stáhne se, až když je potřeba.
- Vzorek v `ukazky/3d` je překonaný, zůstává jen pro srovnání.

```
modely.ts ──► export-dily.ts ──► Blender (detaily.py) ──► blender/*.json ──► karta, náhled, kulomet, odveta
    │                                                                              ▲
    └────────────── jednoduchý model hned, na mapě vždycky ────────────────────────┘
```

## Modely

| Model | Kód | Blender | Kontrola proti fotkám |
| --- | --- | --- | --- |
| Mobilní palebná skupina | ano | ano | chybí |
| Tým záchytných dronů | ano | ano | chybí |
| Protidronové rakety | ano | ano | chybí |
| Rušička (REB) | ano | ano | chybí |
| Systém středního dosahu | ano | ano | chybí |
| Patriot | ano | ano | chybí |
| Stíhačka | ano | ano | chybí |
| Vrtulový Šáhed | ano | ano | 23. 12. 2026: rozměry 3,5 × 2,5 m a tvar trupu podle fotky na Wikipedii, znalec ještě neviděl |
| Proudový Šáhed | ano | ano | chybí |
| Návnada | ano | ano | chybí |
| Střela s plochou dráhou | ano | ano | chybí |
| Balistická střela | ano | ano | chybí |
| Záchytný dron | ano | ano | chybí |
| FP-1 | ano | ano | chybí |
| Střela protivzdušné obrany | ano | ano | chybí |
| Dvojkulomet střelce | ano | ano | chybí |
| Sklad dronů, letiště, rafinerie | ano | ano | ilustrační |
| Města | ne | ano | ilustrační |
| Energetické uzly | ano | ne | ilustrační |

## Hotové funkce

Otáčení modelu v kartě, náhledy strojů, líné načítání, záložní hra bez WebGL, nižší rozlišení na pomalém zařízení, světlomety a stopovky, výbuchy a požáry, světla měst zhasínající po zásahu, úvodní scéna, pohled střelce, let k cíli odvety, zvuky, mluvené pokyny, šipka na místo, kam klepnout, omezený pohyb podle nastavení telefonu.

## Zbývá

| Co | Priorita |
| --- | --- |
| Potvrzení siluet člověkem, který techniku zná | A |
| Zkouška na skutečných telefonech: plynulost, zahřívání, zvuk | A |
| Počasí podle noci: mraky, sníh, mlha | B |
| Režim pro barvoslepé, kontrola kontrastu | B |
| Měřítko v kartě: silueta člověka vedle stroje | B |
| Krátké video ze hry pro partnera | C |
| Rozřez stroje s popisky | C |

## V čem je Opus 5.6 lepší a jak to využít

Údaje jsou od Anthropicu z 21. 12. 2026 (https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6, https://www.anthropic.com/claude/opus). Část z nich jsou jeho vlastní měření, nezávislé potvrzení zatím nemám.

| Co se zlepšilo | Doklad | Využití ve hře |
| --- | --- | --- |
| Tvorba 3D tvarů kódem | BenchCAD 2.1 s nástroji 91,4 %, Opus 5.5 měl 65,3 % | modely techniky psané kódem |
| Prostorové vnímání | RoboDojo Sim 82,2 %, Opus 5.5 měl 39,4 % | proporce, kamera, světlo, skládání scén |
| Čtení obrazu | v prezentovaném testu složil puzzle 5 z 5, Opus 5.5 ani jednou | porovnání snímku modelu s fotkou, hledání chyb na obrazovkách |
| Simulace a vizualizace | uvedeno jako jedna z hlavních oblastí zlepšení | kouř, požáry, počasí, scéna odvety |
| Návrh rozhraní | tester ho vybral v 10 z 10 porovnání | karty techniky, závěr, sdílený obrázek |

**Kde nestačí.** Negeneruje fotky ani video, všechno kreslí kódem. V testu jednoho zákazníka našel jen 36 % chyb ve výkresech (předchůdce 19 %). Siluetu každého stroje proto musí potvrdit člověk, který techniku zná.

### Kdo co dělá

- **Opus 5.6:** modely, světlo, scény, vizuální kontrola snímků, vzhled karet.
- **Sonnet 5.6:** napojení karet na data, líné načítání, zvuk, obrázek ke sdílení, testy.
- **Haiku 5.5:** přepis textů do šesti jazyků, velikostní limity, úklid.
- **Josef:** výběr fotek s licencí, schválení siluet, zkouška na telefonu.

## Podmínky, které se nemění

- Three.js je přibalené do hry v přesné verzi, nic se nestahuje z cizí domény.
- Modely jsou bez skutečných značek jednotek, čísel a jmen.
- Žádné záběry na lidi a mrtvé, žádná odměna za zničení.
- První načtení do 3 MB, 30 snímků za sekundu na telefonu střední třídy. Na skutečném telefonu to zatím nikdo nezměřil.

## Doplněno 22. 12. 2026

- Cíle odvety mají oplocený areál, cestu, stožáry se světly a vozidla. Letiště má navíc hangáry a palivové nádrže, rafinerie potrubní most.
- Krajina pod odvetou: textura polí, smrky ze tří pater, lesní pásy. Obrana cíle střílí stopovkami, po zásahu cíl zčerná, zhasne a hoří.
- Panorama města u kulometu: nástavby a antény na střechách, televizní věž, výstražná světla. Bez proudu město zhasne, po zásazích v něm hoří.
- Závěr ukazuje pět nocí v pruzích: vlastní obrana, zahraniční pomoc, prošlo.

## Doplněno 22. 12. 2026 odpoledne

- **Krajina** je upečená předem (`tools/grafika/krajina.py`): zimní pole, lesy, řeky, reliéf a zvlášť světla sídel. Dvě velikosti, telefon stahuje menší. Kachovská nádrž je vypuštěná, tak jak je od června 2023.
- **Moře** se vlní a odráží měsíc, za okrajem mapy už není černá plocha.
- **Šest měst z Blenderu** (`tools/blender/mesta.py`), každé se stavbou, podle které se pozná: Lávra, Matka vlast a televizní věž, Deržprom, Menora a obloukový most, Dniproges, přístav s jeřáby a opera, lvovská radnice a katedrála. Jsou to zjednodušené siluety mimo měřítko.
- **Záření** (`src/ui/svet/zareni.ts`): světla, stopovky a výbuchy svítí do okolí. Na pomalém zařízení se nejdřív sníží rozlišení a pak se záření vypne.
- **Město u kulometu**: panelové domy s okny, lodžiemi a sněhem na střeše, ulice s lampami, domky, stromy a opar. Drony jsou zblízka detailní modely.
- **Oheň** má jazyky plamene. Sestřel ukáže počet zneškodněných, zaměřovač potvrdí zásah.

Měření v prohlížeči bez grafické karty: nová verze je zhruba dvakrát náročnější než předchozí. Na skutečném telefonu změřená není. První stažení na telefonu je do brífinku 2,8 MB, z toho 1 MB hudba.

## Doplněno 23. 12. 2026

- **Cíle odvety z Blenderu** (`cil-sklad`, `cil-letiste`, `cil-rafinerie` v `detaily.py`): sníh na střechách, žebra hangárů, bombardéry s motory a podvozkem, zábradlí a schodiště nádrží, potrubí. Každý má 0,8 až 1,2 MB a stáhne se jen ten, který je na obrazovce.
- Střely dopadají na konkrétní budovy a letadla, kamera před cílem skloní pohled a na výšku je scéna přes celou obrazovku.
- **Šáhed**: tlustší trup s tupým nosem a plynulým přechodem do křídla. Karta ukazuje drony s trojúhelníkovým křídlem seshora a bez teplého světla, které je barvilo na pískovou.
