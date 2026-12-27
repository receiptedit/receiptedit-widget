// Live checks against https://receiptedit.com. Read-only and free: no API key, no documents made.
// Run with: RECEIPTEDIT_LIVE=1 npm run test:live
process.env.WEBTOOLS_CHROME = '0';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { totals, salesTax, url, clearCache, ReceiptEditError } from '../../dist/receiptedit-widget.mjs';

const LIVE = process.env.RECEIPTEDIT_LIVE === '1';
const skip = !LIVE && 'set RECEIPTEDIT_LIVE=1 to run live checks';
const BASE = 'https://receiptedit.com';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('sales tax for a ZIP code from the live endpoint', { skip }, async () => {
  clearCache();
  const seattle = await salesTax('98101');
  assert.equal(seattle.zip, '98101');
  assert.equal(seattle.stateCode, 'WA');
  assert.equal(seattle.state, 'Washington');
  assert.ok(seattle.rate > 6 && seattle.rate < 15, `rate ${seattle.rate}`);
  assert.ok(seattle.rates.length >= 1);
  assert.match(seattle.attribution, /ReceiptEdit/);
  assert.match(seattle.ratesAsOf, /^\d{4}-\d{2}-\d{2}$/);
  const plus4 = await salesTax('98101-2034');
  assert.equal(plus4.stateCode, 'WA');
  const noTax = await salesTax('97204'); // Portland, Oregon: no sales tax
  assert.equal(noTax.rate, 0);
  await assert.rejects(salesTax('00000'), error => error instanceof ReceiptEditError && error.code === 'ZIP_NOT_FOUND' && error.status === 404);
});

test('the sales tax endpoint allows browser calls from any site (CORS)', { skip }, async () => {
  const response = await fetch(`${BASE}/api/v1/sales-tax/zip/98101`, { headers: { Origin: 'https://shop.example.com' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
  const preflight = await fetch(`${BASE}/api/v1/sales-tax/zip/98101`, { method: 'OPTIONS', headers: { Origin: 'https://shop.example.com', 'Access-Control-Request-Method': 'GET' } });
  assert.ok([200, 204].includes(preflight.status));
  assert.match(preflight.headers.get('access-control-allow-methods') || '', /GET/);
});

// Local totals() against the API's free totals endpoints (no key, nothing saved).
const CASES = [
  { items: [{ description: 'A', quantity: 3, price: 4.99 }, { description: 'B', price: 12.5, taxable: false }], options: { taxRate: 10.55, discountPercent: 5, tip: 2 } },
  { items: [{ description: 'Coffee', quantity: 3, price: 4.99 }], options: { taxRate: 8.875 } },
  { items: [{ description: 'Food', price: 10, taxRate: 2.25 }, { description: 'Drink', price: 10 }, { description: 'Card', price: 25, taxable: false }], options: { taxRate: 9.5 } },
  { items: [{ description: 'Widget', price: 9.99, quantity: 7, discountPercent: 15 }, { description: 'Gadget', price: 33.33, discount: 3.33 }], options: { taxRate: 7.25, discount: 4.44, shipping: 6.95 } },
  { items: [{ description: 'Room', price: 120 }, { description: 'Breakfast', price: 18.5, quantity: 2 }], options: { taxRate: 20, pricesIncludeTax: true, currency: 'GBP' } },
  { items: [{ description: 'Ramen', price: 1234.5 }, { description: 'Tea', price: 333, quantity: 3 }], options: { taxRate: 10, currency: 'JPY', discountPercent: 7 } },
  { items: [{ description: 'Item', price: 1.2345, quantity: 2 }], options: { taxRate: 5, currency: 'KWD' } },
  { items: [{ description: 'Shirt', price: 20 }, { description: 'Coupon', price: -5 }], options: { taxRate: 6.35 } },
  { items: Array.from({ length: 13 }, (_, index) => ({ description: `Line ${index + 1}`, price: (index * 7.31) % 19 + 0.17, quantity: (index % 4) + 1 })), options: { taxRate: 8.2, discountPercent: 12.5, shipping: 3 } },
];

function apiBody(items, options, kind) {
  const body = { currency: options.currency || 'USD', items: items.map(item => {
    const line = { description: item.description, unit_price: item.price };
    if (item.quantity !== undefined) line.quantity = item.quantity;
    if (item.discount !== undefined) line.discount = item.discount;
    if (item.discountPercent !== undefined) line.discount_percent = item.discountPercent;
    if (item.taxable !== undefined) line.taxable = item.taxable;
    if (item.taxRate !== undefined) line.tax_rate = item.taxRate;
    return line;
  }) };
  if (options.taxRate !== undefined) body.tax_rate = options.taxRate;
  if (options.discount !== undefined) body.discount = options.discount;
  if (options.discountPercent !== undefined) body.discount_percent = options.discountPercent;
  if (options.shipping !== undefined) body.shipping = options.shipping;
  if (options.pricesIncludeTax !== undefined) body.prices_include_tax = options.pricesIncludeTax;
  if (options.tip !== undefined && kind === 'receipts') body.tip = options.tip;
  return body;
}

test('totals() matches the API totals for receipts and invoices', { skip }, async () => {
  let compared = 0;
  for (const kind of ['receipts', 'invoices']) {
    for (const { items, options } of CASES) {
      const local = totals(items, kind === 'invoices' ? { ...options, tip: undefined } : options);
      const response = await fetch(`${BASE}/api/v1/${kind}/totals`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(apiBody(items, options, kind)) });
      const body = await response.json();
      assert.equal(response.status, 200, JSON.stringify(body));
      const remote = body.totals;
      const label = `${kind} ${JSON.stringify(options)}`;
      for (const key of ['subtotal', 'discount', 'tax', 'shipping', 'tip', 'total']) assert.equal(local[key], remote[key], `${label}: ${key}`);
      assert.deepEqual(local.taxes, remote.taxes.filter(line => line.amount !== 0 || line.rate !== 0).map(line => ({ rate: line.rate, amount: line.amount, taxableAmount: line.taxable_amount })), `${label}: taxes`);
      assert.deepEqual(local.lines.map(line => line.amount), body.lines.map(line => line.amount), `${label}: lines`);
      compared++;
    }
  }
  assert.equal(compared, CASES.length * 2);
});

test('the embed pages answer and may be framed by any site', { skip }, async () => {
  for (const tool of ['receipt', 'invoice']) {
    const response = await fetch(url({ tool, currency: 'USD', taxRate: 8.875, site: false }));
    assert.equal(response.status, 200, tool);
    assert.match(response.headers.get('content-security-policy') || '', /frame-ancestors \*/);
    assert.equal(response.headers.get('x-frame-options'), null);
    await response.arrayBuffer();
  }
});

test('the real receipt maker loads in the modal and reports its height inline', { skip, timeout: 120000 }, async () => {
  const { chromium } = await import('playwright');
  const { createServer } = await import('node:http');
  const { readFileSync } = await import('node:fs');
  // frame-ancestors * only matches http(s) pages, so the host page comes from a local server.
  const script = readFileSync(join(root, 'dist/receiptedit-widget.min.js'));
  const server = createServer((request, response) => {
    if (request.url === '/widget.js') { response.writeHead(200, { 'Content-Type': 'text/javascript' }); return response.end(script); }
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end('<!DOCTYPE html><html><body><div id="inline"></div><script src="/widget.js"></script></body></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    // site: false, so these checks are not counted as use from a real site.
    await page.evaluate(() => { window.inline = ReceiptEdit.embed('#inline', { site: false, minHeight: 300 }); });
    await page.waitForFunction(() => parseInt(window.inline.iframe.style.height, 10) > 300, null, { timeout: 60000 });
    const inlineFrame = page.frameLocator('#inline iframe');
    await inlineFrame.locator('[data-embed-root]').waitFor({ timeout: 60000 });
    await page.evaluate(() => { window.inline.destroy(); ReceiptEdit.open({ tool: 'invoice', site: false, currency: 'EUR', taxRate: 19 }); });
    const frame = page.frameLocator('.receiptedit-dialog iframe');
    await frame.locator('[data-embed-root]').waitFor({ timeout: 60000 });
    assert.match(await frame.locator('body').innerText({ timeout: 60000 }), /invoice/i);
    await context.close();
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
