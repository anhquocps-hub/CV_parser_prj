/** "2025-06" becomes "06/2025". A year alone stays as it is. */
export function formatDate(date: string): string {
  const [year, month] = date.split("-");
  return month ? `${month}/${year}` : year;
}

export function formatDateRange(range: {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}): string {
  const end = range.isCurrent ? "Hiện tại" : formatDate(range.endDate);
  return [formatDate(range.startDate), end].filter(Boolean).join(" – ");
}
