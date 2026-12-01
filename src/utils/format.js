export function formatMonthDay(ts) {
  const d = new Date(ts)
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return m + "/" + day
}

export function formatDate(ts) {
  return new Date(ts).getFullYear() + "/" + formatMonthDay(ts)
}

export function formatDateTime(ts) {
  const d = new Date(ts)
  const h = String(d.getHours()).padStart(2, "0")
  const min = String(d.getMinutes()).padStart(2, "0")
  return formatDate(ts) + " " + h + ":" + min
}
