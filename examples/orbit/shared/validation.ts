export function validateId(id: string) {
  if (!id.trim()) throw Error("Missing ID");
}
