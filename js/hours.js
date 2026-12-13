// ===== Aukioloaikojen logiikka =====
// Data tulee omasta tiedostosta data/aukiolot.json, koska Juvenes ei julkaise
// aukioloaikoja koneluettavassa muodossa (ei rajapintaa).

import { toIsoDate, parseIsoDate, addDays, timeToMinutes } from "./utils.js";

// Palauttaa päivän aukiolon: { auki, kiinni, selite } tai null (suljettu).
// Ensin tarkistetaan poikkeukset, sitten viikonpäivän normaaliaika.
export function getHoursForDate(hoursData, date) {
  const iso = toIsoDate(date);

  // Poikkeus osuu, jos päivä on alku- ja loppupäivän välissä.
  // ISO-muotoisia päivämääriä voi verrata suoraan merkkijonoina.
  const exception = hoursData.poikkeukset.find(function (item) {
    return iso >= item.alku && iso <= item.loppu;
  });

  if (exception) {
    if (exception.suljettu) {
      return { suljettu: true, selite: exception.selite || "", poikkeus: true };
    }
    return { auki: exception.auki, kiinni: exception.kiinni, selite: exception.selite || "", poikkeus: true };
  }

  // getDay(): 0 = sunnuntai, 1 = maanantai ... 6 = lauantai (sama kuin JSONin avaimet)
  const normal = hoursData.normaali[String(date.getDay())];
  if (normal === null || normal === undefined) {
    return { suljettu: true, selite: "", poikkeus: false };
  }
  return { auki: normal.auki, kiinni: normal.kiinni, selite: "", poikkeus: false };
}

// Etsii seuraavan päivän (enintään 14 päivää eteenpäin), jolloin ravintola on auki.
// Palauttaa { date, hours } tai null.
export function findNextOpenDay(hoursData, fromDate) {
  for (let i = 1; i <= 14; i++) {
    const date = addDays(fromDate, i);
    const hours = getHoursForDate(hoursData, date);
    if (!hours.suljettu) {
      return { date: date, hours: hours };
    }
  }
  return null;
}

// Laskee ravintolan tilan annetulla hetkellä.
// state: "auki" | "ennen" (avautuu myöhemmin tänään) | "jalkeen" (sulkeutui jo) | "suljettu"
export function getStatus(hoursData, now) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const hours = getHoursForDate(hoursData, today);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let state = "suljettu";
  if (!hours.suljettu) {
    if (nowMinutes < timeToMinutes(hours.auki)) {
      state = "ennen";
    } else if (nowMinutes < timeToMinutes(hours.kiinni)) {
      state = "auki";
    } else {
      state = "jalkeen";
    }
  }

  return {
    state: state,
    today: today,
    hours: hours,
    nextOpen: findNextOpenDay(hoursData, today)
  };
}

// Onko tiedot tarkistettu yli maxDays päivää sitten?
export function isStale(hoursData, now, maxDays) {
  const checked = parseIsoDate(hoursData.tarkistettu);
  const ageDays = (now - checked) / (1000 * 60 * 60 * 24);
  return ageDays > maxDays;
}

// Poikkeukset, jotka eivät ole vielä päättyneet
export function upcomingExceptions(hoursData, now) {
  const todayIso = toIsoDate(now);
  return hoursData.poikkeukset.filter(function (item) {
    return item.loppu >= todayIso;
  });
}
