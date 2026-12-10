const TIMEZONE = "Asia/Jakarta";
const WEEKDAY = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// Format date YYYY-MM-DD in Jakarta timezone (string untuk API)
function formatDateToIndonesian(date) {
  // date dianggap UTC, kita konversi ke Jakarta timezone
  const jakarta = new Date(date.toLocaleString("en-US", { timeZone: TIMEZONE }));
  const yyyy = jakarta.getFullYear();
  const mm = String(jakarta.getMonth() + 1).padStart(2, "0");
  const dd = String(jakarta.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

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

module.exports = { TIMEZONE, isOpenNow, formatDateToIndonesian };