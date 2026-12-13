// ===== Yleiset apufunktiot =====
// Tiedosto on ES-moduuli: muut tiedostot tuovat funktiot import-lauseella.

// Hakee JSON-datan osoitteesta. Heittää virheen, jos vastaus ei ole OK (esim. 404),
// koska fetch itse pitää virheenä vain verkkoyhteyden katkeamista.
export async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("HTTP-virhe " + response.status + ": " + url);
  }
  return response.json();
}

// Muuttaa tekstin turvalliseksi HTML:ään lisättäväksi.
// Ulkoisen rajapinnan data voi sisältää merkkejä < > & ", jotka selain tulkitsisi koodiksi.
export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Päivämäärä merkkijonoksi muodossa 2026-12-14 (paikallisen ajan mukaan).
// toISOString() antaisi UTC-ajan, joka voi olla yöllä eri päivä kuin Suomessa.
export function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

// "2026-12-14" -> Date-olio paikallista keskiyötä
export function parseIsoDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Jamixin päivämäärä on luku 20261214 -> "2026-12-14"
export function jamixDateToIso(jamixDate) {
  const s = String(jamixDate);
  return s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6, 8);
}

// Lisää päiviä päivämäärään (palauttaa uuden olion, alkuperäinen ei muutu)
export function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// Date -> "ma 14.12."
export function formatDay(date) {
  const weekday = date.toLocaleDateString("fi-FI", { weekday: "short" });
  return weekday + " " + date.getDate() + "." + (date.getMonth() + 1) + ".";
}

// "10:30" -> "10.30" (suomalainen kellonaikamerkintä)
export function formatTime(time) {
  return time.replace(":", ".");
}

// "10:30" -> 630 (minuutteja keskiyöstä), jotta kellonaikoja voi verrata luvuilla
export function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// Hinta luvusta muotoon "3,10 €"
export function formatPrice(value) {
  return value.toLocaleString("fi-FI", { style: "currency", currency: "EUR" });
}
