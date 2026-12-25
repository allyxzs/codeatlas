import { available, decrement } from "../storage/stock";
export function reserveStock(skus: string[]) {
  const counts = new Map<string, number>();
  for (const sku of skus) counts.set(sku, (counts.get(sku) ?? 0) + 1);
  for (const [sku, n] of counts) {
    if (available(sku) < n) throw Error("Out of stock");
  }
  for (const sku of skus) decrement(sku);
}
