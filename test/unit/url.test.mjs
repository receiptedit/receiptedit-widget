// Embed address builder: what the receipt maker and invoice generator can be prefilled with.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { url, ReceiptEditError } from '../../dist/receiptedit-widget.mjs';

const params = address => Object.fromEntries(new URL(address).searchParams);
const invalid = (fn, field) => assert.throws(fn, error => error instanceof ReceiptEditError && error.code === 'INVALID_INPUT' && error.field === field);

test('defaults to the receipt maker with no parameters', () => {
  assert.equal(url(), 'https://receiptedit.com/embed/receipt-maker');
  assert.equal(url({ tool: 'invoice' }), 'https://receiptedit.com/embed/invoice-generator');
});

test('every supported setting', () => {
  const address = url({
    currency: 'eur', taxRate: 8.875, paper: '80MM', accent: '#0F766E',
    business: { name: '  Corner   Cafe ', address: '12 Main St\r\n\r\nSpringfield, IL 62701', email: 'hi@example.com', phone: '+1 555 0100', website: 'example.com', logo: 'https://example.com/logo.png' },
    site: 'Shop.Example.com.', credit: true,
  });
  assert.ok(address.startsWith('https://receiptedit.com/embed/receipt-maker?'));
  assert.deepEqual(params(address), {
    currency: 'EUR', paper: '80mm', accent: '0f766e', tax: '8.875',
    name: 'Corner Cafe', address: '12 Main St\nSpringfield, IL 62701', email: 'hi@example.com', phone: '+1 555 0100', website: 'example.com', logo: 'https://example.com/logo.png',
    site: 'shop.example.com', credit: '1',
  });
});

test('tax rate is sent with at most 3 decimals', () => {
  assert.equal(params(url({ taxRate: 8.87549 })).tax, '8.875');
  assert.equal(params(url({ taxRate: '7.25' })).tax, '7.25');
  assert.equal(params(url({ taxRate: 100 })).tax, '100');
  assert.equal(params(url({ taxRate: 0 })).tax, '0');
  assert.equal(params(url({ taxRate: 0.0001 })).tax, '0');
});

test('paper sizes depend on the tool; credit false hides the credit line', () => {
  assert.equal(params(url({ tool: 'invoice', paper: 'Letter' })).paper, 'letter');
  invalid(() => url({ tool: 'invoice', paper: '80mm' }), 'paper');
  invalid(() => url({ paper: 'a4' }), 'paper');
  assert.equal(params(url({ credit: false })).credit, '0');
  assert.equal(params(url({ site: false })).site, undefined);
});

test('baseUrl keeps only the origin', () => {
  assert.equal(url({ baseUrl: 'http://localhost:3074/some/path' }), 'http://localhost:3074/embed/receipt-maker');
  invalid(() => url({ baseUrl: 'receiptedit.com' }), 'baseUrl');
  invalid(() => url({ baseUrl: 'ftp://receiptedit.com' }), 'baseUrl');
});

test('bad settings are refused, not dropped', () => {
  invalid(() => url({ tool: 'quote' }), 'tool');
  invalid(() => url({ currency: 'dollars' }), 'currency');
  invalid(() => url({ currency: 'ISK' }), 'currency'); // a real currency the embedded tools do not start in
  invalid(() => url({ accent: 'blue' }), 'accent');
  invalid(() => url({ taxRate: 250 }), 'taxRate');
  invalid(() => url({ business: 'Corner Cafe' }), 'business');
  invalid(() => url({ business: { name: 'x'.repeat(101) } }), 'business.name');
  invalid(() => url({ business: { email: 42 } }), 'business.email');
  invalid(() => url({ business: { logo: 'http://example.com/logo.png' } }), 'business.logo');
  invalid(() => url({ business: { logo: 'https://user:pw@example.com/logo.png' } }), 'business.logo');
  invalid(() => url({ business: { logo: `https://example.com/${'a'.repeat(500)}.png` } }), 'business.logo');
  invalid(() => url({ site: 'not a host' }), 'site');
  invalid(() => url({ credit: 'yes' }), 'credit');
  invalid(() => url('receipt'), 'options');
});

test('names count characters, not UTF-16 units', () => {
  assert.equal(params(url({ business: { name: '\u{1F9FE}'.repeat(100) } })).name, '\u{1F9FE}'.repeat(100));
});

// Optional: with RECEIPTEDIT_SITE_REPO pointing at a checkout of the ReceiptEdit site, the
// addresses are read back with the site's own embed parser to prove nothing is dropped.
const siteRepo = process.env.RECEIPTEDIT_SITE_REPO;
const contract = siteRepo && join(siteRepo, 'src/lib/embed/embedContract.mjs');
test('the site\'s embed parser accepts every value', { skip: !(contract && existsSync(contract)) && 'set RECEIPTEDIT_SITE_REPO to run' }, async () => {
  const { parseEmbedParams } = await import(pathToFileURL(contract).href);
  const business = { name: 'Corner Cafe', address: '12 Main St\nSpringfield, IL 62701', email: 'hi@example.com', phone: '+1 555 0100', website: 'example.com', logo: 'https://example.com/logo.png' };
  for (const [tool, slug, paper, editorPaper] of [['receipt', 'receipt-maker', '58mm', 'thermal58'], ['receipt', 'receipt-maker', '112mm', 'thermal112'], ['invoice', 'invoice-generator', 'a4', 'a4'], ['invoice', 'invoice-generator', 'letter', 'letter']]) {
    for (const [currency, taxRate] of [['USD', 8.875], ['JPY', 10], ['LKR', 0], ['EUR', 100]]) {
      const address = new URL(url({ tool, currency, taxRate, paper, accent: '#0F766E', business, site: 'shop.example.com', credit: true }));
      assert.equal(address.pathname, `/embed/${slug}`);
      const parsed = parseEmbedParams(address.search, slug);
      assert.equal(parsed.currency, currency);
      assert.equal(parsed.tax, taxRate);
      assert.equal(parsed.paper, editorPaper);
      assert.equal(parsed.accent, '#0f766e');
      for (const key of ['name', 'address', 'email', 'phone', 'website', 'logo']) assert.equal(parsed[key], business[key], key);
      assert.equal(parsed.site, 'shop.example.com');
      assert.equal(parsed.credit, true);
    }
  }
  assert.equal(parseEmbedParams(new URL(url({ credit: false })).search, 'receipt-maker').hideCredit, true);
  // The embedded tools start in every currency this library allows, and no other.
  const { DOCUMENT_CURRENCY_CODES } = await import(pathToFileURL(join(siteRepo, 'src/utils/receiptUtils/documentCalculations.mjs')).href);
  for (const code of DOCUMENT_CURRENCY_CODES) assert.equal(parseEmbedParams(new URL(url({ currency: code })).search, 'receipt-maker').currency, code);
  for (const code of Intl.supportedValuesOf('currency').filter(code => !DOCUMENT_CURRENCY_CODES.includes(code))) assert.throws(() => url({ currency: code }));
});
