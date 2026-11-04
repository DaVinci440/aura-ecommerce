import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { priceToCents, signOfflinePrice, verifyOfflinePrice } from '../backend/store/price-snapshot';

describe('offline POS price snapshots', () => {
  const secret = 'test-only-secret';

  it('converts valid currency values to integer cents', () => {
    assert.equal(priceToCents('12.34'), 1234);
    assert.equal(priceToCents(0), 0);
  });

  it('rejects invalid, over-precision, negative, and out-of-range prices', () => {
    for (const price of ['12.345', -0.01, Infinity, 'NaN', 10_000_000_000]) {
      assert.equal(priceToCents(price), null);
    }
  });

  it('accepts the original signed price and rejects a changed price or product', () => {
    const proof = signOfflinePrice(secret, 'dress-42', 129.99);
    assert.equal(verifyOfflinePrice(secret, 'dress-42', 129.99, proof), true);
    assert.equal(verifyOfflinePrice(secret, 'dress-42', 130, proof), false);
    assert.equal(verifyOfflinePrice(secret, 'dress-43', 129.99, proof), false);
  });

  it('rejects missing, malformed, or wrong-secret proofs', () => {
    const proof = signOfflinePrice(secret, 'dress-42', 25);
    assert.equal(verifyOfflinePrice(secret, 'dress-42', 25, ''), false);
    assert.equal(verifyOfflinePrice(secret, 'dress-42', 25, `${proof}x`), false);
    assert.equal(verifyOfflinePrice('another-secret', 'dress-42', 25, proof), false);
  });
});
