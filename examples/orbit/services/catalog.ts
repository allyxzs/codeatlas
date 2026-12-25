import { allProducts } from "../storage/products";
import { available } from "../storage/stock";
export function listProducts() {
  return allProducts().filter((sku) => available(sku) > 0);
}
