# Finančný wellbeing - nasadenie s PHP configom

## Server requirements

- PHP 8+
- Databáza nie je potrebná.
- Súbor `api/program-config.json` musí byť zapisovateľný PHP procesom.
- Pre `api/program-config.php` vypnúť agresívne cacheovanie. Endpoint sám posiela `no-store` hlavičky.

## Súbory na serveri

Nahrať celý priečinok aplikácie vrátane:

- `index.html`
- `app.css`
- `app.js`
- `content-v2.js`
- `assets/ibv-logo.png`
- `login/index.html`
- `login/login.css`
- `login/login.js`
- `api/program-config.php`
- `api/program-config.json`

## Ako funguje dátum cyklu

Hlavná appka načíta pred štartom:

```html
<script src="api/program-config.php"></script>
```

PHP endpoint vráti JavaScript premennú `window.SERVER_PROGRAM_CONFIG`. Tá je hlavný zdroj pravdy pre:

- `startDate`
- `settingsVersion`

Lokálny `localStorage` ostáva iba pre progres používateľa a jeho odpovede v checkboxoch/škálach.

## Admin

Admin je dostupný na:

```text
/login/
```

Heslo:

```text
IBV-reset-2026!
```

Heslo sa neukladá do `localStorage` a neoveruje sa vo frontende. Pri uložení dátumu sa odošle na `api/program-config.php`, kde sa overí cez `password_verify`.

## Testing checklist

1. Open main app.
2. Open `/login/`.
3. Enter password.
4. Set a Monday start date.
5. Save.
6. Open main app in incognito or another browser.
7. Confirm the app uses the new start date.
8. Try invalid date / non-Monday and confirm error appears.
9. Confirm user progress still remains local to browser.

## Poznámky

- `api/program-config.json` musí ostať na serveri zapisovateľný.
- Pri presune na iný server skontrolovať práva súboru/priečinka `api`.
- Ak sa zmení admin heslo, vymeniť hash v `api/program-config.php`.
