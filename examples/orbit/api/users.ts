import { register } from "../services/customers";
import { validateId } from "../shared/validation";
export function postUser(user: string, email: string) {
  validateId(user);
  register(user, email);
}
