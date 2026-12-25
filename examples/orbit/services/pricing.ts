import { unitPrice } from "../storage/products";
import { withTax } from "../shared/money";
export function priceCart(items: string[]) {
  if (!items.length) throw Error("Empty cart");
  return withTax(items.reduce((sum, sku) => sum + unitPrice(sku), 0));
}
