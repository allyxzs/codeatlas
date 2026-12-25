import { ordersFor } from "../storage/orders";
import { validateId } from "../shared/validation";
export function history(user: string) {
  validateId(user);
  return ordersFor(user);
}
