# Vyvážení: výsledky robotů

Vygenerováno příkazem `npm run balance`. Her na robota: 300, semínka 1 až 300. Úspěšnost je ve skutečných kusech, návnady se nepočítají. Zbylý rozpočet je stav po 5. noci před závěrečnou odvetou.

| Robot | Úspěšnost zneškodnění | Mrtví | Zranění | Zbylý rozpočet po 5. noci | Odveta | Ubráněno | Těžké ztráty | Cíle nad 50 % (z 12) | Nejlepší hra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| pasivní | 64,1 % | 29,5 | 93,9 | 77 600 $ | 0,0 % | 11,0 % | 89,0 % | 5,2 | 73,6 % |
| průměrný | 86,1 % | 15,8 | 47,6 | 555 417 $ | 36,3 % | 35,7 % | 28,0 % | 7,2 | 93,3 % |
| optimální | 88,1 % | 11,8 | 35,0 | 640 500 $ | 98,0 % | 0,0 % | 2,0 % | 8,6 | 95,8 % |

Cílová pásma z docs/ARCHITEKTURA.md:

- Průměrný robot: úspěšnost 86,1 % (pásmo 70 až 85 %): MIMO PÁSMO.
- Průměrný robot: konec Odveta 36,3 % (pásmo 15 až 25 %): MIMO PÁSMO.
- Optimální robot: úspěšnost 88,1 % (strop 95 %): v pásmu.
- Nejlepší jednotlivá hra optimálního robota: 95,8 %. Hra se nesmí dát vyhrát na 100 %: splněno.

Čísla v `data/balance.json` se kvůli vyvážení neměnila. Pásma jsou návrh, ne změřená data od lidí; roboti jsou jen hrubý odhad.
