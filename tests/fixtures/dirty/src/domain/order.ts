import { saveRecord } from "../infrastructure/db";

export function placeOrder(id: string): string {
  return saveRecord(id);
}
