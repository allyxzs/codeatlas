const prices = new Map([
  ["tee", 2000],
  ["cap", 1200],
  ["bag", 3200],
]);
export function unitPrice(sku: string) {
  const price = prices.get(sku);
  if (!price) throw Error("Unknown product");
  return price;
}
export function allProducts() {
  return Array.from(prices.keys());
}
