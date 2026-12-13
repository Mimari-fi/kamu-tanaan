// ===== Sää Pasilassa: OpenWeather (nykyinen sää ja ennuste) =====

import { escapeHtml } from "./utils.js";

// API-avain on opettajalta. Selaimessa ajettava koodi on julkista, joten avain näkyy kaikille.
const API_KEY = "1ee987c0cba3d371c1b5b7665a1bf540";
// Pasilan koordinaatit (Kamun lähellä)
const LAT = 60.1987;
const LON = 24.9334;
const COMMON = "lat=" + LAT + "&lon=" + LON + "&appid=" + API_KEY + "&lang=fi&units=metric";

export const CURRENT_URL = "https://api.openweathermap.org/data/2.5/weather?" + COMMON;
// cnt=5: viisi seuraavaa ennustetta kolmen tunnin välein (noin 15 h eteenpäin)
export const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast?" + COMMON + "&cnt=5";

function number(value) {
  return value.toLocaleString("fi-FI", { maximumFractionDigits: 0 });
}

function iconUrl(icon) {
  return "https://openweathermap.org/img/wn/" + icon + "@2x.png";
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Muodostaa sääkortin sisällön HTML:ksi
export function renderWeather(current, forecast) {
  const now = current.weather[0];

  // Ennusteen aika tulee sekunteina vuodesta 1970 -> kerrotaan 1000:lla millisekunneiksi
  const rows = forecast.list.map(function (entry) {
    const time = new Date(entry.dt * 1000).toLocaleTimeString("fi-FI", { hour: "2-digit", minute: "2-digit" });
    const w = entry.weather[0];
    return "<li class='list-group-item d-flex align-items-center gap-2 px-0 bg-transparent'>"
      + "<span class='forecast-time'>klo " + time + "</span>"
      + "<img src='" + iconUrl(w.icon) + "' alt='' width='40' height='40' class='weather-icon'>"
      + "<span class='fw-bold'>" + number(entry.main.temp) + " °C</span>"
      + "<span class='text-body-secondary small'>" + escapeHtml(w.description) + "</span>"
      + "</li>";
  }).join("");

  return "<div class='d-flex align-items-center gap-3 mb-2'>"
    + "<img src='" + iconUrl(now.icon) + "' alt='' width='80' height='80' class='weather-icon'>"
    + "<div><p class='display-6 mb-0'>" + number(current.main.temp) + " °C</p>"
    + "<p class='mb-0'>" + escapeHtml(capitalize(now.description)) + "</p></div>"
    + "</div>"
    + "<p class='mb-2'>Tuntuu kuin " + number(current.main.feels_like) + " °C · tuuli " + number(current.wind.speed) + " m/s</p>"
    + "<h3 class='h6 mt-3 mb-1'>Ennuste</h3>"
    + "<ul class='list-group list-group-flush'>" + rows + "</ul>";
}
