# Vyvážení: výsledky robotů

Vygenerováno příkazem `npm run balance`. Her na robota: 150, semínka 1 až 150. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.

| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pasivní | 60,0 % | 30,7 | 148,6 | 80 100 $ | 0,0 % | 4,0 % | 96,0 % | 4,3 | 70,4 % |
| průměrný | 83,6 % | 18,5 | 84,5 | 486 067 $ | 16,0 % | 26,7 % | 57,3 % | 6,2 | 91,6 % |
| optimální | 85,3 % | 13,8 | 62,3 | 642 333 $ | 82,7 % | 0,0 % | 17,3 % | 7,5 | 92,3 % |

Cílová pásma z docs/ARCHITEKTURA.md:

- Průměrný robot: úspěšnost 83,6 % (pásmo 70 až 85 %): v pásmu.
- Průměrný robot: konec Odveta 16,0 % (pásmo 15 až 25 %): v pásmu.
- Optimální robot: úspěšnost 85,3 % (strop 95 %): v pásmu.
- Nejlepší jednotlivá hra optimálního robota: 92,3 %. Hra se nesmí dát vyhrát na 100 %: splněno.

Čísla v `data/balance.json` se kvůli vyvážení neměnila. Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.
