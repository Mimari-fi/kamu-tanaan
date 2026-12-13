// ===== Ruokalista: Jamix-rajapinta, suodatus ja kalenterilinkki =====

import { jamixDateToIso, escapeHtml, formatTime, timeToMinutes } from "./utils.js";

// Ruokavaliomerkinnät, joita näytetään ja joilla voi suodattaa
export const DIETS = {
  VEG: "Vegaaninen",
  G: "Gluteeniton",
  L: "Laktoositon",
  M: "Maidoton"
};

// Muuttaa Jamixin syvän rakenteen helpommaksi:
// { "2026-12-14": [ { name: "ROOTS VEGAN", items: [ { name, diets: ["G","M"] } ] } ] }
export function parseJamix(json) {
  const days = {};
  // Rakenne: ravintolat[] -> menuTypes[] -> menus[] -> days[] -> mealoptions[] -> menuItems[]
  json.forEach(function (kitchen) {
    kitchen.menuTypes.forEach(function (menuType) {
      menuType.menus.forEach(function (menu) {
        menu.days.forEach(function (day) {
          const iso = jamixDateToIso(day.date);
          days[iso] = day.mealoptions.map(function (option) {
            return {
              name: option.name,
              items: option.menuItems.map(function (item) {
                return { name: item.name, diets: parseDiets(item.diets) };
              })
            };
          });
        });
      });
    });
  });
  return days;
}

// "G, L, M, Mu, *" -> ["G", "L", "M", "Mu", "*"]
function parseDiets(text) {
  if (!text) {
    return [];
  }
  return text.split(",").map(function (code) {
    return code.trim();
  }).filter(function (code) {
    return code !== "";
  });
}

// Sopiiko vaihtoehto valittuihin ruokavalioihin?
// Koko annoksen jokaisen osan pitää sopia, muuten annos ei ole syötävissä sellaisenaan.
export function matchesFilters(option, filters) {
  return filters.every(function (code) {
    return option.items.every(function (item) {
      return item.diets.includes(code);
    });
  });
}

// Google-kalenterin linkki. Rajapintaa ei tarvita: Google lukee tapahtuman osoitteen parametreista.
export function calendarUrl(isoDate, option, address, hours) {
  // Oletuslounas klo 11.30–12.00. Jos ravintola avautuu myöhemmin, aloitetaan avautumisesta.
  let start = "11:30";
  if (hours && timeToMinutes(hours.auki) > timeToMinutes(start)) {
    start = hours.auki;
  }
  const startMinutes = timeToMinutes(start);
  const endMinutes = startMinutes + 30;
  const end = String(Math.floor(endMinutes / 60)).padStart(2, "0") + ":" + String(endMinutes % 60).padStart(2, "0");

  // Google haluaa muodon 20261214T113000
  const day = isoDate.replaceAll("-", "");
  const dates = day + "T" + start.replace(":", "") + "00/" + day + "T" + end.replace(":", "") + "00";

  // Otsikoksi vaihtoehdon nimi (esim. "Cozy I"). Ensimmäinen ruoka ei aina ole pääruoka,
  // vaan joskus lisäke, joten ruoat luetellaan tapahtuman kuvauksessa.
  const title = option.name.charAt(0) + option.name.slice(1).toLowerCase();
  const details = option.items.map(function (item) {
    return "- " + item.name;
  }).join("\n");

  // URLSearchParams koodaa ääkköset ja välilyönnit oikein osoitteeseen
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: "Lounas Kamussa: " + title,
    dates: dates,
    ctz: "Europe/Helsinki",
    details: details + "\n\nRuokalista: https://juvenes.fi/kamu/",
    location: address
  });
  return "https://calendar.google.com/calendar/render?" + params.toString();
}

// Muodostaa vaihtoehtojen kortit HTML:ksi. Kaikki ulkoinen teksti kulkee escapeHtml-funktion läpi.
export function renderOptions(options, filters, isoDate, address, hours) {
  const visible = options.filter(function (option) {
    return matchesFilters(option, filters);
  });
  const hiddenCount = options.length - visible.length;

  let html = "";
  if (visible.length === 0) {
    html += "<p class='mb-2'>Valituilla ruokavalioilla ei löytynyt sopivaa vaihtoehtoa.</p>";
  }

  html += "<div class='row row-cols-1 row-cols-md-3 g-3'>";
  visible.forEach(function (option) {
    const items = option.items.map(function (item) {
      const badges = item.diets
        .filter(function (code) { return code in DIETS || code === "Mu"; })
        .map(function (code) { return "<span class='badge diet-badge'>" + escapeHtml(code) + "</span>"; })
        .join(" ");
      return "<li class='mb-1'>" + escapeHtml(item.name) + " " + badges + "</li>";
    }).join("");

    const url = calendarUrl(isoDate, option, address, hours);
    html += "<div class='col'><div class='card h-100'>"
      + "<div class='card-body'>"
      + "<h3 class='h6 text-uppercase meal-name'>" + escapeHtml(option.name) + "</h3>"
      + "<ul class='list-unstyled mb-0'>" + items + "</ul>"
      + "</div>"
      + "<div class='card-footer bg-transparent border-0 pt-0'>"
      + "<a class='btn btn-outline-primary btn-sm' target='_blank' rel='noopener' href='" + escapeHtml(url) + "'>"
      + "Lisää kalenteriin<span class='visually-hidden'>: " + escapeHtml(option.name) + " (Google-kalenteri, avautuu uuteen välilehteen)</span>"
      + "</a></div>"
      + "</div></div>";
  });
  html += "</div>";

  if (hiddenCount > 0) {
    html += "<p class='small text-body-secondary mt-2 mb-0'>" + hiddenCount
      + (hiddenCount === 1 ? " vaihtoehto piilotettu" : " vaihtoehtoa piilotettu")
      + " ruokavaliosuodattimen vuoksi.</p>";
  }
  return html;
}

// Lyhyt aukioloteksti kortteihin, esim. "auki 10.30–18.00"
export function hoursText(hours) {
  if (!hours || hours.suljettu) {
    return "suljettu";
  }
  return "auki " + formatTime(hours.auki) + "–" + formatTime(hours.kiinni);
}
