// Sales tax lookups with a stand-in fetch (no network).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { salesTax, clearCache, ReceiptEditError } from '../../dist/receiptedit-widget.mjs';

const SEATTLE = {
  zip: '98101', state: 'Washington', state_code: 'WA', rate_pct: 10.55, zip5_rate_pct: 10.55,
  rates: [{ combined_rate_pct: 10.55, state_rate_pct: 6.5, county_rate_pct: null, city_rate_pct: 4.05, special_rate_pct: null, jurisdiction: 'Washington; SEATTLE', share: 1 }],
  mixed: false, local_taxes_included: true, accuracy: 'zip_plus_4', accuracy_note: 'From the state files.', rates_as_of: '2026-12-19',
  note: 'General sales tax rate for most goods.', sources: ['https://example.org/source'], attribution: 'Data by ReceiptEdit (https://receiptedit.com). Attribution required.',
};

function fakeFetch(reply) {
  const calls = [];
  const fn = async (address, init) => {
    calls.push({ address, init });
    const answer = typeof reply === 'function' ? await reply(address, init) : reply;
    if (answer instanceof Error) throw answer;
    const { status = 200, body = SEATTLE } = answer || {};
    return { status, ok: status >= 200 && status < 300, json: async () => (typeof body === 'string' ? JSON.parse(body) : body) };
  };
  fn.calls = calls;
  return fn;
}

const fails = async (promise, code, extra = {}) => {
  await assert.rejects(promise, error => {
    assert.ok(error instanceof ReceiptEditError);
    assert.equal(error.code, code);
    for (const [key, value] of Object.entries(extra)) assert.equal(error[key], value);
    return true;
  });
};

beforeEach(() => clearCache());

test('looks up a ZIP code and returns camelCase fields', async () => {
  const fetch = fakeFetch();
  const result = await salesTax('98101', { fetch });
  assert.equal(fetch.calls.length, 1);
  assert.equal(fetch.calls[0].address, 'https://receiptedit.com/api/v1/sales-tax/zip/98101');
  assert.equal(fetch.calls[0].init.method, 'GET');
  assert.equal(fetch.calls[0].init.credentials, 'omit');
  assert.equal(fetch.calls[0].init.headers.Accept, 'application/json');
  assert.equal(result.rate, 10.55);
  assert.equal(result.state, 'Washington');
  assert.equal(result.stateCode, 'WA');
  assert.equal(result.zip5Rate, 10.55);
  assert.deepEqual({ ...result.rates[0] }, { rate: 10.55, stateRate: 6.5, countyRate: null, cityRate: 4.05, specialRate: null, jurisdiction: 'Washington; SEATTLE', share: 1 });
  assert.equal(result.localTaxesIncluded, true);
  assert.equal(result.accuracy, 'zip_plus_4');
  assert.equal(result.ratesAsOf, '2026-12-19');
  assert.match(result.attribution, /ReceiptEdit/);
  assert.ok(Object.isFrozen(result));
});

test('ZIP formats: numbers, ZIP+4 with and without a dash', async () => {
  const fetch = fakeFetch();
  await salesTax(2134, { fetch });
  await salesTax(' 98101-2034 ', { fetch });
  await salesTax('981012034', { fetch });
  assert.deepEqual(fetch.calls.map(call => call.address.split('/').pop()), ['02134', '98101-2034']);
});

test('answers are cached for 24 hours and shared by lookups in flight', async () => {
  const fetch = fakeFetch();
  const [a, b] = await Promise.all([salesTax('98101', { fetch }), salesTax('98101', { fetch })]);
  assert.equal(a, b);
  await salesTax('98101', { fetch });
  assert.equal(fetch.calls.length, 1);
  clearCache();
  await salesTax('98101', { fetch });
  assert.equal(fetch.calls.length, 2);
});

test('a bad ZIP is refused before any request', async () => {
  const fetch = fakeFetch();
  for (const zip of ['', '9810', 'abcde', '98101-20', null, 123456, 1.5, {}]) await fails(salesTax(zip, { fetch }), 'INVALID_ZIP', { field: 'zip' });
  assert.equal(fetch.calls.length, 0);
});

test('unknown ZIP: ZIP_NOT_FOUND with the API message, and not cached', async () => {
  const fetch = fakeFetch({ status: 404, body: { error: 'zip_not_found', message: 'Send a 5-digit US ZIP code, like 98101 or 98101-2034.' } });
  await fails(salesTax('00000', { fetch }), 'ZIP_NOT_FOUND', { status: 404, message: 'Send a 5-digit US ZIP code, like 98101 or 98101-2034.' });
  await fails(salesTax('00000', { fetch }), 'ZIP_NOT_FOUND');
  assert.equal(fetch.calls.length, 2);
});

test('HTTP and network failures', async () => {
  await fails(salesTax('98101', { fetch: fakeFetch({ status: 429, body: '{}' }) }), 'RATE_LIMITED', { status: 429 });
  await fails(salesTax('98101', { fetch: fakeFetch({ status: 503, body: '{}' }) }), 'HTTP_ERROR', { status: 503 });
  await fails(salesTax('98101', { fetch: fakeFetch(new TypeError('Failed to fetch')) }), 'NETWORK_ERROR');
  await fails(salesTax('98101', { fetch: fakeFetch({ status: 200, body: { hello: 'world' } }) }), 'BAD_RESPONSE');
  await fails(salesTax('98101', { fetch: fakeFetch(async () => ({ status: 200, body: 'not json' })) }), 'BAD_RESPONSE');
});

const hanging = (address, init) => new Promise((resolve, reject) => {
  init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
});

test('timeout and cancel', async () => {
  await fails(salesTax('98101', { fetch: fakeFetch(hanging), timeout: 20 }), 'TIMEOUT');
  const controller = new AbortController();
  const pending = salesTax('98101', { fetch: fakeFetch(hanging), signal: controller.signal });
  controller.abort();
  await fails(pending, 'ABORTED');
  await fails(salesTax('98101', { fetch: fakeFetch(), timeout: 0 }), 'INVALID_INPUT', { field: 'timeout' });
});

test('baseUrl and missing fetch', async () => {
  const fetch = fakeFetch();
  await salesTax('98101', { fetch, baseUrl: 'http://localhost:3074/' });
  assert.equal(fetch.calls[0].address, 'http://localhost:3074/api/v1/sales-tax/zip/98101');
  const saved = globalThis.fetch;
  globalThis.fetch = undefined;
  try { await fails(salesTax('98101'), 'NO_FETCH'); } finally { globalThis.fetch = saved; }
  await fails(salesTax('98101', 'options'), 'INVALID_INPUT', { field: 'options' });
});
