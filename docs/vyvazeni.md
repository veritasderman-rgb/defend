# Vyvážení: výsledky robotů

Vygenerováno příkazem `npm run balance`. Her na robota: 300, semínka 1 až 300. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.

| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pasivní | 60,1 % | 33,4 | 162,7 | 94 400 $ | 0,0 % | 0,0 % | 100,0 % | 2,1 | 72,2 % |
| průměrný | 83,8 % | 19,5 | 89,7 | 487 333 $ | 0,0 % | 0,0 % | 100,0 % | 4,2 | 91,6 % |
| optimální | 85,0 % | 14,7 | 67,0 | 628 000 $ | 6,0 % | 0,0 % | 94,0 % | 5,4 | 92,3 % |

Cílová pásma z docs/ARCHITEKTURA.md:

- Průměrný robot: úspěšnost 83,8 % (pásmo 70 až 85 %): v pásmu.
- Průměrný robot: konec Odveta 0,0 % (pásmo 15 až 25 %): MIMO PÁSMO.
- Optimální robot: úspěšnost 85,0 % (strop 95 %): v pásmu.
- Nejlepší jednotlivá hra optimálního robota: 92,3 %. Hra se nesmí dát vyhrát na 100 %: splněno.

Čísla v `data/balance.json` se kvůli vyvážení neměnila. Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.
