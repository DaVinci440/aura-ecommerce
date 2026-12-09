export type DeliveryMethod = 'delivery' | 'pickup';

export function isDeliveryMethod(value: unknown): value is DeliveryMethod {
  return value === 'delivery' || value === 'pickup';
}

export function calculateShipping(subtotal: number, deliveryMethod: DeliveryMethod): number {
  return deliveryMethod === 'pickup' || subtotal >= 150 ? 0 : 15;
}
