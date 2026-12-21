# Vyvážení: výsledky robotů

Vygenerováno příkazem `npm run balance`. Her na robota: 300, semínka 1 až 300. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.

| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pasivní | 64,7 % | 28,6 | 91,0 | 77 300 $ | 0,0 % | 11,7 % | 88,3 % | 5,2 | 77,3 % |
| průměrný | 86,4 % | 15,5 | 46,6 | 503 300 $ | 29,7 % | 41,7 % | 28,7 % | 7,2 | 94,9 % |
| optimální | 89,2 % | 11,8 | 34,8 | 642 167 $ | 97,3 % | 0,0 % | 2,7 % | 8,6 | 95,6 % |

Cílová pásma z docs/ARCHITEKTURA.md:

- Průměrný robot: úspěšnost 86,4 % (pásmo 70 až 85 %): MIMO PÁSMO.
- Průměrný robot: konec Odveta 29,7 % (pásmo 15 až 25 %): MIMO PÁSMO.
- Optimální robot: úspěšnost 89,2 % (strop 95 %): v pásmu.
- Nejlepší jednotlivá hra optimálního robota: 95,6 %. Hra se nesmí dát vyhrát na 100 %: splněno.

Čísla v `data/balance.json` se kvůli vyvážení neměnila. Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.
