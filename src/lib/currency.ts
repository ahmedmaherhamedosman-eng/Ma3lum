// Currency helpers — displays all paid prices in Saudi Riyal (ر.س).
export const SUPPORTED_CURRENCIES = ["SAR", "USD", "EUR", "EGP", "AED"] as const;
export type Currency = (typeof SUPPORTED_CURRENCIES)[number];

export function currencySymbol(_code?: string | null): string {
  return "ر.س";
}

export function formatPrice(amount: number | string | null | undefined, _code?: string | null): string {
  const num = Number(amount || 0);
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
  return `${formatted} ر.س`;
}
