// ===== Kamu tänään – pääohjelma =====
// Hakee neljä tietolähdettä yhtä aikaa, yhdistää ne ja kirjoittaa sivulle.

import { fetchJson, toIsoDate, parseIsoDate, formatDay, formatTime, formatPrice, escapeHtml } from "./utils.js";
import { getStatus, getHoursForDate, isStale, upcomingExceptions } from "./hours.js";
import { parseJamix, renderOptions, hoursText, DIETS } from "./menu.js";
import { CURRENT_URL, FORECAST_URL, renderWeather } from "./weather.js";

const JAMIX_URL = "https://fi.jamix.cloud/apps/menuservice/rest/haku/menu/93077/79?lang=fi";
const STORAGE_KEY = "kamuDietFilters";

// ----- Nykyhetki -----
// Testausta varten ajan voi asettaa osoitteessa: index.html?aika=2026-12-14T12:00
const params = new URLSearchParams(location.search);
const now = params.has("aika") ? new Date(params.get("aika")) : new Date();
const todayIso = toIsoDate(now);

// ----- Ruokavaliosuodatin ja sen muistaminen -----
// localStorage säilyttää valinnan selaimessa seuraavaan käyntiin. try/catch, koska
// tallennus voi olla estetty (esim. jotkin yksityiset selaustilat).
function loadFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved.filter(function (code) { return code in DIETS; }) : [];
  } catch (error) {
    return [];
  }
}

function saveFilters(filters) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
  } catch (error) {
    // Tallennus ei onnistunut: suodatin toimii silti tämän käynnin ajan
  }
}

let filters = loadFilters();

// Tiedot, joita tarvitaan, kun suodatinta muutetaan (ruokalista piirretään uudelleen)
let menuDays = null;
let hoursData = null;

// ----- Käynnistys -----
init();

async function init() {
  document.getElementById("today-date").textContent =
    now.toLocaleDateString("fi-FI", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });

  setupFilterButtons();

  // Promise.allSettled käynnistää kaikki haut yhtä aikaa ja odottaa, että jokainen on valmis.
  // Toisin kuin Promise.all, se ei kaadu, vaikka yksi haku epäonnistuisi:
  // jokainen osio näyttää oman virheilmoituksensa ja muut toimivat.
  const [hoursResult, menuResult, holidayResult, currentResult, forecastResult] = await Promise.allSettled([
    fetchJson("data/aukiolot.json"),
    fetchJson(JAMIX_URL),
    fetchJson("https://date.nager.at/api/v3/PublicHolidays/" + now.getFullYear() + "/FI"),
    fetchJson(CURRENT_URL),
    fetchJson(FORECAST_URL)
  ]);

  // Kirjataan epäonnistuneet haut konsoliin vianetsintää varten
  [hoursResult, menuResult, holidayResult, currentResult, forecastResult].forEach(function (result) {
    if (result.status === "rejected") {
      console.error(result.reason);
    }
  });

  hoursData = hoursResult.status === "fulfilled" ? hoursResult.value : null;
  menuDays = menuResult.status === "fulfilled" ? parseJamix(menuResult.value) : null;
  const holidays = holidayResult.status === "fulfilled" ? holidayResult.value : null;

  renderStatus(holidays);
  renderPrices();
  renderMenus();
  renderHoursList();

  if (currentResult.status === "fulfilled" && forecastResult.status === "fulfilled") {
    document.getElementById("weather").innerHTML = renderWeather(currentResult.value, forecastResult.value);
  } else {
    document.getElementById("weather").innerHTML = "<p class='mb-0'>Säätietoja ei pystytä hakemaan.</p>";
  }
}

// ----- Kamu nyt: tila, pyhäpäivä ja ristiintarkistus -----
function renderStatus(holidays) {
  const statusEl = document.getElementById("status");
  const warnings = [];

  // Pyhäpäivä tänään? (Nager.Date)
  let holiday = null;
  if (holidays) {
    holiday = holidays.find(function (item) { return item.date === todayIso; });
    if (holiday) {
      document.getElementById("today-holiday").textContent = "Tänään on " + holiday.localName.toLowerCase() + ".";
    }
  }

  if (!hoursData) {
    statusEl.innerHTML = "<p class='mb-0'>Aukioloaikoja ei pystytä hakemaan. Katso <a href='https://juvenes.fi/kamu/'>Juvenesin sivu</a>.</p>";
    return;
  }

  const status = getStatus(hoursData, now);
  const hasMenuToday = menuDays !== null && todayIso in menuDays;

  // Tilateksti
  let badge = "";
  let text = "";
  if (status.state === "auki") {
    badge = "<span class='status-badge status-open'>Auki nyt</span>";
    text = "Sulkeutuu klo " + formatTime(status.hours.kiinni) + ".";
  } else if (status.state === "ennen") {
    badge = "<span class='status-badge status-closed'>Kiinni</span>";
    text = "Avautuu tänään klo " + formatTime(status.hours.auki) + ".";
  } else {
    badge = "<span class='status-badge status-closed'>Kiinni</span>";
    text = status.state === "jalkeen"
      ? "Sulkeutui tänään klo " + formatTime(status.hours.kiinni) + "."
      : "Suljettu tänään" + (status.hours.selite ? " (" + escapeHtml(status.hours.selite) + ")" : "") + ".";
    if (status.nextOpen) {
      text += " Avautuu " + formatDay(status.nextOpen.date) + " klo " + formatTime(status.nextOpen.hours.auki) + ".";
    }
  }

  const todayLine = status.hours.suljettu
    ? ""
    : "<p class='mb-0'>Tänään " + hoursText(status.hours) + (status.hours.selite ? " · " + escapeHtml(status.hours.selite) : "") + "</p>";

  // Ristiintarkistus: oma tiedosto vs. Jamixin ruokalista vs. pyhäpäivä
  if (menuDays !== null) {
    if (!status.hours.suljettu && !hasMenuToday) {
      warnings.push("Tälle päivälle ei löytynyt ruokalistaa, vaikka ravintolan pitäisi olla auki. Tarkista aukiolo Juvenesin sivulta.");
    }
    if (status.hours.suljettu && hasMenuToday) {
      warnings.push("Tälle päivälle on julkaistu ruokalista, vaikka ravintolan pitäisi olla kiinni. Aukioloaika on voinut muuttua.");
    }
  }
  // Varoitetaan vain, jos ravintolan pitäisi normaalisti olla auki (esim. arkipyhä maanantaina)
  if (holiday && !status.hours.poikkeus && !status.hours.suljettu) {
    warnings.push("Tänään on pyhäpäivä, eikä sille ole merkitty poikkeusaukioloa. Tarkista aukiolo Juvenesin sivulta.");
  }
  if (isStale(hoursData, now, 30)) {
    warnings.push("Aukioloajat on tarkistettu " + parseIsoDate(hoursData.tarkistettu).toLocaleDateString("fi-FI")
      + ". Ajat ovat voineet muuttua.");
  }

  let warningHtml = "";
  if (warnings.length > 0) {
    warningHtml = "<div class='alert alert-warning mt-3 mb-0' role='status'><ul class='mb-0 ps-3'>"
      + warnings.map(function (w) { return "<li>" + w + "</li>"; }).join("")
      + "</ul> <a href='" + escapeHtml(hoursData.lahde) + "'>Juvenesin Kamu-sivu</a></div>";
  }

  statusEl.innerHTML = "<p class='mb-2'>" + badge + "</p>"
    + "<p class='lead mb-1'>" + text + "</p>"
    + todayLine
    + warningHtml;
}

// ----- Hinta-callout -----
function renderPrices() {
  if (!hoursData) {
    return;
  }
  const student = hoursData.hinnat[0];
  document.getElementById("price-callout").textContent =
    "Opiskelijalounas " + formatPrice(student.hinta) + " Kelan ateriatuella. Muut opiskelijat "
    + formatPrice(hoursData.hinnat[1].hinta) + ", muut asiakkaat " + formatPrice(hoursData.hinnat[2].hinta) + ".";
}

// ----- Päivän lounas ja tulevien päivien ruokalista -----
function renderMenus() {
  const lunchEl = document.getElementById("lunch");
  const weekEl = document.getElementById("week");
  const sourceLink = "<a href='https://juvenes.fi/kamu/'>Juvenesin sivulta</a>";

  if (menuDays === null) {
    lunchEl.innerHTML = "<p class='mb-0'>Ruokalistaa ei pystytä hakemaan. Katso lista " + sourceLink + ".</p>";
    weekEl.innerHTML = "";
    return;
  }

  const address = hoursData ? hoursData.osoite : "Höyrykatu 1, Helsinki";

  // Mikä päivä näytetään "päivän lounaana": tänään, jos ravintola on auki eikä vielä sulkeutunut,
  // muuten seuraava aukiolopäivä.
  let lunchDate = now;
  let heading = "Tänään " + formatDay(now);
  if (hoursData) {
    const status = getStatus(hoursData, now);
    if ((status.state === "suljettu" || status.state === "jalkeen") && status.nextOpen) {
      lunchDate = status.nextOpen.date;
      heading = "Seuraava aukiolopäivä " + formatDay(lunchDate);
    }
  }
  const lunchIso = toIsoDate(lunchDate);
  const lunchHours = hoursData ? getHoursForDate(hoursData, lunchDate) : null;

  let lunchHtml = "<h3 class='h5'>" + heading + "</h3>";
  if (lunchIso in menuDays) {
    lunchHtml += renderOptions(menuDays[lunchIso], filters, lunchIso, address, lunchHours);
  } else {
    lunchHtml += "<p class='mb-0'>Ruokalistaa ei ole julkaistu tälle päivälle. Katso lista " + sourceLink + ".</p>";
  }
  lunchEl.innerHTML = lunchHtml;

  // Tulevat päivät (enintään 7), joille on ruokalista. Bootstrapin välilehdet (tabs).
  const upcoming = Object.keys(menuDays).filter(function (iso) {
    return iso >= todayIso;
  }).sort().slice(0, 7);

  if (upcoming.length === 0) {
    weekEl.innerHTML = "<p class='mb-0'>Tuleville päiville ei ole vielä ruokalistaa.</p>";
    return;
  }

  let tabs = "<ul class='nav nav-tabs' role='tablist'>";
  let panes = "<div class='tab-content pt-3'>";
  upcoming.forEach(function (iso, index) {
    const date = parseIsoDate(iso);
    const active = index === 0;
    const id = "day-" + iso;
    const dayHours = hoursData ? getHoursForDate(hoursData, date) : null;
    tabs += "<li class='nav-item' role='presentation'>"
      + "<button class='nav-link" + (active ? " active" : "") + "' id='" + id + "-tab' data-bs-toggle='tab'"
      + " data-bs-target='#" + id + "' type='button' role='tab' aria-controls='" + id + "'"
      + " aria-selected='" + active + "'>" + formatDay(date) + "</button></li>";
    panes += "<div class='tab-pane fade" + (active ? " show active" : "") + "' id='" + id + "' role='tabpanel'"
      + " aria-labelledby='" + id + "-tab' tabindex='0'>"
      + (dayHours ? "<p class='small text-body-secondary'>Kamu " + hoursText(dayHours) + "</p>" : "")
      + renderOptions(menuDays[iso], filters, iso, address, dayHours)
      + "</div>";
  });
  tabs += "</ul>";
  panes += "</div>";

  // Säilytetään valittu välilehti, kun suodatin piirtää listan uudelleen
  const activeTab = weekEl.querySelector(".nav-link.active");
  weekEl.innerHTML = tabs + panes;
  if (activeTab) {
    const again = document.getElementById(activeTab.id);
    if (again) {
      bootstrap.Tab.getOrCreateInstance(again).show();
    }
  }
}

// ----- Aukioloajat-osio: normaalit ajat ja tulevat poikkeukset -----
function renderHoursList() {
  const el = document.getElementById("hours-list");
  if (!hoursData) {
    el.innerHTML = "<p class='mb-0'>Aukioloaikoja ei pystytä hakemaan.</p>";
    return;
  }

  const n = hoursData.normaali;
  let html = "<h3 class='h6'>Normaalisti</h3><ul class='list-unstyled'>"
    + "<li>ma–pe " + hoursText(n["1"]) + "</li>"
    + "<li>la " + hoursText(n["6"]) + "</li>"
    + "<li>su " + hoursText(n["0"]) + "</li></ul>";

  const exceptions = upcomingExceptions(hoursData, now);
  if (exceptions.length > 0) {
    html += "<h3 class='h6'>Poikkeukset</h3><ul class='list-unstyled'>";
    exceptions.forEach(function (item) {
      const start = parseIsoDate(item.alku);
      const end = parseIsoDate(item.loppu);
      const range = item.alku === item.loppu ? formatDay(start) : formatDay(start) + "–" + formatDay(end);
      const value = item.suljettu ? "suljettu" : hoursText(item);
      html += "<li>" + range + " " + value + (item.selite ? " · " + escapeHtml(item.selite) : "") + "</li>";
    });
    html += "</ul>";
  }

  html += "<p class='small text-body-secondary mb-0'>Lähde: <a href='" + escapeHtml(hoursData.lahde) + "'>Juvenes</a>, tarkistettu "
    + parseIsoDate(hoursData.tarkistettu).toLocaleDateString("fi-FI") + ". Ajat päivitetään tälle sivulle käsin.</p>";
  el.innerHTML = html;
}

// ----- Suodatinnapit -----
function setupFilterButtons() {
  const group = document.getElementById("diet-filters");
  const buttons = group.querySelectorAll("button[data-diet]");

  // Napin tila näytetään sekä värillä että aria-pressed-attribuutilla (ruudunlukija kertoo "painettu")
  function updateButtons() {
    buttons.forEach(function (button) {
      const pressed = filters.includes(button.dataset.diet);
      button.setAttribute("aria-pressed", String(pressed));
      button.classList.toggle("active", pressed);
    });
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      const code = button.dataset.diet;
      if (filters.includes(code)) {
        filters = filters.filter(function (c) { return c !== code; });
      } else {
        filters = filters.concat(code);
      }
      saveFilters(filters);
      updateButtons();
      renderMenus();
    });
  });

  document.getElementById("reset-filters").addEventListener("click", function () {
    filters = [];
    saveFilters(filters);
    updateButtons();
    renderMenus();
  });

  updateButtons();
}

