import { putItem } from "../storage/carts";
import { available } from "../storage/stock";
export function addItem(user: string, sku: string) {
  if (available(sku) > 0) putItem(user, sku);
}
