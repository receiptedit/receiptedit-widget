// examples/index.html in Playwright's bundled headless Chromium (new temporary profile), loading
// the minified UMD build. Every request to https://receiptedit.com is answered by a stand-in and
// every other outside request is blocked, so nothing here touches the real site.
process.env.WEBTOOLS_CHROME = '0';

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8' };
// A page with a strict Content-Security-Policy: no inline scripts or styles at all.
const CSP_PAGE = '<!DOCTYPE html><html><head><title>CSP</title></head><body><div id="b" data-receiptedit="button"></div><script src="/dist/receiptedit-widget.min.js"></script></body></html>';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; frame-src https://receiptedit.com; connect-src https://receiptedit.com";

// Stand-in for https://receiptedit.com/embed/*: reports its height and a download like the real tool.
const STUB = `<!DOCTYPE html><html><body><h1 id="stub">Stand-in tool</h1><p id="query"></p><button id="dl">Download PDF</button>
<script>
document.getElementById('query').textContent = location.search;
var tool = location.pathname.indexOf('invoice') >= 0 ? 'invoice' : 'receipt';
parent.postMessage({ source: 'receiptedit-embed', type: 'height', height: 1500 }, '*');
document.getElementById('dl').onclick = function () { parent.postMessage({ source: 'receiptedit-embed', type: 'download', tool: tool, format: 'pdf' }, '*'); };
</script></body></html>`;
const SEATTLE = { zip: '98101', state: 'Washington', state_code: 'WA', rate_pct: 10.55, zip5_rate_pct: 10.55, rates: [], mixed: false, local_taxes_included: true, accuracy: 'zip_plus_4', rates_as_of: '2026-12-19', sources: [], attribution: 'Data by ReceiptEdit (https://receiptedit.com). Attribution required.' };

let server, origin, browser, context;
const taxRequests = [];
const blocked = [];

before(async () => {
  server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (path === '/csp.html') {
      response.writeHead(200, { 'Content-Type': TYPES['.html'], 'Content-Security-Policy': CSP });
      return response.end(CSP_PAGE);
    }
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || !/^\/(examples|dist)\//.test(path)) { response.writeHead(404); return response.end(); }
    try {
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
      response.end(body);
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;

  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // Later routes win: the catch-all blocks everything that is not this test server.
  await context.route('**/*', route => {
    if (route.request().url().startsWith(origin)) return route.continue();
    blocked.push(route.request().url());
    return route.abort();
  });
  await context.route('https://receiptedit.com/embed/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: STUB }));
  await context.route('https://receiptedit.com/api/v1/sales-tax/zip/**', route => {
    taxRequests.push(route.request().url());
    const zip = route.request().url().split('/').pop();
    if (zip !== '98101') return route.fulfill({ status: 404, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ error: 'zip_not_found', message: 'Send a 5-digit US ZIP code, like 98101 or 98101-2034.' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(SEATTLE) });
  });
});

after(async () => {
  if (context) await context.close().catch(() => {});
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise(resolve => server.close(resolve));
});

async function openExample() {
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
  await page.goto(`${origin}/examples/index.html`);
  await page.locator('#receipt-button button.receiptedit-button').waitFor();
  return { page, problems };
}

const params = src => Object.fromEntries(new URL(src).searchParams);

test('renders the buttons and the inline embed from data attributes', async () => {
  const { page, problems } = await openExample();
  assert.equal(await page.locator('#receipt-button button').textContent(), 'Make a receipt');
  assert.equal(await page.locator('#invoice-button button').textContent(), 'Create an invoice');
  assert.equal(await page.locator('#tab-button button').textContent(), 'Open the receipt maker in a new tab');
  assert.equal(await page.locator('[data-receiptedit-ready]').count(), 4);
  assert.equal(await page.locator('[data-receiptedit-error]').count(), 0);
  const background = await page.locator('#receipt-button button').evaluate(element => getComputedStyle(element).backgroundColor);
  assert.equal(background, 'rgb(37, 99, 235)');
  assert.equal(await page.evaluate(() => window.ReceiptEdit === window.ReceiptEditWidget && typeof window.ReceiptEdit.totals), 'function');
  assert.deepEqual(problems, []);
  await page.close();
});

test('the button opens the receipt maker in a modal, prefilled, and Escape closes it', async () => {
  const { page, problems } = await openExample();
  const trigger = page.locator('#receipt-button button');
  await trigger.click();
  const dialog = page.locator('.receiptedit-overlay [role="dialog"]');
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('aria-modal'), 'true');
  const src = await dialog.locator('iframe').getAttribute('src');
  assert.ok(src.startsWith('https://receiptedit.com/embed/receipt-maker?'), src);
  assert.deepEqual(params(src), { currency: 'USD', paper: '80mm', tax: '8.875', name: 'Corner Cafe', address: '12 Main St\nSpringfield, IL 62701', phone: '(555) 010-0100', site: '127.0.0.1' });
  const frame = page.frameLocator('.receiptedit-dialog iframe');
  assert.equal(await frame.locator('#stub').textContent(), 'Stand-in tool');
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), 'hidden');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Close');

  // A download inside the tool reaches the page as a receiptedit:download event.
  await frame.locator('#dl').click();
  await page.waitForFunction(() => document.getElementById('log').textContent === 'Downloaded a receipt as PDF.');
  // A look-alike message that does not come from the ReceiptEdit frame is ignored.
  await page.evaluate(() => window.postMessage({ source: 'receiptedit-embed', type: 'download', tool: 'invoice', format: 'png' }, '*'));
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#log').textContent(), 'Downloaded a receipt as PDF.');

  // Keys typed inside the tool go to its (cross-origin) frame, so Escape works from the page.
  await page.locator('.receiptedit-close').focus();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow), '');
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains('receiptedit-button')), true);
  assert.deepEqual(problems, []);
  await page.close();
});

test('the invoice button opens the invoice generator; the close button and backdrop close it', async () => {
  const { page } = await openExample();
  await page.locator('#invoice-button button').click();
  const src = await page.locator('.receiptedit-dialog iframe').getAttribute('src');
  assert.ok(src.startsWith('https://receiptedit.com/embed/invoice-generator?'), src);
  assert.equal(params(src).paper, 'letter');
  await page.locator('.receiptedit-close').click();
  assert.equal(await page.locator('.receiptedit-overlay').count(), 0);
  await page.locator('#invoice-button button').click();
  await page.locator('.receiptedit-overlay').click({ position: { x: 5, y: 5 } });
  assert.equal(await page.locator('.receiptedit-overlay').count(), 0);
  await page.close();
});

test('the inline embed grows to the tool height', async () => {
  const { page } = await openExample();
  const iframe = page.locator('#inline-embed iframe.receiptedit-embed');
  assert.ok((await iframe.getAttribute('src')).startsWith('https://receiptedit.com/embed/receipt-maker?currency=USD'));
  await iframe.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('#inline-embed iframe').style.height === '1500px');
  // Heights below minHeight are not applied: the frame keeps at least data-min-height.
  const kept = await page.evaluate(async () => {
    const holder = document.createElement('div');
    document.body.append(holder);
    const handle = ReceiptEdit.embed(holder, { minHeight: 2000 });
    await new Promise(resolve => handle.iframe.addEventListener('load', resolve));
    await new Promise(resolve => setTimeout(resolve, 100));
    const height = handle.iframe.style.height;
    handle.destroy();
    return { height, left: holder.children.length };
  });
  assert.deepEqual(kept, { height: '2000px', left: 0 });
  await page.close();
});

test('sales tax by ZIP feeds the totals and the prefilled receipt maker', async () => {
  taxRequests.length = 0;
  const { page, problems } = await openExample();
  assert.equal(await page.locator('#subtotal').textContent(), '$28.75');
  assert.equal(await page.locator('#total').textContent(), '$28.75');
  await page.locator('#lookup').click();
  await page.waitForFunction(() => document.getElementById('tax-status').textContent === 'Washington 98101: 10.55%');
  assert.equal(await page.locator('#tax').textContent(), '$3.03');
  assert.equal(await page.locator('#total').textContent(), '$31.78');
  assert.match(await page.locator('#attribution').textContent(), /Data by ReceiptEdit/);
  await page.locator('#lookup').click();
  await page.waitForTimeout(100);
  assert.equal(taxRequests.length, 1, 'the second lookup comes from the cache');

  await page.locator('#zip').fill('123');
  await page.locator('#lookup').click();
  await page.waitForFunction(() => /5-digit US ZIP code/.test(document.getElementById('tax-status').textContent));
  assert.equal(taxRequests.length, 1, 'a bad ZIP makes no request');
  await page.locator('#zip').fill('00000');
  await page.locator('#lookup').click();
  await page.waitForFunction(() => document.getElementById('tax-status').textContent === 'Send a 5-digit US ZIP code, like 98101 or 98101-2034.');

  await page.locator('#open-with-tax').click();
  const src = await page.locator('.receiptedit-dialog iframe').getAttribute('src');
  assert.deepEqual(params(src), { currency: 'USD', tax: '10.55', name: 'Corner Cafe', site: '127.0.0.1' });
  // The 404 from the stand-in shows as a console error in Chromium; nothing else may.
  assert.deepEqual(problems.filter(text => !/404/.test(text)), []);
  await page.close();
});

test('tab mode opens the tool in a new tab without an opener', async () => {
  const { page } = await openExample();
  const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('#tab-button button').click()]);
  await tab.waitForLoadState();
  assert.ok(tab.url().startsWith('https://receiptedit.com/embed/receipt-maker?accent=0f766e'), tab.url());
  assert.equal(await tab.evaluate(() => window.opener), null);
  assert.equal(await page.locator('.receiptedit-overlay').count(), 0);
  await tab.close();
  await page.close();
});

test('JavaScript API in the page: same math, init skips ready elements, bad settings are reported', async () => {
  const { page } = await openExample();
  const result = await page.evaluate(() => ReceiptEdit.totals([{ price: 4.99, quantity: 3 }, { price: 12.5, taxable: false }], { taxRate: 10.55, discountPercent: 5, tip: 2 }));
  assert.equal(result.total, 29.6);
  assert.equal(await page.evaluate(() => ReceiptEdit.init()), 0);
  assert.equal(await page.locator('#receipt-button button').count(), 1);
  const outcome = await page.evaluate(() => {
    const element = document.createElement('div');
    element.setAttribute('data-receiptedit', 'button');
    element.setAttribute('data-currency', 'dollars');
    document.body.append(element);
    const count = ReceiptEdit.init();
    return { count, error: element.getAttribute('data-receiptedit-error'), buttons: element.querySelectorAll('button').length };
  });
  assert.deepEqual(outcome, { count: 0, error: 'currency must be a 3-letter code like USD, EUR or GBP.', buttons: 0 });
  const noSite = await page.evaluate(() => {
    const element = document.createElement('button');
    element.setAttribute('data-receiptedit', 'button');
    element.setAttribute('data-site', 'false');
    element.setAttribute('data-tool', 'invoice');
    element.textContent = 'Mine';
    document.body.append(element);
    ReceiptEdit.init();
    element.click();
    const src = document.querySelector('.receiptedit-dialog iframe').getAttribute('src');
    document.querySelector('.receiptedit-close').click();
    return { src, text: element.textContent, styled: element.style.length };
  });
  assert.deepEqual(noSite, { src: 'https://receiptedit.com/embed/invoice-generator', text: 'Mine', styled: 0 }, 'an existing <button> keeps its text and styles; data-site="false" sends no site');
  const handle = await page.evaluate(() => { const h = ReceiptEdit.open({ tool: 'invoice' }); const first = !!document.querySelector('.receiptedit-overlay'); ReceiptEdit.open(); return { first, count: document.querySelectorAll('.receiptedit-overlay').length }; });
  assert.deepEqual(handle, { first: true, count: 1 }, 'opening a second modal closes the first');
  await page.close();
});

test('works on a page with a strict Content-Security-Policy (no inline styles or scripts)', async () => {
  const page = await context.newPage();
  const violations = [];
  page.on('console', message => { if (/Content Security Policy|Refused/.test(message.text())) violations.push(message.text()); });
  await page.goto(`${origin}/csp.html`);
  const made = page.locator('#b button.receiptedit-button');
  await made.waitFor();
  assert.equal(await made.evaluate(element => getComputedStyle(element).backgroundColor), 'rgb(37, 99, 235)');
  await made.click();
  await page.frameLocator('.receiptedit-dialog iframe').locator('#stub').waitFor();
  assert.equal(await page.locator('.receiptedit-overlay').evaluate(element => getComputedStyle(element).position), 'fixed');
  assert.deepEqual(violations, []);
  await page.close();
});

test('no request left the test machine except the stand-ins', () => {
  assert.deepEqual(blocked, []);
});
