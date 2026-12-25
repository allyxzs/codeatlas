import { addItem } from "../services/cart";
import { readCart } from "../storage/carts";
export function postItem(user: string, sku: string) {
  addItem(user, sku);
  return readCart(user);
}
