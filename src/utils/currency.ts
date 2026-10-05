/**
 * Currency utility for Ghana Cedis (GH₵ / GHS)
 */

export const CURRENCY_SYMBOL = 'GH₵';
export const CURRENCY_CODE = 'GHS';

/**
 * Format a numeric price or amount to Ghana Cedis string.
 * Example: formatPrice(245) -> "GH₵245.00"
 *          formatPrice(245, { showDecimals: false }) -> "GH₵245"
 */
export function formatPrice(
  amount: number | string | undefined | null,
  options?: {
    showDecimals?: boolean;
    showCode?: boolean;
    space?: boolean;
  }
): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : (amount ?? 0);
  if (isNaN(num)) return `${CURRENCY_SYMBOL}0.00`;

  const { showDecimals = true, showCode = false, space = false } = options || {};

  const formattedNum = showDecimals
    ? num.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : Math.round(num).toLocaleString('en-GH');

  const prefix = space ? `${CURRENCY_SYMBOL} ` : CURRENCY_SYMBOL;
  const suffix = showCode ? ` ${CURRENCY_CODE}` : '';

  return `${prefix}${formattedNum}${suffix}`;
}

export function formatCurrency(amount: number | string | undefined | null): string {
  return formatPrice(amount);
}
