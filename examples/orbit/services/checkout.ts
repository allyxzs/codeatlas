import { readCart, clearCart } from "../storage/carts";
import { saveOrder } from "../storage/orders";
import { priceCart } from "./pricing";
import { reserveStock } from "./inventory";
import { scheduleReceipt } from "../workers/receipts";
import { validateId } from "../shared/validation";

export function checkout(user: string) {
  validateId(user);
  const items = readCart(user);
  const total = priceCart(items);
  reserveStock(items);
  const order = saveOrder(user, total);
  clearCart(user);
  scheduleReceipt(order);
  return order;
}

export function preview(user: string) {
  validateId(user);
  return priceCart(readCart(user));
}
