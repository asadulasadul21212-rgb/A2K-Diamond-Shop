export const numberFormat = new Intl.NumberFormat('en-US');

function formatBdtAmount(cents: number): string {
  const value = cents / 100;
  const fractionDigits = Number.isInteger(value) ? 0 : 2;
  return `৳${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 2
  }).format(value)}`;
}

export function formatMoney(cents: number, currency: string): string {
  if (currency === 'BDT') return formatBdtAmount(cents);
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
  } catch {
    return `$${(cents / 100).toFixed(2)}`;
  }
}

/** Formats a whole-taka shop price, e.g. ৳850. */
export function formatBdt(taka: number): string {
  return formatBdtAmount(Math.round((Number.isFinite(taka) ? taka : 0) * 100));
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}
