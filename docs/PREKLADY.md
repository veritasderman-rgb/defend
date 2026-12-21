# Překlady: místa k ověření rodilým mluvčím

Překlad dělal model, žádný jazyk nebyl zkontrolován rodilým mluvčím. Níže jsou místa, kde si překladatel nebyl jistý nebo kde záleží na tónu. Pravidlo 9 („Ukraine", ne „the Ukraine") je dodrženo.

## Ukrajinština (nejcitlivější, hráč může noci zažívat doopravdy)

- `hra.uvod`, „Так минає кожна ніч": překlad „Tak to chodí každou noc". Může znít jako shrnutí cizího neštěstí. Ověřit tón.
- `sbirka.zaverNadpis`, „Це була гра. Там так щоночі": „Там" staví hráče do pozice vnějšího pozorovatele. Pro hráče z Ukrajiny možná „У нас" nebo neutrální formulace.
- `sbirka.zaverText`, „Решта влучила": doslova „zbytek dopadl". Zvážit „Решта досягла цілей" nebo střízlivější variantu.
- `rano.nadpis`, „Ранок після {noc}-ї ночі": řadová číslovka s příponou pro proměnnou. Pro 1, 2, 4, 5 sedí, pro případné jiné číslo ověřit.
- `zaverPomoc`, „пакетів допомоги ... {balicku}" a „на {rozdil} цілей більше": ukrajinská shoda s číslovkou se složitě skloňuje, proto je počet na konci věty. Kód by mohl potřebovat plurální pravidla.
- `odveta.rafinerie`, „санкціями далекої дії": přeloženo z české věty, nejistá je ustálenost (v ukrajinských médiích spíš „далекобійні санкції").

## Angličtina

- `hra.uvod`, „That is how every night goes": ověřit, zda není příliš lehké.
- `sbirka.zaverText`, „The rest got through": „dopadl zbytek", střízlivé, ale znovu ověřit u citlivého čtenáře.
- `rano.zasahy`, „Hits": případně „Strikes" nebo „Impacts". Zvolena krátká forma.
- `hrozby.vrtulovy` / `proudovy`, „Shahed, propeller" a „Shahed, jet": ustálené je „jet-powered Shahed", ale pro štítek je zvolena krátká forma.
- Americká pravopisná varianta (neutralized, defense). Pokud má být britská, upravit.

## Francouzština

- `pomoc.*Popis` a `rozmisteni.*`, „$ " s nezlomitelnou mezerou a „M$": ověřit zvyklost zápisu měny ve hře (případně „dollars").
- `sbirka.zaverText`, „a touché son but": kalk z „dopadl". Rodilý mluvčí zvážit „est passé".
- `uderNadpis`, „Frappe à l'arrière": vojenské „arrière" je správné, ale může znít příliš technicky.
- `pomocTlacitko`, „l'aide de l'étranger": alternativa „l'aide internationale".
- Tykání (tu) je v celém textu. Ověřit, že nepůsobí familiérně.

## Němčina

- `sbirka.zaverText`, „Der Rest schlug ein": střízlivé, ale může znít dramaticky. Zvážit „Der Rest traf".
- `sbirka.kartaText`, „ein paar Hundert": v originále chybí měna, ponechán záměrně bez ní.
- `jednotky.reb`, „EloKa (Störsender)": EloKa je bundeswehrovský termín, Störsender je zařízení. Smíšená forma je záměrná, ověřit srozumitelnost pro civilní hráče.
- `hrozby.proudovy`, „Shahed mit Strahlantrieb": lépe by možná znělo „strahlgetriebener Shahed" nebo „Jet-Shahed".
- `odveta.rafinerie`, „Langstrecken-Sanktionen": doslovný překlad ukrajinského rčení.

## Italština

- `rano.zasahy`, „Colpi a segno": může znít sportovně. Zvážit „Impatti".
- `sbirka.zaverText`, „Gli altri hanno colpito": střízlivé, ověřit.
- `zaverPomoc`, „altri {rozdil} bersagli": číslo je za „altri", správně pro množné číslo, ale pro {rozdil} = 1 by bylo „un altro". Kód by měl řešit plurál.
- `pomoc.*Popis`, „3,6 milioni di $": stylisticky nezvyklé, alternativa „3,6 milioni di dollari".
- Města: Charkiv a Zaporižžja podle zadání, Odesa bez dvojitého s. Ověřit s italskou praxí (Odessa je v italštině běžnější).

## Obecně

- Zkratka „REB" je přeložena jako „guerre électronique", „EW", „EloKa", „guerra elettronica", „РЕБ". Ověřit, že hráč pozná jednotku z ikony i bez znalosti zkratky.
- Věty s počtem (oběti, zranění, balíčky pomoci, zbývající pauzy a stíhačky) jsou rozdělené na množné tvary `klíč_one/few/many/other` a kód vybírá tvar přes `Intl.PluralRules`. Čeština má one/few/other, ukrajinština one/few/many/other, ostatní jazyky one/other. Test hlídá, že každý soubor má všechny potřebné tvary. Rodilí mluvčí ať zkontrolují hlavně ukrajinské tvary `rano.obeti_*`, `rano.zranenych_*`, `sbirka.zaverPomoc_*` a `sbirka.zaverRozdil_*`.

## Ukrajinština: změna závěrečného nadpisu

- `sbirka.zaverNadpis`: původní znění začínalo slovem „Там". Nově zní „Це була гра. Реальність повторюється щоночі." Důvod: bez „Там" nadpis neodkazuje na konkrétní místo a nezní jako přenesení hry do reality. Rodilý mluvčí ať potvrdí, že věta zní přirozeně a respektuje oběti (žádná lehkost, žádný patos).

## Nové texty z 21. 12. 2026

Přibyly klíče `noc.zneskodneno`, `noc.proslo`, `noc.rychlost`, `rozmisteni.dosah`, `rozmisteni.sance`, `rozmisteni.vyber`, `rozmisteni.bezMunice` a celá skupina `role.*`. Změnil se text `odveta.sklad` (mluvil o palivu, cíl je sklad dronů). Ve všech pěti cizích jazycích je psal model, rodilý mluvčí je ještě neviděl.

## Nové texty 3D verze z 21. 12. 2026

Přibyly skupiny `ukol.*` (pokyny v pruhu, čtou se i nahlas), `hrozbyPopis.*` a `zvuk.*`, klíče `tutorial.bod1` až `tutorial.bod4` a texty u světlometu a kulometu. Psal je model, rodilý mluvčí je neviděl. U `ukol.*` záleží hlavně na tom, aby byl pokyn krátký a jednoznačný i při poslechu.

## Hlášky a texty z noci na 22. 12. 2026

Přibyly skupiny `kratce.*`, `rozmisteni.sila*`, texty u stíhaček a přesunu aut a 41 namluvených hlášek v každém jazyce. Text psal model, namluvil ho umělý hlas. Rodilý mluvčí má poslechnout hlavně ukrajinštinu.
