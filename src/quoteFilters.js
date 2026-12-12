const monthFormat = new Intl.DateTimeFormat("nl-NL", {
  timeZone: "Europe/Amsterdam", month: "2-digit", year: "numeric"
});

export function monthKey(date) {
  if (date == null) return "";
  const time = new Date(date);
  return Number.isNaN(time.getTime()) ? "" : monthFormat.format(time);
}
