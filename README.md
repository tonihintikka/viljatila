# Viljatila

Mobiilipeukalolla ohjattava viljan keräys- ja maatilapeli (PWA). Tyylitelty low-poly 3D-maatila Three.js/WebGL2-näkymällä.

Ohjaa johtajaa virtuaalisella peukalotikulla, korjaa kypsää viljaa aluksi sirpillä, myy sato Viljavarastolla, hae rahat Kassalta ja talleta ne Tilitoimistoon. Päivitä ensin Työkalupajassa välineet, kantokyky ja juoksunopeus, palkkaa sitten henkilökuntaa ja avaa uusia peltoja, myllyn, leipomon ja koneita. Johtaja pitää tilan käynnissä: herätä väsyneet työntekijät, huolla koneet ja hoida kiiretilaukset.

## Kehitys

```bash
npm install
npm run dev
```

## Tuotantoversio

```bash
npm run build
npm run preview
```

Peli julkaistaan GitHub Pagesiin osoitteessa [https://tonihintikka.github.io/viljatila/](https://tonihintikka.github.io/viljatila/). Vite käyttää suhteellista `base: './'` -asetusta, jotta polut toimivat alihakemistossa.

## Ohjaus

- Kosketa ja vedä mistä tahansa pelikentällä: kelluva peukalotikku
- Työpöytä: hiirellä veto tai WASD / nuolinäppäimet
