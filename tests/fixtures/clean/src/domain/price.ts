export interface LineItem {
  unitPrice: number;
  quantity: number;
}

export function totalPrice(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}
