/** "2025-06" becomes "06/2025". Any other text stays as it is. */
export function formatDate(date: string): string {
  return date.replace(/^(\d{4})-(\d{2})$/, "$2/$1");
}

/**
 * Turns "6/2025" into "2025-06". Unfinished text is kept as typed, so that the
 * user can go on typing and validation can point it out.
 */
export function parseDateInput(text: string): string {
  const match = text.trim().match(/^(0?[1-9]|1[0-2])\/(\d{4})$/);
  return match ? `${match[2]}-${match[1].padStart(2, "0")}` : text;
}

export function formatDateRange(
  range: { startDate: string; endDate: string; isCurrent: boolean },
  present = "Hiện tại",
): string {
  const end = range.isCurrent ? present : formatDate(range.endDate);
  // A project from a single year or month shows it once.
  const dates = new Set([formatDate(range.startDate), end]);
  return [...dates].filter(Boolean).join(" – ");
}
