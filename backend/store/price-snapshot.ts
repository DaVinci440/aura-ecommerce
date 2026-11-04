import { createHmac, timingSafeEqual } from 'node:crypto';

const proofMessage = (productId: string, priceCents: number) => `aura-pos-price-v1\n${productId}\n${priceCents}`;

export function priceToCents(price: unknown) {
  const value = Number(price);
  if (!Number.isFinite(value) || value < 0 || value > 9_999_999_999.99) return null;
  const cents = Math.round(value * 100);
  if (Math.abs(value - cents / 100) > 0.000001) return null;
  return cents;
}

export function signOfflinePrice(secret: string, productId: string, price: unknown) {
  const cents = priceToCents(price);
  if (!secret || !productId || cents === null) throw new Error('Cannot sign an invalid POS catalog price.');
  return createHmac('sha256', secret).update(proofMessage(productId, cents)).digest('base64url');
}

export function verifyOfflinePrice(secret: string, productId: string, price: unknown, proof: unknown) {
  const cents = priceToCents(price);
  if (!secret || !productId || cents === null || typeof proof !== 'string' || proof.length > 128) return false;
  const expected = Buffer.from(signOfflinePrice(secret, productId, cents / 100));
  const supplied = Buffer.from(proof);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
