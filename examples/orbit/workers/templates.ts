import { dollars } from "../shared/money";
import { calendarDay } from "../shared/time";
import type { Order } from "../storage/orders";
export function formatReceipt(order: Order) {
  return [calendarDay(order.time), order.id, dollars(order.total)].join(" · ");
}
