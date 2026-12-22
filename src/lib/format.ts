const TZ = "Europe/Rome";

export function formatDateTime(iso: string | Date) {
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatTime(iso: string | Date) {
  return new Intl.DateTimeFormat("it-IT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function formatQuantita(value: number) {
  return new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3, useGrouping: "always" }).format(value);
}

// YYYY-MM-DD of a moment, in Italian time.
export function isoDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(date);
}

// "lunedì 21 dicembre" from YYYY-MM-DD.
export function formatGiornoEsteso(day: string) {
  const anno = day.slice(0, 4) === isoDay(new Date()).slice(0, 4) ? undefined : ("numeric" as const);
  return new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: anno }).format(
    new Date(`${day}T12:00:00Z`)
  );
}

export function formatGiorno(day: string) {
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}
