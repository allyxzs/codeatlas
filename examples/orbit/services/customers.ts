import { setEmail } from "../storage/users";
import { validateId } from "../shared/validation";
export function register(user: string, email: string) {
  validateId(user);
  setEmail(user, email);
}
