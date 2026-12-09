import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calculateShipping, isDeliveryMethod } from '../backend/store/checkout-shipping';

describe('online checkout delivery options', () => {
  it('charges delivery below the free-delivery threshold and waives it at the threshold', () => {
    assert.equal(calculateShipping(149.99, 'delivery'), 15);
    assert.equal(calculateShipping(150, 'delivery'), 0);
    assert.equal(calculateShipping(250, 'delivery'), 0);
  });

  it('does not charge for pickup and rejects unsupported delivery methods', () => {
    assert.equal(calculateShipping(50, 'pickup'), 0);
    assert.equal(isDeliveryMethod('delivery'), true);
    assert.equal(isDeliveryMethod('pickup'), true);
    assert.equal(isDeliveryMethod('courier'), false);
  });
});
