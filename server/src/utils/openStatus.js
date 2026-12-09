const TIMEZONE = "Asia/Jakarta";
const WEEKDAY = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// hari + jam sekarang menurut waktu Jakarta (bukan jam server)
function nowInJakarta(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const get = (type) => parts.find((p) => p.type === type).value;
  return { day: WEEKDAY[get("weekday")], time: `${get("hour")}:${get("minute")}` };
}

// hours = baris dari tabel operating_hours
function isOpenNow(hours, date = new Date()) {
  const { day, time } = nowInJakarta(date);
  const today = hours.find((h) => h.dayOfWeek === day);

  if (!today || today.isClosed || !today.openTime || !today.closeTime) return false;
  return time >= today.openTime && time < today.closeTime;
}

module.exports = { TIMEZONE, isOpenNow };