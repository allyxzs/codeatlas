import { listProducts } from "../services/catalog";
export function getCatalog() {
  return listProducts();
}
