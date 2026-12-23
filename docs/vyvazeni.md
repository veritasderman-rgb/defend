# Vyvážení: výsledky robotů

Vygenerováno příkazem `npm run balance`. Her na robota: 300, semínka 1 až 300. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.

| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pasivní | 48,3 % | 35,7 | 118,5 | 428 317 $ | 2,3 % | 5,7 % | 92,0 % | 4,8 | 63,0 % |
| průměrný | 80,0 % | 17,9 | 54,5 | 508 983 $ | 22,3 % | 33,0 % | 44,7 % | 6,7 | 89,2 % |
| optimální | 84,9 % | 13,3 | 39,9 | 643 167 $ | 94,7 % | 0,0 % | 5,3 % | 8,5 | 93,1 % |

Cílová pásma z docs/ARCHITEKTURA.md:

- Průměrný robot: úspěšnost 80,0 % (pásmo 70 až 85 %): v pásmu.
- Průměrný robot: konec Odveta 22,3 % (pásmo 15 až 25 %): v pásmu.
- Optimální robot: úspěšnost 84,9 % (strop 95 %): v pásmu.
- Nejlepší jednotlivá hra optimálního robota: 93,1 %. Hra se nesmí dát vyhrát na 100 %: splněno.

Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.
