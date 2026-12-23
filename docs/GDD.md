# Defend Ukraine – herní design dokument

Dec 21, 2026 · @Josef Pavlovic

## Záměr a zásady

Hráč velí pět nocí protivzdušné obraně Ukrajiny a zjistí, že ani dobrá obrana nezastaví všechno. Cílem je dovést ho na stránku sbírky s pochopením, proč obrana stojí víc než útok.

Hlavní sdělení: zhruba 80 % sestřelů je úspěch, a přesto něco dopadne. V noci na 19. 12. 2026 Ukrajina zneškodnila 126 ze 155 dronů a zásahy byly na 14 místech.

- **Nejde vyhrát na 100 %.** Maximální rozpočet pokryje asi 80 % plné obrany (viz Ekonomika).
- **Oběti nejsou skóre.** Ranní hlášení je ukazuje střízlivě, bez bodů a bez efektů.
- **Odveta míří na rafinerie, letiště a sklady paliva,** nikdy na města.
- **Čísla vycházejí z veřejných zdrojů.** Každá herní hodnota bez zdroje je v dokumentu označená jako herní.
- **Hráč:** uživatel na mobilu, který přišel ze sociálních sítí, v češtině, ukrajinštině, angličtině, francouzštině, němčině nebo italštině. Jedna hra do 15 minut.
- **Název:** pracovní „Defend Ukraine“ (bez členu). Český název je otevřený.
- **Jazyky:** šest, česky je zdrojový text (viz Ovládání, UI a technika).

## Herní smyčka a délka

Jedna hra má 5 nocí po 175 sekundách a závěr, dohromady asi 15 minut.

1. **Brífink (15 s).** Rozvědka odhadne počet cílů a hlavní směry. Je tu i tlačítko žádosti o zahraniční pomoc. Odhad je správný v 70 % případů (herní hodnota).
2. **Nákup a rozmístění (25 s, lze prodloužit).** Hráč doplní zásoby a rozdělí jednotky do koridorů.
3. **Noc (120 s).** Představuje dobu od 18:00 do 06:00, tedy 10 sekund na hodinu. Útok přichází ve třech vlnách po 40 sekundách, poměr cílů 30 / 30 / 40 %. Balistické střely přilétají vždy ve třetí vlně.
4. **Ranní hlášení (15 s).** Sestřely, zásahy, oběti, zbylé zásoby a rozpočet na další noc. Každému z 12 cílů se opraví 2 body odolnosti, nejvýš do 10. Bonus za energetiku se počítá ze stavu před opravou. Hráč tu může poslat úder do týlu a dorazí sem pomoc, o kterou požádal večer.

Během noci hráč přesouvá mobilní skupiny, posílá stíhačky a rozhoduje o každé střele Patriotu. Ostatní jednotky střílejí samy na cíle ve svém dosahu. Pauza je povolena třikrát za noc, vždy na 10 sekund.

Po páté noci následuje odveta (30 s) a obrazovka sbírky.

## Mapa a koridory

Mapa má 6 koridorů a 12 chráněných cílů, takže jednotek je vždy méně než míst, která je potřebují.

Každý koridor má 4 úseky od hranice k městu. Každé město má dva cíle: obytnou čtvrť a energetický uzel. Každý cíl má 10 bodů odolnosti. Každé ráno se každému z 12 cílů opraví 2 body, nejvýš do 10. Oprava je herní hodnota.

| Koridor | Skutečná odpaliště | Chráněné město | Váha |
| --- | --- | --- | --- |
| Sever | Brjanská a Smolenská oblast (Brjansk, Šatalovo), Ch-22/32 z Brjanské a Kalužské oblasti | Kyjev | 15 % |
| Severovýchod | Orelská a Kurská oblast (Orel, Kursk) | Charkov | 25 % |
| Východ | Rostovská oblast (Millerovo) | Dnipro | 25 % |
| Jihovýchod | okupovaná Doněcká oblast, Primorsko-Achtarsk | Záporoží | 10 % |
| Jih | okupovaný Krym (Hvardijske, Čauda) přes Černé moře | Oděsa | 20 % |
| Západ (obchvat) | žádné vlastní odpaliště, dlouhý průlet ze severu nebo z jihu | Lvov | 5 % |

Hlášení ukrajinského letectva uvádějí jen místa startu dronů a oblasti odpalu střel, ne trasy ani cíle. Přiřazení odpališť ke koridorům a váhy jsou herní návrh. Váhy vycházejí z četnosti míst v prosincových hlášeních. Balistické střely v prosinci 2026 startovaly z Brjanské, Kurské, Rostovské a Voroněžské oblasti. Ve hře míří do západního koridoru hlavně proudové drony a Ch-101, aby hráč viděl, že ani týl není bezpečný. Že útoky dosahují západu, dokládá zásah rozvoden ve Volyňské oblasti 11. 12. Trasy k Lvovu: \[Chybějící údaj - pozor\].

V Kyjevě jsou zvláštním cílem mosty přes Dněpr. Rusko na ně v prosinci 2026 mířilo opakovaně a 11. 12. na jeden zaútočilo dvakrát raketami (Zelenskyj). Ve hře se počítají k energetickému uzlu Kyjeva.

## Hrozby

Hra má pět typů cílů. Drony létají ve skupinách, jedna ikona na mapě znamená 5 skutečných kusů, střely jsou 1 : 1.

| Typ | Ikona = | Průlet koridorem | Škoda při zásahu | Reálná cena kusu |
| --- | --- | --- | --- | --- |
| Šáhed vrtulový (Geraň-2) | 5 ks | 30 s | 1 bod | 20 000 až 50 000 $ |
| Šáhed proudový (Geraň-3 až 5) | 5 ks | 15 s | 1 bod | kolem 80 000 $ |
| Návnada (Gerbera, Parodija) | 5 ks | 30 s | 0 bodů | kolem 10 000 $ |
| Střela s plochou dráhou letu (Ch-101) | 1 ks | 10 s | 2 body | 2 až 2,4 mil. $ |
| Balistická střela (Iskander-M) | 1 ks | 4 s | 3 body | 2,3 až 3 mil. $ (hra počítá 3 mil. $ jako horní mez) |

- **Proudový Šáhed** letí dvakrát rychleji než vrtulový. Reálná úspěšnost proti němu je kolem 50 %, proto na něj levná obrana ve hře nestačí.
- **Návnada** vypadá na radaru jako vrtulový Šáhed. Odhalí ji jednotka REB v témže úseku, jinak se pozná až ve 3. úseku.
- **Balistická střela** dává obraně 4 sekundy. Zastaví ji jen Patriot.

Časy průletu a body škody jsou herní hodnoty. Ceny jsou rozpětí z otevřených zdrojů a rozcházejí se. Geraň-3 se podle HUR už nevyrábí. Ruské zakázky na Iskander se liší podle varianty: Forbes Ukraine dřív počítal Ch-101 za 13 mil. $, ruské zakázky zveřejněné webem Militarnyi vycházejí na zhruba 2 mil. $. Hra používá novější, nižší čísla.

**Kvalifikovaný odhad ceny jednoho náletu:** noc na 19. 12. 2026 stála Rusko 18 až 20 mil. $. Počítáno 127 proudových dronů po 80 000 $, 28 ostatních po 35 000 $ a 3 Iskandery po 2,3 až 3 mil. $.

## Obrana

Hráč má 7 druhů jednotek a 19 kusů na 6 koridorů. Dva druhy munice se kupují, dva jsou jen z dodávek spojenců, tři nestojí nic.

| Jednotka | Kusů | Cena jednoho zásahu | Zásoba | Dosah | Přebití |
| --- | --- | --- | --- | --- | --- |
| Mobilní palebná skupina | 6 | 0 $ ve hře (reálně stovky dolarů za munici, můj odhad) | neomezená | 2 úseky | 10 s |
| Tým záchytných dronů | 4 | 30 000 $ (10 dronů po 3 000 $) | kupuje se | 2 úseky | 8 s |
| Protidronové rakety | 2 | 125 000 $ (5 raket po 25 000 $) | kupuje se | 2 úseky | 8 s |
| REB (rušení) | 2 | 0 $ | trvale | 1 úsek | bez |
| Komplet středního dosahu | 2 | nekupuje se (reálně 430 000 až 500 000 $ za střelu IRIS-T, 1 až 1,5 mil. $ za AMRAAM) | 10 střel + zahraniční pomoc | 3 úseky | 10 s |
| Letka stíhaček | 1 | 0 $ ve hře (reálně střela vzduch–vzduch 0,45 až 1,2 mil. $) | od druhé noci 2 vzlety za noc, každý 3 cíle; první noc nelétá | celá mapa | 30 s |
| Baterie Patriot | 2 | nekupuje se (reálně 3 až 5 mil. $ za střelu podle verze PAC-3, ve hře 4 mil. $) | 12 střel + zahraniční pomoc | jedno město | 5 s |

Účinnost jednoho zásahu podle typu cíle:

| Jednotka | Vrtulový | Proudový | Plochá dráha | Balistická |
| --- | --- | --- | --- | --- |
| Mobilní palebná skupina | 15 % | 10 % | 0 % | 0 % |
| Tým záchytných dronů | 45 % | 25 % | 0 % | 0 % |
| Protidronové rakety | 85 % | 55 % | 40 % | 0 % |
| REB (rušení) | 25 % | 10 % | 0 % | 0 % |
| Komplet středního dosahu | 80 % | 75 % | 80 % | 0 % |
| Letka stíhaček | 95 % | 85 % | 90 % | 0 % |
| Patriot, salva 2 střel | 95 % | 95 % | 95 % | 80 % |
| Patriot, 1 střela | 90 % | 90 % | 90 % | 45 % |

Procenta jsou herní hodnoty pro první playtest. Opírají se o čtyři doložené údaje:

- Záchytné drony mají úspěšnost mise přes 60 %. Číslo pochází od RNBO a Zelenského bez uvedené metodiky, podle The Times (přes The Insider) sestřelí drony PVO asi 45 % cílů. Na jeden Šáhed padnou až dva kusy po zhruba 3 000 $.
- Levná protiletadlová raketa stojí 20 000 až 30 000 $.
- Stíhačky Mirage hlásí 98 % zásahů proti dronům a střelám s plochou dráhou letu.
- Na balistickou střelu jsou potřeba aspoň dvě střely Patriot.

Ceny AIM-9X a AMRAAM z databáze MDAA jsou vedené pro pozemní NASAMS, ne pro stíhačky. Rozpětí 0,45 až 1,2 mil. $ za střelu vzduch–vzduch proto platí jako odhad.

Patriot použitý na dron hra dovolí, ale ukáže varování s poměrem nákladů zhruba 85 : 1.

### Světlomet a střelba od kulometu

Hráč může nasvítit jednu skupinu dronů. Klepne na ni na mapě, nebo na ni míří a střílí z pohledu střelce. Obojí dělá v pravidlech totéž (`svetlomet` v `balance.json`):

- Nasvícení trvá 5 sekund a drží se nejvýš jednoho cíle. Další klepnutí ho přesune.
- Kulomety a záchytné drony střílejí na nasvícený cíl přednostně a jejich šance na zásah stoupne o 20 procentních bodů (vrtulový Šáhed z 15 na 35 % u kulometů a ze 45 na 65 % u záchytných dronů). Světlomet je tak hlavní práce hráče: robot, který nesvítí a nic nerozkazuje, zneškodní asi polovinu cílů.
- Když hráč nemá co dělat (drony jsou daleko a neletí střela), běží čas třikrát rychleji (`casovani.zrychleniKlidu`). Jakmile se cíl dostane na dostřel, vrátí se na normální rychlost. Na výsledek noci to vliv nemá.
- Na střely s plochou dráhou letu a balistické střely světlomet nefunguje, kulomet je nezastaví.
- Míření v pohledu střelce rozhoduje jen o tom, na který cíl se svítí. O zásahu vždy rozhoduje simulace, takže stejné semínko a stejné příkazy dají stejný výsledek.

## Ekonomika

Hráč dostane za celou hru nejvýš 7,9 mil. $, plná obrana kupovanou municí by stála 10,175 mil. $. Rozpočet tedy pokryje nejvýš 78 %.

- **Start:** 2,3 mil. $.
- **Každé ráno:** +1,1 mil. $ (čtyřikrát, celkem 4,4 mil. $).
- **Bonus za energetiku:** +50 000 $ za každý energetický uzel nad 50 % odolnosti, nejvýš 300 000 $ za ráno a 1,2 mil. $ za hru.
- **Střely Patriot a středního dosahu** se za peníze koupit nedají. Přicházejí jen jako zahraniční pomoc.

Cena plné obrany, kdyby hráč střílel na každou skupinu včetně návnad a Rusko nebylo oslabené údery:

| Noc | Vrtulové a návnady (30 000 $ za skupinu) | Proudové (125 000 $ za skupinu) | Celkem |
| --- | --- | --- | --- |
| 1 | 21 skupin | 0 | 630 000 $ |
| 2 | 34 skupin | 0 | 1 020 000 $ |
| 3 | 13 skupin | 15 skupin | 2 265 000 $ |
| 4 | 6 skupin | 25 skupin | 3 305 000 $ |
| 5 | 11 skupin | 21 skupin | 2 955 000 $ |
| Celkem | 85 skupin | 61 skupin | 10 175 000 $ |

Rozdíl hráč dožene jednotkami zdarma (mobilní skupiny, rušení, stíhačky), tím, že nestřílí na návnady za 630 000 $, a údery do týlu.

## Údery do týlu: úspěch oslabuje další útoky

Každé ráno může hráč utratit ušetřený rozpočet za úder dronů FP-1 a zeslabit tím všechny zbývající noci. Kdo se ubrání levně hned od začátku, čelí slabším útokům.

| Cíl úderu | Cena | Účinek | Limit |
| --- | --- | --- | --- |
| Sklad a odpaliště dronů | 10 FP-1, 550 000 $ | −8 % dronů ve všech zbývajících nocích | jednou za ráno, nejvýš 4× za hru (−32 %) |
| Letiště bombardérů | 15 FP-1, 825 000 $ | −25 % střel s plochou dráhou letu v 5. noci (36 → 27) | jednou za hru |
| Rafinerie | 20 FP-1, 1 100 000 $ | žádné oslabení, počítá se do konce „Odveta“ | bez limitu |

- **Úder po 1. noci se vyplatí nejvíc:** ušetří 8 % z 9,245 mil. $ zbývající obrany, tedy asi 740 000 $ za 550 000 $. Po 4. noci už jen 236 000 $.
- **Ani se všemi čtyřmi údery nejde vyhrát na 100 %:** stojí 2,2 mil. $, na munici zbude 5,7 mil. $ a oslabené útoky by jí chtěly 7,7 mil. $.
- **Zdroj mechaniky:** samotná úspěšná obrana Rusko ve skutečnosti neoslabuje. Ukrajinská rozvědka (HUR) odhaduje ruskou výrobu na asi 3 000 proudových dronů Geraň-4 a Geraň-5 měsíčně. Útoky oslabují údery na sklady, letiště a rafinerie, proto je oslabení ve hře navázané na ně.
- Procenta oslabení jsou herní hodnoty.

## Zahraniční pomoc

V každém brífinku může hráč jednou požádat zahraniční dárce o pomoc. Žádost otevře kartu se skutečnou sbírkou a pomoc dorazí až další ráno.

| Balíček | Obsah | Reálná hodnota |
| --- | --- | --- |
| Záchytné drony | 100 kusů (10 zásahů) | 300 000 $ |
| Střední dosah | 8 střel | asi 3,6 mil. $ (IRIS-T po 450 000 $) |
| Patriot | 2 střely (1 salva) | 6 až 10 mil. $ (ve hře 8 mil. $) |

- **Jeden balíček na žádost,** hráč si vybírá. Za hru dorazí nejvýš 4 balíčky (žádosti z 1. až 4. noci).
- **Zpoždění je záměr.** Žádost z 5. brífinku už nestihne dorazit a hra to řekne: pomoc přišla pozdě.
- **Karta sbírky** říká jednou větou, že takhle pomoc přichází doopravdy, a má tlačítko „Přispět“ (nové okno) a „Zpět do hry“. Pod tlačítkem je napsané, na jaký web vede a že hra peníze nevybírá. Hra předem označí balíček, který se na příští noc hodí nejvíc.
- **Co pomoc zastavila.** Darovaná munice se střílí jako první a hra počítá, kolik cílů zastavila. Ráno to ukáže spolu s počtem cílů, které prošly kolem jednotek bez munice. V závěru je součet za celou hru.
- **Herní odměna nezávisí na skutečném daru.** Hra dar neumí ověřit a nesmí vypadat jako placená výhoda. Balíček dostane každý, kdo požádá.

Ve skutečnosti se obrana a dálkové údery neplatí z jedné kasy. Společný rozpočet je herní zjednodušení a závěrečná obrazovka to řekne.

## Scénáře pěti nocí

Každá noc přidá jeden nový problém a její velikost odpovídá skutečnému náletu z prosince 2026. Počty jsou základ před oslabením údery, ve skutečných kusech, v závorce v ikonách na mapě.

| Noc | Předloha | Vrtulové | Proudové | Návnady | Plochá dráha | Balistické | Co noc učí |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1. 12.: 105 dronů | 105 (21) | 0 | 0 | 0 | 0 | Rozmístění do koridorů |
| 2 | herní, 170 dronů | 120 (24) | 0 | 50 (10) | 0 | 0 | Nestřílet na všechno |
| 3 | 16. 12.: 140 dronů, z toho 75 proudových, a balistické střely | 40 (8) | 75 (15) | 25 (5) | 0 | 0 | Levná obrana nestačí |
| 4 | 19. 12.: 155 dronů a 3 balistické střely | 15 (3) | 125 (25) | 15 (3) | 0 | 3 | Kdy pustit Patriot |
| 5 | 11. 12.: 158 dronů (107 proudových), 33 Ch-101, 3 Ch-22/32, balistické střely a Zirkony | 30 (6) | 105 (21) | 25 (5) | 36 | 8 | Všechno najednou, cíl energetika |

- **Pořadí je výukové, ne historické.** Skutečný nálet z 1. 12. měl 86 proudových dronů ze 105. První noc ve hře je záměrně jen vrtulová. Skutečný výsledek té noci, 76 zneškodněných ze 105 (72 %), stojí v ranním hlášení vedle výsledku hráče.
- **16. 12. ve skutečnosti** letěly i balistické Iskander-M/S-400 z Brjanské a Rostovské oblasti, počet hlášení neuvedlo. Nula balistických střel ve 3. noci je herní volba.
- **Rozdělení na vrtulové drony a návnady** ve 3. až 5. noci je herní. Zdroje uvádějí jen celkový počet a podíl proudových.
- **11. 12. ve skutečnosti:** letectvo hlásilo 34 sestřelených střel (29 Ch-101, 2 Ch-22/32, 3 balistické) a 130 zneškodněných dronů. Vedle Iskanderů uvedlo i střely Zirkon, bez počtu, a u 7 střel se dopad ještě upřesňoval. Počet vypuštěných balistických střel neuvedlo, jisté je jen nejméně 3. Celkem tedy letělo nejméně 39 střel (33 Ch-101, 3 Ch-22/32, nejméně 3 balistické). Osm balistických ve hře je herní hodnota. Prezident Zelenskyj ráno mluvil o 28 střelách, pozdější hlášení letectva dává nejméně 36 střel s plochou dráhou letu.
- **Balistických střel je za hru 11.** Počáteční zásoba 12 střel Patriot stačí při salvách po dvou na 6 z nich. Každý balíček pomoci přidá jednu salvu.
- **36 střel s plochou dráhou letu v 5. noci** je víc než počáteční zásoba 10 střel středního dosahu. Bez balíčků pomoci a úderu na letiště jich většina projde.

## Škody, oběti a vyhodnocení

Hra končí jedním ze tří konců podle dvou čísel: kolik z 12 cílů má po páté noci aspoň 50 % odolnosti a kolik rozpočtu zbylo.

| Konec | Cíle nad 50 % | Zbylý rozpočet | Co hráč uvidí |
| --- | --- | --- | --- |
| Odveta | 7 a více | 550 000 $ a více | Úder na rafinerii, pak sbírka |
| Ubráněno | 7 a více | méně než 550 000 $ | Města stojí, na odvetu nezbylo, pak sbírka |
| Těžké ztráty | méně než 7 | libovolný | Bilance škod a obětí, pak sbírka |

**Zásah.** Cíl, který doletí, ubere bodů podle tabulky hrozeb. Každé ráno se každému z 12 cílů opraví 2 body odolnosti, nejvýš do 10 (herní hodnota). Energetický uzel pod 50 % nepřináší ranní bonus, bonus se počítá ze stavu před opravou. Obytná čtvrť pod 50 % zvyšuje oběti dalších zásahů o polovinu (herní hodnota).

**Oběti při zásahu obytné čtvrti** (herní model ke kalibraci):

| Co dopadlo | Mrtví | Zranění |
| --- | --- | --- |
| Skupina dronů | 1 na každé dvě skupiny | 2 |
| Střela s plochou dráhou letu | 1 | 3 |
| Balistická střela | 2 | 6 |

Model je seřízený na dvě skutečné noci za předpokladu, že polovina zásahů míří na obytné čtvrti. 19. 12. 2026 prošlo 29 dronů a o sestřelu 3 balistických střel hlášení mlčí. Regiony hlásily nejméně 4 mrtvé a 16 zraněných (součet regionů, jediný zdroj). Pokud prošly všechny 3 balistické střely, model dává 4 až 5 mrtvých a asi 15 zraněných, bez nich 1 až 2 mrtvé a asi 6 zraněných. 11. 12. 2026 prošlo 28 dronů a nejméně 5 střel s plochou dráhou letu (4 Ch-101, 1 Ch-22/32), počet balistických je neznámý. Zemřelo 5 lidí a 11 bylo zraněno. Model bez balistických střel dává asi 4 mrtvé a 13 zraněných. Zásah energetického uzlu oběti nepočítá, ukáže počet měst bez proudu.

**Ranní hlášení** má pět řádků: zneškodněno z celkem (a procento), zásahy podle měst, mrtví a zranění, spotřebovaná munice v dolarech, rozpočet na další noc. Vedle procenta stojí skutečné číslo z noci, která byla předlohou.

## Odveta a obrazovka sbírky

Velké tlačítko sbírky je ve hře dvakrát: po žádosti o zahraniční pomoc v brífinku a na konci. Drobný odkaz je v ranním hlášení a v patičce.

**Závěrečná odveta (30 s, jen konec „Odveta“).** Hráč pošle zbylý rozpočet na jeden ze tří cílů z tabulky úderů do týlu. Zásah se ukáže krátkou animací a jednou větou o tom, co úder znamená pro ruské zásobování.

**Obrazovka sbírky** ukáže čtyři čísla a jedno tlačítko:

- Úspěšnost hráče vedle skutečných 81 % z noci na 19. 12. 2026 (126 ze 155 dronů).
- Kolik jeho obrana stála v dolarech a kolik stály útoky Rusko (pro 19. 12. odhadem 18 až 20 mil. $).
- Co ta cena znamená v kusech: záchytný dron za 3 000 $, střela Patriot za 4 mil. $.
- Kolik balíčků zahraniční pomoci hráč dostal a kolik cílů munice z nich zastavila.
- Kolik lidí po 30 $ zaplatí jeden záchytný dron (`pomoc.prikladDaruUSD`).

Tlačítko „Přispět“ vede na stránku sbírky v novém okně. Hra sama peníze nevybírá. Sbírka je pro každý jazyk zvlášť. Pod ním jsou dvě menší volby: sdílet výsledek a hrát znovu.

**Měření:** odkaz z karty pomoci a odkaz ze závěru mají různé značení, aby bylo vidět, který z nich lidi na sbírku přivádí.

**Partner sbírky** je Dárek pro Putina (Nadační fond pro Ukrajinu, IČO 17964687). Souhlas potvrdil Josef Pavlovic 22. 12. 2026. Čeština vede na `www.darekproputina.cz`, němčina na `weaponstoukraine.com/de`, ostatní jazyky na `weaponstoukraine.com/en`, protože web sbírky ukrajinskou, francouzskou ani italskou verzi nemá. Odkazy nesou značení `utm_source=defend-ukraine` a místo ve hře v `utm_campaign`.

**Pocit ohrožení.** Noc začíná vyhlášením poplachu přes celou mapu s jednou větou o lidech v krytu. Po dopadu se obraz otřese a přijde krátká zpráva z města. Okraj obrazu rudne, jak se cíle blíží, u balistické střely běží odpočet do dopadu. Zprávy jsou napsané pro hru a hra to na stránce „Kde hra zjednodušuje“ říká. Skutečný výsledek předlohové noci je v ranním hlášení. Kdo má v systému omezené animace, otřesy ani pulzování neuvidí.

## Ovládání, UI a technika

Hra je statický web ve 3D: bojiště nad Ukrajinou, pohled střelce u kulometu, otočné modely v kartách a let odvetných dronů. Tabulka koridorů pod bojištěm umí totéž a slouží i tam, kde 3D nejde spustit.

**Ovládání**

- Rozmístění: přetažení jednotky do úseku koridoru.
- Noc: klepnutí na mobilní skupinu a na nový úsek ji přesune (přesun trvá 5 s). Klepnutí na cíl a na stíhačky nebo Patriot vydá rozkaz.
- Ostatní jednotky střílejí samy, hráč jim může jen zakázat palbu na označenou skupinu (kvůli návnadám).
- Na počítači totéž myší, mezerník je pauza.
- Noc jde zrychlit na dvojnásobek. Noc trvá asi dvě minuty, při dvojnásobku asi minutu.
- Každý výstřel, zásah a dopad je na mapě vidět. Města po zásahu energetiky ztmavnou, požáry hoří do rána.

**Obrazovka noci** má čtyři stálé prvky: mapu, hodiny 18:00–06:00, rozpočet se zásobami a lištu jednotek. Nic dalšího.

**Technika**

| Vrstva | Volba | Proč |
| --- | --- | --- |
| Sestavení | Vite + TypeScript | Statický výstup, žádný server |
| 3D bojiště, pohled střelce, karty | Three.js | Jedna knihovna na všechno, načte se zvlášť |
| Modely | Napsané kódem (`src/ui/svet/modely.ts`) | Nic se nestahuje, tvar se opraví změnou čísla, žádná licence na předlohu |
| Zvuky | Web Audio, počítané v prohlížeči (`src/ui/zvuk/`) | Nic se nestahuje, žádná licence |
| Mluvené pokyny | Hlas nainstalovaný v zařízení | Nic se neposílá na cizí server |
| Hosting | Cloudflare Pages, bezplatný tarif | Neomezený přenos dat. Přenos se neplatí, takže útok zahlcením nevyrobí účet |
| Měření | Vercel Web Analytics (skript z téže domény) + vlastní události | Bez cookies lišty |
| Žebříček | V první verzi se nestaví | Bezpečnost: byl by jediná část se serverem a daty od cizích lidí |

**Bezpečnost**

Hra je jen statický web bez serveru, databáze a účtů. Platí přísná CSP a odkaz na sbírku se skládá jen z konfigurace a jen na povolenou doménu. Celý návrh je v `docs/BEZPECNOST.md`.

**Jazyky**

Hra má šest jazyků: čeština (zdrojová), ukrajinština, angličtina, francouzština, němčina a italština. Jazyk se vybírá v tomto pořadí: parametr `?lang=`, uložená volba hráče, jazyk prohlížeče, jinak angličtina. Sbírka je pro každý jazyk zvlášť. Ukrajinskou verzi musí před spuštěním zkontrolovat rodilý mluvčí.

**Datové limity (cíle návrhu)**

- První načtení do 3 MB, hratelné do 5 sekund na mobilních datech.
- Jeden model do 1,5 MB po kompresi, načítá se až při otevření karty.
- Modelů 8: vrtulový a proudový Šáhed, Iskander-M, záchytný dron, mobilní skupina, Patriot, stíhačka, FP-1.
- Boj běží na 30 snímcích za sekundu i na telefonu střední třídy.

**Měřené události:** start hry, dokončená noc 1 až 5, typ konce, klik na sbírku, sdílení. Cíl návrhu: na sbírku klikne aspoň 5 % hráčů, kteří hru dohrají.

**Denní režim (druhá verze):** jedna noc se skutečnými čísly z hlášení ukrajinského letectva za předchozí den. Data jako jeden soubor JSON, aktualizovaný jednou denně.

## Otevřené otázky a playtest

Před stavbou je potřeba rozhodnout pět věcí a první playtest má ověřit pět čísel.

**Rozhodnout**

- [ ] Souhlas partnerů nad hotovou hrou: Dárek pro Putina (čeština) a UNITED24, kampaň Sky Defense (ostatní jazyky), vždy s cílovou adresou odkazu.
- [ ] Český název hry a doména.
- [ ] Trasy k Lvovu pro západní koridor.
- [ ] Co s hrou při příměří: Rusko oznámilo tři 48hodinová příměří, 23.–25. 12., 30. 12.–1. 1. a 5.–7. 1., vždy od 23:01 kyjevského času (Kyiv Independent). Al Jazeera uvádí 24.–26. 12. Dodržení je neověřeno. Denní režim by v těchto dnech nemusel mít data, základní hra je neovlivněna.
- [ ] Kontrola ukrajinské verze rodilým mluvčím před spuštěním.

**Ověřit playtestem**

- [ ] Průměrný hráč zneškodní 70 až 85 % cílů. Pod 60 % je hra frustrující, nad 90 % ztrácí sdělení.
- [ ] Konec „Odveta“ získá 15 až 25 % hráčů při první hře.
- [ ] Noc 120 s se dá uhrát jedním prstem bez pauzy aspoň v prvních dvou nocích.
- [ ] Oběti v ranním hlášení řádově odpovídají skutečným nocím (kalibrační bod 19. 12.).
- [ ] Hru dohraje aspoň polovina těch, kdo dokončí první noc.

Cílová pásma jsou návrh, ne změřená data.

- [ ] Úder po 1. noci nesmí být vždy správná volba. Pokud ho v playtestu zvolí přes 80 % hráčů, zdražit ho nebo snížit účinek z 8 na 6 %.
- [ ] Na kartu sbírky klikne z brífinku aspoň 10 % hráčů a hru potom dohrají.

**Výsledek robotů** (300 her na robota, hodnoty jsou z automatických hráčů, ne od lidí):

- Průměrný robot zneškodní 83,0 % cílů. Konec Odveta získá 24,0 %, Ubráněno 39,0 % a Těžké ztráty 37,0 % her. Obě čísla jsou v cílovém pásmu.
- Optimální robot zneškodní 84,9 % cílů a konec Odveta získá v 94,7 % her. Průměrný 80,0 % a 22,3 %, obojí v cílovém pásmu.
- Pasivní robot, který jen kupuje levnou munici a nic nerozkazuje, zneškodní 48,3 % cílů.
- Nejlepší jednotlivá hra zneškodnila 93,1 % cílů. Celou hru bez průniku neodehrál žádný robot.
- 22. 12. 2026 se čísla zpřísnila. V prvních dvou nocích dřív neproniklo skoro nic a hráč většinu času jen čekal. Druhá noc je proto větší, kulomety a záchytné drony samy trefují méně a světlomet jim pomáhá víc.
- 23. 12. 2026: hráč, který jen poslouchal pokyny, zneškodnil první noc 93 % cílů, skutečná obrana 72 % (76 ze 105). Letka stíhaček proto létá až od druhé noci (`jednotky.stihacka.vzletyPodleNoci`) a světlomet přidává 20 bodů místo 30. Stejný hráč teď první noc zneškodní 85 %. Hráč se navíc první noc učí o jednu věc míň.

**Stále chybí:** počet balistických střel vypuštěných 11. 12., cena střely Ch-32 a munice mobilních skupin (v dokumentu je můj odhad). Cena Ch-22 je asi 1 mil. $ (Forbes Ukraine, 2024).

## Zdroje čísel

Reálná čísla pocházejí z výsledků vyhledávání z 21. 12. 2026. Články jsem nečetl celé, před zveřejněním hry je potřeba každé číslo ověřit v původním textu.

| Údaj | Zdroj |
| --- | --- |
| 1. 12.: 105 dronů, z toho 86 proudových | [Ukraine desk note, Óskar Hallgrímsson](https://oskarhallgrimsson.substack.com/p/ukraine-desk-note-1-december-2026) |
| 16. 12.: 140 dronů, 75 proudových, 116 zneškodněno | [Censor.net](https://censor.net/en/news/4038935/enemy-attacked-ukraine-with-ballistic-missiles-and-140-drones-116-uavs-were-shot-down-air-force), [UNN](https://unn.ua/en/news/russia-attacked-ukraine-with-ballistic-missiles-over-80percent-of-the-drones-were-destroyed) |
| 19. 12.: 155 dronů, 127 proudových, 3 balistické, 126 zneškodněno, 14 míst zásahu | [LB.ua](https://en.lb.ua/news/2026/12/19/55260_russia_attacks_ukraine_overnight.html), [Censor.net](https://censor.net/en/news/4039513/russian-night-attack-on-december-19-air-defense-destroyed-and-suppressed-126-enemy-uavs) |
| 19. 12.: nejméně 4 mrtví a 16 zraněných (součet regionů); zmínka o vánočním příměří | [N Globe](https://nglobenews.com/en/article/ukraine-russia-overnight-barrage-155-drones-three-missiles-four-killed-2026-12-19) |
| 11. 12.: přes 150 dronů a 28 střel, dva zásahy mostu v Kyjevě | [Ukrinform](https://www.ukrinform.net/rubric-ato/4194175-russia-attacks-kyiv-and-12-ukrainian-regions-overnight-with-over-150-drones-28-missiles.html) |
| Záchytný dron kolem 3 000 $, až dva na Šáhed | [The Insider](https://theins.press/en/politics/293341) |
| Šáhed až 50 000 $, levná raketa 20 000 až 30 000 $ | [Ukrajinska pravda](https://www.pravda.com.ua/eng/news/2026/04/23/8031503) |
| Úspěšnost mise záchytných dronů přes 60 % | [RNBO Ukrajiny](https://www.rnbo.gov.ua/en/Diialnist/7375.html) |
| Poměr nákladů 85 : 1 při použití Patriotu na dron | [Defense News](https://www.defensenews.com/global/europe/2026/03/05/novel-interceptor-drones-bend-air-defense-economics-in-ukraines-favor/) |
| Proudové drony: úspěšnost kolem 50 %, dvojnásobná rychlost | [Steptoe](https://www.steptoe.com/en/news-publications/stepwise-risk-outlook/ukraines-air-defense-disadvantage-outlook-for-us-defense-exports-and-interceptor-investment.html) |
| Střela Patriot 3 až 5 mil. $ podle verze PAC-3 (Kyiv Post: asi 4 mil. $) | [Kyiv Post](https://www.kyivpost.com/post/87203) |
| Dvě střely Patriot na balistický cíl | [Kyiv Independent](https://kyivindependent.com/kyivs-air-defense-increasingly-under-pressure-amid-missile-shortage) |
| Mirage: 98 % zásahů | [CEPA](https://cepa.org/article/ukraines-air-defenses-world-class-and-improving/) |
| FP-1 za 55 000 $ | [Tom’s Hardware](https://www.tomshardware.com/tech-industry/drones/ukraines-55000-plywood-drone-flew-2500-km-and-shut-down-russias-largest-oil-refinery) |
| Cloudflare Pages: neomezený přenos dat | [Cloudflare](https://www.cloudflare.com/products/pages) |
| Dárek pro Putina: 385,3 mil. Kč k 13. 11. 2026 | [Expats.cz](https://www.expats.cz/czech-news/article/a-gift-for-putin-keeps-on-giving-czech-donors-surpass-last-year-s-ukraine-total) |

Ceny a údaje dohledané dodatečně:

| Údaj | Zdroj |
| --- | --- |
| Proudový Šáhed kolem 80 000 $, dvojnásobek vrtulového | [IEEE Spectrum](https://spectrum.ieee.org/jet-powered-shahed-drone) |
| Vrtulový Šáhed 20 000 až 50 000 $ | [United24 Media](https://united24media.com/latest-news/new-russian-jet-drone-mimics-cruise-missile-and-its-already-hitting-ukrainian-cities-10315) |
| Návnada Gerbera kolem 10 000 $ | [Institute for Science and International Security](https://isis-online.org/isis-reports/detail/russian-decoy-drones-that-depend-on-western-parts-pose-a-great-challenge) |
| Ch-101 a Kalibr kolem 2 mil. $ podle ruských zakázek | [Militarnyi](https://militarnyi.com/en/articles/from-kalibr-to-kinzhal-how-much-do-russian-missiles-really-cost/), [United24 Media](https://united24media.com/latest-news/what-it-costs-russia-to-bomb-ukraine-from-iskander-to-kinzhal-12779) |
| Starší odhady Forbes Ukraine: Ch-101 13 mil. $, Iskander 3 mil. $, Ch-22 1 mil. $ | [Ukrajinska pravda](https://pravda.com.ua/eng/news/2024/01/2/7435545) |
| Střela IRIS-T SL 430 000 až 500 000 $, AMRAAM 1 až 1,5 mil. $ | [Norsk Luftvern](https://norskluftvern.com/2026/01/03/air-defense-systems-cost-database-acquisition-interceptor-and-lifecycle-costs/) |
| Ceny střel vzduch–vzduch (IRIS-T 450 000 $, AIM-9X 1,18 mil. $) | [Missile Defense Advocacy Alliance](https://www.missiledefenseadvocacy.org/missile-defense-systems/missile-interceptors-by-cost/) |
| Ruská výroba 3 000 proudových dronů měsíčně | [Euromaidan Press](https://euromaidanpress.com/2026/08/12/russia-geran-drones-production) |
| 11. 12.: 158 dronů (107 proudových), 33 Ch-101, 3 Ch-22/32; sestřeleno 34 střel a 130 dronů | [Ukrinform](https://www.ukrinform.net/rubric-ato/4194191-air-defenses-down-34-missiles-130-drones-in-russian-overnight-attack-on-ukraine.html), [UNN](https://unn.ua/en/news/russia-launched-more-than-three-dozen-missiles-at-ukraine-including-zircon-missiles-ballistic-missiles-were-shot-down-details-from-the-ukrainian-air-force) |
| 11. 12.: 5 mrtvých a 11 zraněných | [LB.ua](https://en.lb.ua/news/2026/12/11/53949_russia_attacks_ukraine_28.html) |

## Doplněné herní hodnoty

Hodnoty, které GDD neuvádí a simulace je potřebuje. Jsou v `data/balance.json` a vyjmenované v poli `herniHodnoty`. Všechny jsou herní, bez zdroje.

| Klíč v `balance.json` | Hodnota | K čemu |
| --- | --- | --- |
| `cile.pomerObytnaPodleNoci` | 0,5 / 0,5 / 0,5 / 0,5 / 0,3 | Podíl cílů mířících na obytné čtvrti. Zbytek míří na energetiku, v 5. noci je to 70 %. |
| `koridory.hlavniPodil`, `koridory.pocetHlavnichSmeru` | 0,6 a 2 | Dva hlavní směry noci dostanou dohromady 60 % cílů, zbylé čtyři koridory 40 %. Koridor si každý cíl vybírá náhodně váženě. Brífink ukazuje hlavní směry. |
| `rozvedka.chybaPoctu` | 0,3 | Když rozvědka s 30% pravděpodobností netrefí počet, odhad je o 30 % nižší nebo vyšší. Počet a směry se rozhodují nezávisle, každé s přesností 70 %. Chybný směr znamená, že jeden z hlavních směrů je v odhadu nahrazen jiným. |
| `hrozby.*.cenaKusu` | 35 000 / 80 000 / 10 000 / 2 200 000 / 3 000 000 $ | Reprezentativní cena kusu uvnitř rozpětí ze zdrojů. Používá se jen v textech a při počítání nákladů Ruska. |
| `jednotky.*.vychoziRozmisteni` | viz soubor | Rozmístění jednotek na začátku 1. noci, aby mapa nebyla prázdná. Mobilní skupiny jsou po jedné v každém koridoru, ostatní jednotky v prvních koridorech. |
| `jednotky.mobilni.realnaCenaZasahu` | 300 $ | GDD říká jen „stovky dolarů“. Počítá se do ranního hlášení jako spotřebovaná munice. |
| `jednotky.stihacka.realnaCenaZasahu` | 800 000 $ | Střed rozpětí 0,45 až 1,2 mil. $ za střelu vzduch–vzduch. |
| `cile.opravaZaRano` | 2 body | Ranní oprava každého z 12 cílů, nejvýš do 10. Bonus za energetiku se počítá před opravou. |
| `konce.cileMin` | 7 z 12 | Nejmenší počet cílů s odolností aspoň 50 % pro konce Odveta a Ubráněno. |
| `konce.odolnostMin` | 5 bodů z 10 | GDD říká „nad 50 %“ i „aspoň 50 %“. Simulace všude používá jednu hranici: cíl s odolností 5 a více je v pořádku. Platí pro bonus za energetiku, zvýšené oběti pod hranicí i počítání cílů na konci. |
| `udery.posledniRanoZakaz` | ano | Po 5. noci se údery na sklad a letiště už nedají poslat (nemají komu uškodit). Rozpočet jde do závěrečné odvety. |

Pravidla simulace, která GDD jen naznačuje:

- Noc má tři vlny po 40 s a poslední zrod nastane nejpozději v 120. sekundě. Noc skončí, až je čas aspoň 120 s a na mapě už nic nelétá, takže poslední vlna může doletět po 120. sekundě.
- Střela Patriotu se objednává ručně na cíl mířící na město baterie, v kterémkoli místě koridoru.
- Neodhalenou návnadu odhalí REB v témže úseku, jinak se odhalí sama po dosažení 3. úseku. Odhalenou návnadu automatické jednotky dál ostřelují, dokud hráč nezakáže palbu.
