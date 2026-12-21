# Vyvážení: výsledky robotů

Vygenerováno příkazem `npm run balance`. Her na robota: 300, semínka 1 až 300. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.

| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pasivní | 64,7 % | 28,6 | 91,0 | 77 300 $ | 0,0 % | 11,7 % | 88,3 % | 5,2 | 77,3 % |
| průměrný | 85,2 % | 15,6 | 47,0 | 533 917 $ | 36,0 % | 35,7 % | 28,3 % | 7,1 | 91,8 % |
| optimální | 86,6 % | 12,5 | 37,4 | 641 333 $ | 97,3 % | 0,0 % | 2,7 % | 8,5 | 93,9 % |

Cílová pásma z docs/ARCHITEKTURA.md:

- Průměrný robot: úspěšnost 85,2 % (pásmo 70 až 85 %): MIMO PÁSMO.
- Průměrný robot: konec Odveta 36,0 % (pásmo 15 až 25 %): MIMO PÁSMO.
- Optimální robot: úspěšnost 86,6 % (strop 95 %): v pásmu.
- Nejlepší jednotlivá hra optimálního robota: 93,9 %. Hra se nesmí dát vyhrát na 100 %: splněno.

Čísla v `data/balance.json` se kvůli vyvážení neměnila. Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.
