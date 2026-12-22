# Vyvážení: výsledky robotů

Vygenerováno příkazem `npm run balance`. Her na robota: 300, semínka 1 až 300. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.

| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pasivní | 48,3 % | 35,7 | 118,5 | 428 317 $ | 2,3 % | 5,7 % | 92,0 % | 4,8 | 63,0 % |
| průměrný | 82,9 % | 17,4 | 52,6 | 526 550 $ | 29,7 % | 35,7 % | 34,7 % | 6,9 | 91,6 % |
| optimální | 87,9 % | 11,9 | 35,4 | 643 500 $ | 96,7 % | 0,0 % | 3,3 % | 8,6 | 94,1 % |

Cílová pásma z docs/ARCHITEKTURA.md:

- Průměrný robot: úspěšnost 82,9 % (pásmo 70 až 85 %): v pásmu.
- Průměrný robot: konec Odveta 29,7 % (pásmo 15 až 25 %): MIMO PÁSMO.
- Optimální robot: úspěšnost 87,9 % (strop 95 %): v pásmu.
- Nejlepší jednotlivá hra optimálního robota: 94,1 %. Hra se nesmí dát vyhrát na 100 %: splněno.

Čísla v `data/balance.json` se kvůli vyvážení neměnila. Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.
