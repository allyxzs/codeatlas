export function withTax(cents: number) {
  return Math.round(cents * 1.05);
}
export function dollars(cents: number) {
  return "$" + (cents / 100).toFixed(2);
}
