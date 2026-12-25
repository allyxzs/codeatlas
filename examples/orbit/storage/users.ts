const emails = new Map<string, string>();
export function emailFor(user: string) {
  return emails.get(user);
}
export function setEmail(user: string, email: string) {
  emails.set(user, email);
}
