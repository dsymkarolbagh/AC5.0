/** Phone numbers with a country code, stored as E.164 (+<code><number>). Used by the form and the server. */

/** "+91" / "91" / "+971" → "91" / "971", or null. */
export const countryCode = (cc: string) => {
  const c = cc.trim().replace(/^\+/, "").replace(/^00/, "");
  return /^[1-9]\d{0,3}$/.test(c) ? c : null;
};

/** Country code + local number → "+919876543210", or null. Indian numbers must be 10 digits starting 6–9. */
export function toE164(cc: string, num: string): string | null {
  const c = countryCode(cc);
  if (!c) return null;
  const n = num.replace(/\D/g, "").replace(/^0+/, "");
  if (c === "91") return /^[6-9]\d{9}$/.test(n) ? `+91${n}` : null;
  return n.length >= 6 && (c + n).length <= 15 ? `+${c}${n}` : null;
}

/** "+919876543210" → "+91 98765 43210"; other countries are shown as stored. */
export function formatPhone(e164: string) {
  return /^\+91\d{10}$/.test(e164) ? `+91 ${e164.slice(3, 8)} ${e164.slice(8)}` : e164;
}
