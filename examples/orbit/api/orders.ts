import { checkout, preview } from "../services/checkout";
import { history } from "../services/history";
export function postOrder(user: string) {
  return checkout(user);
}
export function getQuote(user: string) {
  return preview(user);
}
export function getOrders(user: string) {
  return history(user);
}
