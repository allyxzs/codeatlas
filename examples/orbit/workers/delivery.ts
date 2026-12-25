import { takeMessage } from "./queue";
export function processQueue(send: (email: string, body: string) => void) {
  let msg;
  while ((msg = takeMessage())) send(msg.email, msg.body);
}
