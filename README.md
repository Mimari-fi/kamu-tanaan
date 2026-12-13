# Kamu tänään

Opiskelijan päivänäkymä Ravintola Kamuun (Juvenes, Pasila): aukiolo nyt, päivän lounas, ruokalista tuleville päiville ja sää. Digitekniikat-kurssin (Haaga-Helia) oppimistehtävä 5. Kurssityö, ei Juvenesin virallinen palvelu.

**Sivusto:** https://mimari-fi.github.io/kamu-tanaan/

## Tietolähteet

| Lähde | Data | Avain |
|---|---|---|
| [Jamix](https://www.jamix.fi/) (Juvenesin ruokalistajärjestelmä) | Kamun ruokalista ja ruokavaliomerkinnät | ei |
| [OpenWeather](https://openweathermap.org/) | Sää nyt ja ennuste, Pasila | kyllä (opettajalta) |
| [Nager.Date](https://date.nager.at/) | Suomen pyhäpäivät | ei |
| `data/aukiolot.json` | Aukioloajat, poikkeukset ja hinnat, kopioitu käsin [Juvenesin sivulta](https://juvenes.fi/kamu/) | – |

Juvenes ei julkaise aukioloaikoja koneluettavana datana, joten ne ylläpidetään omassa tiedostossa. Sivu tarkistaa ne ristiin ruokalistaa ja pyhäpäiviä vasten ja varoittaa ristiriidoista.

## Toiminnot

- Auki/Kiinni-tila ja seuraava aukiolopäivä
- Päivän lounas (tai seuraavan aukiolopäivän lounas, kun ravintola on kiinni)
- Ruokavaliosuodatin, joka muistaa valinnan (`localStorage`), ja nollaus
- Ruokalista tuleville päiville välilehdillä
- "Lisää kalenteriin" -linkki Google-kalenteriin
- Varoitukset: ruokalista puuttuu / on vastoin aukioloaikoja, pyhäpäivä ilman poikkeusta, aukioloajat tarkistettu yli 30 päivää sitten

Testausta varten ajan voi asettaa osoitteessa: `?aika=2026-12-24T12:00`

## Tekniikat

- Sivupohja: [Start Bootstrap – Small Business](https://startbootstrap.com/template/small-business) (MIT), Bootstrap 5.3.9 CDN:stä
- JavaScript ES-moduuleina (`js/`), `async/await` ja `Promise.allSettled`
- Fontti Nunito omasta reposta (SIL OFL)
- Julkaisu: GitHub Pages

## Tekoälyn käyttö

Toteutus tehty Claude-tekoälyn (Anthropic) kanssa: tekoäly kirjoitti koodin ohjeitteni ja valintojeni pohjalta, minä tein päätökset, tarkistin ja testasin sivun.
