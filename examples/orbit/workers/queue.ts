const queue: { email: string; body: string }[] = [];
export function enqueue(email: string, body: string) {
  queue.push({ email, body });
}
export function takeMessage() {
  return queue.shift();
}
