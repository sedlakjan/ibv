# Finančný wellbeing

Jednostránková mini appka pre 8-týždňový finančný wellbeing program.

## Súbory

- `index.html` - hlavná štruktúra appky
- `app.css` - mobile-first vizuál
- `content-v2.js` - texty, otázky, interakcie a týždenné prehľady
- `app.js` - logika dátumov, archívu, progresu a lokálnych odpovedí
- `login/` - jednoduché nastavenie začiatku cyklu
- `api/` - PHP endpoint a JSON config pre globálny dátum cyklu

## Ako to spustiť

Pre globálne nastavovanie dátumu cez `/login/` treba PHP server, napríklad XAMPP.

Bez PHP appka stále funguje ako statická appka, ale dátum sa globálne meniť nedá.

## Poznámka

Progres používateľa a jeho odpovede v checkboxoch/škálach ostávajú lokálne v prehliadači. Globálny je iba dátum začiatku cyklu uložený v `api/program-config.json`.
