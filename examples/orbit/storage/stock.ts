const stock = new Map([
  ["tee", 10],
  ["cap", 5],
  ["bag", 8],
]);
export function available(sku: string) {
  return stock.get(sku) ?? 0;
}
export function decrement(sku: string) {
  stock.set(sku, available(sku) - 1);
}
