// Totals math and input checks, run against the built ESM file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totals, formatMoney, currencyDigits, ReceiptEditError } from '../../dist/receiptedit-widget.mjs';

const invalid = (fn, field) => assert.throws(fn, error => {
  assert.ok(error instanceof ReceiptEditError, 'is a ReceiptEditError');
  assert.equal(error.code, 'INVALID_INPUT');
  assert.equal(error.field, field);
  return true;
});

test('one taxed line, tax rounded half up to cents', () => {
  const result = totals([{ description: 'Coffee', quantity: 3, price: 4.99 }], { taxRate: 8.875 });
  assert.equal(result.subtotal, 14.97);
  assert.equal(result.tax, 1.33); // 14.97 x 8.875% = 1.3285875
  assert.equal(result.total, 16.3);
  assert.deepEqual(result.taxes, [{ rate: 8.875, amount: 1.33, taxableAmount: 14.97 }]);
  assert.deepEqual(result.lines, [{ description: 'Coffee', quantity: 3, price: 4.99, discount: 0, amount: 14.97, taxRate: 8.875 }]);
  assert.equal(result.currency, 'USD');
  assert.equal(result.digits, 2);
});

test('quantity defaults to 1, numeric strings and unitPrice work', () => {
  const result = totals([{ unitPrice: '2.50' }, { price: '1', quantity: '4' }]);
  assert.equal(result.subtotal, 6.5);
  assert.equal(result.tax, 0);
  assert.deepEqual(result.taxes, []);
  assert.equal(result.lines[0].quantity, 1);
  assert.equal(result.lines[0].description, '');
});

test('floating point: 0.1 + 0.2 style sums stay exact', () => {
  const result = totals([{ price: 0.1 }, { price: 0.2 }], { taxRate: 10 });
  assert.equal(result.subtotal, 0.3);
  assert.equal(result.tax, 0.03);
  assert.equal(result.total, 0.33);
  assert.equal(totals([{ price: 1.005 }]).subtotal, 1.01);
});

test('document discount is spread over lines before tax; untaxed lines stay untaxed', () => {
  // Same input as the live check against POST /api/v1/receipts/totals.
  const result = totals([
    { description: 'A', quantity: 3, price: 4.99 },
    { description: 'B', quantity: 1, price: 12.5, taxable: false },
  ], { taxRate: 10.55, discountPercent: 5, tip: 2 });
  assert.equal(result.subtotal, 27.47);
  assert.equal(result.discount, 1.37);
  assert.deepEqual(result.taxes, [{ rate: 10.55, amount: 1.5, taxableAmount: 14.22 }]);
  assert.equal(result.tip, 2);
  assert.equal(result.total, 29.6);
});

test('fixed document discount, shipping and tip are added untaxed', () => {
  const result = totals([{ price: 40 }, { price: 60 }], { taxRate: 10, discount: 10, shipping: 5.5, tip: 3 });
  assert.equal(result.discount, 10);
  assert.equal(result.tax, 9);
  assert.equal(result.total, 100 - 10 + 9 + 5.5 + 3);
});

test('line discounts: amount and percent', () => {
  const result = totals([
    { price: 10, quantity: 3, discountPercent: 10 },
    { price: 20, discount: 2.5 },
  ]);
  assert.deepEqual(result.lines.map(line => [line.discount, line.amount]), [[3, 27], [2.5, 17.5]]);
  assert.equal(result.subtotal, 44.5);
});

test('per-line tax rates make one tax line per rate', () => {
  const result = totals([
    { description: 'Food', price: 10, taxRate: 2.25 },
    { description: 'Drink', price: 10 },
    { description: 'Gift card', price: 25, taxable: false },
  ], { taxRate: 9.5 });
  assert.deepEqual(result.taxes, [
    { rate: 2.25, amount: 0.23, taxableAmount: 10 },
    { rate: 9.5, amount: 0.95, taxableAmount: 10 },
  ]);
  assert.equal(result.tax, 1.18);
  assert.equal(result.total, 46.18);
  assert.deepEqual(result.lines.map(line => line.taxRate), [2.25, 9.5, 0]);
});

test('prices that include tax (VAT style)', () => {
  const result = totals([{ price: 120 }], { taxRate: 20, pricesIncludeTax: true, currency: 'GBP' });
  assert.equal(result.tax, 20);
  assert.equal(result.total, 120);
  assert.equal(result.taxes[0].taxableAmount, 120);
  const odd = totals([{ price: 9.99 }], { taxRate: 19, pricesIncludeTax: true, currency: 'EUR' });
  assert.equal(odd.tax, 1.6); // 9.99 - round(9.99 / 1.19) = 9.99 - 8.39
  assert.equal(odd.total, 9.99);
});

test('currencies without cents and with 3 decimals', () => {
  const yen = totals([{ price: 1234.5 }], { currency: 'jpy', taxRate: 10 });
  assert.equal(yen.currency, 'JPY');
  assert.equal(yen.digits, 0);
  assert.equal(yen.subtotal, 1235);
  assert.equal(yen.tax, 124);
  assert.equal(yen.total, 1359);
  const dinar = totals([{ price: 1.2345, quantity: 2 }], { currency: 'KWD' });
  assert.equal(dinar.digits, 3);
  assert.equal(dinar.subtotal, 2.469);
});

test('negative lines (coupons) lower the subtotal', () => {
  const result = totals([{ price: 20 }, { description: 'Coupon', price: -5 }], { taxRate: 10 });
  assert.equal(result.subtotal, 15);
  assert.equal(result.tax, 1.5);
  assert.equal(result.total, 16.5);
});

test('input checks name the bad field', () => {
  invalid(() => totals('nope'), 'items');
  invalid(() => totals([]), 'items');
  invalid(() => totals(Array.from({ length: 101 }, () => ({ price: 1 }))), 'items');
  invalid(() => totals([null]), 'items[0]');
  invalid(() => totals([{ price: 1 }, { quantity: 2 }]), 'items[1].price');
  invalid(() => totals([{ price: 'abc' }]), 'items[0].price');
  invalid(() => totals([{ price: NaN }]), 'items[0].price');
  invalid(() => totals([{ price: Infinity }]), 'items[0].price');
  invalid(() => totals([{ price: 1, quantity: -1 }]), 'items[0].quantity');
  invalid(() => totals([{ price: 1, unitPrice: 1 }]), 'items[0].unitPrice');
  invalid(() => totals([{ price: 1, discount: 1, discountPercent: 5 }]), 'items[0].discountPercent');
  invalid(() => totals([{ price: 1, discount: 2 }]), 'items[0].discount');
  invalid(() => totals([{ price: 1, discountPercent: 101 }]), 'items[0].discountPercent');
  invalid(() => totals([{ price: 1, taxable: 'no' }]), 'items[0].taxable');
  invalid(() => totals([{ price: 1, taxable: false, taxRate: 5 }]), 'items[0].taxRate');
  invalid(() => totals([{ price: 1, description: 5 }]), 'items[0].description');
  invalid(() => totals([{ price: 1 }], { taxRate: 101 }), 'taxRate');
  invalid(() => totals([{ price: 1 }], { taxRate: -1 }), 'taxRate');
  invalid(() => totals([{ price: 1 }], { discount: 2 }), 'discount');
  invalid(() => totals([{ price: 1 }], { discount: 1, discountPercent: 1 }), 'discountPercent');
  invalid(() => totals([{ price: 1 }], { shipping: -1 }), 'shipping');
  invalid(() => totals([{ price: 1 }], { tip: 'lots' }), 'tip');
  invalid(() => totals([{ price: 1 }], { pricesIncludeTax: 'yes' }), 'pricesIncludeTax');
  invalid(() => totals([{ price: 1 }], { currency: 'US' }), 'currency');
  invalid(() => totals([{ price: 1 }], { currency: 'ABC' }), 'currency');
  invalid(() => totals([{ price: 1 }], []), 'options');
});

test('formatMoney and currencyDigits', () => {
  assert.equal(formatMoney(1234.5, { locale: 'en-US' }), '$1,234.50');
  assert.equal(formatMoney(1359, { currency: 'JPY', locale: 'en-US' }), '\u00a51,359');
  assert.equal(currencyDigits('kwd'), 3);
  invalid(() => formatMoney('12'), 'amount');
  invalid(() => currencyDigits('dollars'), 'currency');
});
