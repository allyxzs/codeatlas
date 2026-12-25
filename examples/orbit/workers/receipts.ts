import { emailFor } from "../storage/users";
import type { Order } from "../storage/orders";
import { enqueue } from "./queue";
import { formatReceipt } from "./templates";
export function scheduleReceipt(order: Order) {
  const email = emailFor(order.user);
  if (email) enqueue(email, formatReceipt(order));
}
