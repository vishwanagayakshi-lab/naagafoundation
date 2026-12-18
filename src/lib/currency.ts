// Dakshina amounts default to INR but a session can be hosted anywhere (the
// Dubai Jan 2027 batch, for instance), so each event carries its own
// currency and every amount is formatted through here rather than a
// hardcoded ₹ literal.

const SYMBOLS: Record<string, string> = {
  INR: "₹", USD: "$", AED: "AED ", EUR: "€", GBP: "£", SGD: "$",
};

export function formatMoney(amount: number, currency: string | null | undefined = "INR"): string {
  const cur = (currency || "INR").toUpperCase();
  const numStr = amount.toLocaleString(cur === "INR" ? "en-IN" : "en-US");
  const symbol = SYMBOLS[cur];
  return symbol ? `${symbol}${numStr}` : `${cur} ${numStr}`;
}
