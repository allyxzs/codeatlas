import { newId } from "../shared/id";
import { timestamp } from "../shared/time";
export type Order = { user: string; total: number; id: string; time: number };
const orders: Order[] = [];
export function saveOrder(user: string, total: number) {
  const order = { user, total, id: newId(), time: timestamp() };
  orders.push(order);
  return order;
}
export function ordersFor(user: string) {
  return orders.filter((o) => o.user === user);
}
