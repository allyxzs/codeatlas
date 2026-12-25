const carts = new Map<string, string[]>();
export function readCart(user: string) {
  return carts.get(user) ?? [];
}
export function putItem(user: string, sku: string) {
  carts.set(user, [...readCart(user), sku]);
}
export function clearCart(user: string) {
  carts.delete(user);
}
