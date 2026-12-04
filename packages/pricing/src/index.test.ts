import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCustomizedOrderMinor,
  convertUsdCentsToCurrencyMinor,
  formatMinorMoney,
} from './index.ts';

describe('@ascent/pricing integer minor-unit calculations', () => {
  it('computes customized T-shirt PoC order in USD cents without floats', () => {
    const res = calculateCustomizedOrderMinor({
      currency: 'USD',
      exchangeRate: { iqdPerUsd: 1310, iqdRoundingStep: 250 },
      deliveryFeeMinor: 300,
      lines: [
        {
          lineId: 'line_1',
          productId: 'prod_tshirt',
          variantId: 'var_tshirt_black_m',
          basePriceUsdCents: 1000,
          quantity: 1,
          layers: [
            {
              id: 'layer_front_1',
              kind: 'design',
              side: 'front',
              sizeTier: 'medium',
              label: '#03 Crowned Lion Crest',
            },
            {
              id: 'layer_back_name',
              kind: 'custom_name',
              side: 'back',
              sizeTier: 'large',
              label: 'HUSSAM',
            },
          ],
        },
      ],
    });

    assert.equal(res.baseTotalMinor, 1000);
    assert.equal(res.customizationTotalMinor, 1200);
    assert.equal(res.deliveryFeeMinor, 300);
    assert.equal(res.totalMinor, 2500);
    assert.equal(formatMinorMoney(res.totalMinor, 'USD'), '$25.00');
  });

  it('converts USD cents to IQD with explicit rounding step', () => {
    const rate = { iqdPerUsd: 1310, iqdRoundingStep: 250 };
    assert.equal(convertUsdCentsToCurrencyMinor(1000, 'IQD', rate), 13000);
    assert.equal(convertUsdCentsToCurrencyMinor(1400, 'IQD', rate), 18250);
    assert.equal(formatMinorMoney(18250, 'IQD'), '18,250 IQD');
  });

  it('deduplicates duplicate layer IDs and supports bulk quantities up to 500', () => {
    const res = calculateCustomizedOrderMinor({
      currency: 'USD',
      exchangeRate: { iqdPerUsd: 1310, iqdRoundingStep: 250 },
      lines: [
        {
          lineId: 'bulk_1',
          productId: 'prod_tshirt',
          variantId: 'var_tshirt_black_l',
          basePriceUsdCents: 1000,
          quantity: 500,
          layers: [
            { id: 'dup', kind: 'design', side: 'front', sizeTier: 'small' },
            { id: 'dup', kind: 'design', side: 'front', sizeTier: 'small' },
          ],
        },
      ],
    });

    assert.equal(res.itemsCount, 500);
    assert.equal(res.items[0]?.unitMinor, 1200);
    assert.equal(res.totalMinor, 600000);
  });

  it('rejects non-integer or out-of-range quantities', () => {
    assert.throws(() =>
      calculateCustomizedOrderMinor({
        currency: 'USD',
        exchangeRate: { iqdPerUsd: 1310, iqdRoundingStep: 250 },
        lines: [
          {
            lineId: 'bad_1',
            productId: 'prod_tshirt',
            variantId: 'var_1',
            basePriceUsdCents: 1000,
            quantity: 1.5,
            layers: [],
          },
        ],
      }),
    );

    assert.throws(() =>
      calculateCustomizedOrderMinor({
        currency: 'USD',
        exchangeRate: { iqdPerUsd: 1310, iqdRoundingStep: 250 },
        lines: [
          {
            lineId: 'bad_2',
            productId: 'prod_tshirt',
            variantId: 'var_1',
            basePriceUsdCents: 1000,
            quantity: 501,
            layers: [],
          },
        ],
      }),
    );
  });
});
