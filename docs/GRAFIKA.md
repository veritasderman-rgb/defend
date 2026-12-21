# Grafika a 3D: seznam funkcí a návrh pro Opus 5.6

Stav k 21. 12. 2026. Priorita: **A** = před ukázkou partnerovi, **B** = před veřejným spuštěním, **C** = až potom. Velikost: S = krátká session, M = delší session, L = víc sessions. Priority a velikosti jsou odhad.

## Rozhodnutí, které navrhuju

1. Techniku modelovat kódem v Three.js, Meshy nechat jako zálohu pro stíhačku.
2. Mapu nechat ve 2D (PixiJS). Na telefonu je čitelnější a levnější na výkon.
3. 3D dát do karet techniky, do úvodu a do odvety.

Důvod pro kód místo Meshy: vzorek tří strojů v `ukazky/3d` má 8 až 11 tisíc trojúhelníků na model a popis všech tří zabere po kompresi 4 kB. Limit z GDD byl 1,5 MB na jeden model. Tvar jde opravit změnou čísla v kódu, nevzniká otázka licence na předlohu a hra nestahuje žádné soubory s modely. Cena: Three.js přidá zhruba 150 kB (gzip), načte se až s první kartou.

```
Fotky a rozměry ──► Opus 5.6 píše model ──► snímky ze 4 stran ──► Opus porovná s fotkou
 (Josef vybere)            ▲                                              │
                           └────────────── oprava ◄───────────────────────┤ nesedí
                                                                          ▼ sedí
                                     Josef schválí siluetu ──► karta, úvod, odveta
```

## 3D modely

| Model | Kde se použije | Stav | Priorita | Velikost |
| --- | --- | --- | --- | --- |
| Vrtulový Šáhed | karta hrozby, úvod | vzorek hotový, čeká na kontrolu proti fotkám | A | S |
| Záchytný dron | karta jednotky, úvod | vzorek hotový, čeká na kontrolu proti fotkám | A | S |
| Patriot, odpalovací zařízení | karta jednotky, rozkaz k palbě | vzorek hotový, čeká na kontrolu proti fotkám | A | S |
| Mobilní palebná skupina (pick-up s kulometem) | karta jednotky | chybí | A | M |
| Iskander-M | karta hrozby, balistický poplach | chybí | A | S |
| Proudový Šáhed | karta hrozby | chybí, vyjde z vrtulového | B | S |
| Návnada | karta hrozby | chybí | B | S |
| Střela s plochou dráhou letu | karta hrozby | chybí | B | S |
| Protidronové rakety | karta jednotky | chybí | B | M |
| Rušička (REB) | karta jednotky | chybí | B | S |
| Systém středního dosahu | karta jednotky | chybí | B | M |
| Stíhačka | karta jednotky, vzlet | chybí, nejtěžší tvar | B | L |
| FP-1 | odveta | chybí | B | S |
| Sklad dronů, letiště, rafinerie | odveta | chybí, teď jen siluety | B | M |
| Rozvodna, elektrárna, panelák | ranní škody, úvod | chybí | C | M |

## Funkce pro 3D

| Funkce | K čemu | Priorita | Velikost |
| --- | --- | --- | --- |
| Prohlížeč modelu: otáčení prstem, myší a šipkami | karta techniky | A | S |
| Karta techniky: model, tři fakta, cena, dosah | hráč pozná, co kupuje a co na něj letí | A | M |
| Líné načtení Three.js až s první kartou | první načtení se nezvětší | A | S |
| Záložní obrázek, když 3D nejde spustit | starý telefon, vypnuté WebGL | A | S |
| Noční nasvícení: měsíc, záře města, odlesky | jednotný vzhled všech modelů | A | S |
| Uvolnění paměti po zavření karty | telefon se nezahltí | A | S |
| Měřítko: silueta člověka vedle stroje | velikost je hned jasná | B | S |
| Pohyb částí: vrtule, zvednutí kontejnerů, kola | stroj působí živě | B | M |
| Nižší detail na slabém telefonu | plynulost | B | S |
| Snímek modelu jako ikona | ikona a model si odpovídají | B | S |
| Scéna odvety: let FP-1 k cíli, zásah, výpadek světel | závěr hry | B | L |
| Úvodní scéna: město v noci, sirény, světlomety | první dojem | B | L |
| Přiblížení z mapy na město při dopadu | tíha zásahu, bez záběrů na lidi | C | L |
| Rozřez stroje s popisky | poučení | C | M |

## Funkce pro mapu a rozhraní

| Funkce | Stav | Priorita | Velikost |
| --- | --- | --- | --- |
| Skutečný obrys země, reliéf, řeky, moře | hotovo | | |
| Světla měst, která po zásahu energetiky zhasínají | hotovo | | |
| Stopy střel, výbuchy, požáry do rána | hotovo | | |
| Dosah a nabíjení jednotek | hotovo | | |
| Rozložení pro počítač | hotovo | | |
| Omezený pohyb podle nastavení telefonu | hotovo | | |
| Vlastní ikony jednotek a hrozeb ve stejném stylu | část | A | M |
| Zvuk: siréna, výstřel, dopad, ticho ráno, vypínač | chybí | B | M |
| Obrázek výsledku ke sdílení | chybí | B | M |
| Světlomety a stopovky mobilních skupin | chybí | B | S |
| Počasí: mraky, sníh, mlha podle noci | chybí | B | M |
| Přechody mezi obrazovkami, svítání | část | B | S |
| Graf nocí v závěru: kolik letělo, kolik prošlo | chybí | B | S |
| Režim pro barvoslepé, kontrola kontrastu | chybí | B | S |
| Náhledový obrázek odkazu pro sociální sítě | chybí | B | S |
| Krátké video ze hry pro partnera a sítě | chybí | C | M |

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

### Postup ve třech krocích

1. **Karty techniky (A).** Tři vzorky zkontrolovat proti fotkám, dodělat Iskander a mobilní skupinu, vložit do nákupu a rozmístění. Výsledek: hráč vidí věrný model u pěti hlavních strojů.
2. **Odveta a úvod (B).** Dvě 3D scény na začátku a na konci. Výsledek: dvě místa, která si lidé zapamatují a budou sdílet.
3. **Zbytek modelů, zvuk, počasí, sdílení (B a C).**

## Podmínky, které se nemění

- Three.js je nová závislost. Přidá se v přesné verzi, přibalená do hry, nic se nestahuje z cizí domény. Vzorek v `ukazky/3d` si ho bere z CDN, a proto do hry nepatří.
- Modely jsou bez skutečných značek jednotek, čísel a jmen.
- Žádné záběry na lidi a mrtvé, žádná odměna za zničení.
- První načtení do 3 MB, 30 snímků za sekundu na telefonu střední třídy. Na skutečném telefonu to zatím nikdo nezměřil.
