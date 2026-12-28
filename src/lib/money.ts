/**
 * Money is a string from the server, such as "650.00", and the app only displays it (CLAUDE.md,
 * rule 2). No arithmetic and no number conversion: a float cannot change what the customer sees.
 */
export function isAmount(value: unknown): value is string {
  return typeof value === "string" && /^(0|[1-9]\d{0,8})\.\d{2}$/.test(value);
}

/** "650.00" becomes "R650.00", the way the SMS and the web page print it. Null if not an amount. */
export function formatRand(amount: unknown): string | null {
  return isAmount(amount) ? `R${amount}` : null;
}

/** What a screen reader says: "650 rand", or "650 rand 50 cents". */
export function spokenRand(amount: unknown): string | null {
  if (!isAmount(amount)) return null;
  const [rand, cents] = amount.split(".");
  return cents === "00" ? `${rand} rand` : `${rand} rand ${String(Number(cents))} cents`;
}
