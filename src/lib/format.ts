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
  return new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 }).format(value);
}

// YYYY-MM-DD of a moment, in Italian time.
export function isoDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(date);
}
