// The built files: UMD loading in every mode, same API in every file, size budget, package contents
// and the copy rules (no em or en dashes in any shipped or tracked text).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import vm from 'node:vm';
import * as esm from '../../dist/receiptedit-widget.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const require = createRequire(import.meta.url);
const API = ['DEFAULT_BASE_URL', 'ReceiptEditError', 'VERSION', 'button', 'clearCache', 'currencyDigits', 'embed', 'formatMoney', 'init', 'open', 'salesTax', 'totals', 'url'];
const SAMPLE = [[{ price: 4.99, quantity: 3 }, { price: 12.5, taxable: false }], { taxRate: 10.55, discountPercent: 5, tip: 2 }];

test('ESM build: named exports and the default object match', async () => {
  assert.deepEqual(Object.keys(esm).filter(name => name !== 'default').sort(), API);
  assert.deepEqual(Object.keys(esm.default).sort(), API);
  assert.equal(esm.VERSION, pkg.version);
  const min = await import('../../dist/receiptedit-widget.min.mjs');
  assert.deepEqual(min.totals(...SAMPLE), esm.totals(...SAMPLE));
});

test('UMD build: CommonJS require', () => {
  for (const file of ['receiptedit-widget.js', 'receiptedit-widget.min.js']) {
    const api = require(join(root, 'dist', file));
    assert.deepEqual(Object.keys(api).sort(), API, file);
    assert.equal(api.VERSION, pkg.version);
    assert.deepEqual(api.totals(...SAMPLE), esm.totals(...SAMPLE));
  }
  assert.equal(require(root).VERSION, pkg.version, 'package main resolves');
});

test('UMD build: browser globals and AMD', () => {
  const code = readFileSync(join(root, 'dist/receiptedit-widget.min.js'), 'utf8');
  const plain = vm.createContext({ Intl, URL, URLSearchParams });
  vm.runInContext(code, plain);
  assert.equal(plain.ReceiptEdit, plain.ReceiptEditWidget);
  assert.equal(plain.ReceiptEdit.totals(...SAMPLE).total, 29.6);

  const existing = { mine: true };
  const taken = vm.createContext({ Intl, URL, URLSearchParams, ReceiptEdit: existing });
  vm.runInContext(code, taken);
  assert.equal(taken.ReceiptEdit, existing, 'an existing ReceiptEdit global is left alone');
  assert.equal(typeof taken.ReceiptEditWidget.totals, 'function');

  let defined;
  const amd = vm.createContext({ Intl, URL, URLSearchParams, define: Object.assign((deps, factory) => { defined = factory(); }, { amd: {} }) });
  vm.runInContext(code, amd);
  assert.equal(typeof defined.salesTax, 'function');
  assert.equal(amd.ReceiptEdit, undefined);
});

test('every build is under 10 KB gzipped', () => {
  for (const file of readdirSync(join(root, 'dist')).filter(name => /\.m?js$/.test(name))) {
    const size = gzipSync(readFileSync(join(root, 'dist', file)), { level: 9 }).length;
    assert.ok(size < 10 * 1024, `${file} is ${size} bytes gzipped`);
  }
});

test('npm package holds only dist, README and LICENSE', () => {
  const [packed] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8' }));
  const files = packed.files.map(file => file.path).sort();
  assert.deepEqual(files, [
    'LICENSE', 'README.md',
    'dist/receiptedit-widget.d.mts', 'dist/receiptedit-widget.d.ts',
    'dist/receiptedit-widget.js', 'dist/receiptedit-widget.min.js', 'dist/receiptedit-widget.min.mjs', 'dist/receiptedit-widget.mjs',
    'package.json',
  ]);
});

test('package metadata', () => {
  assert.equal(pkg.name, 'receiptedit-widget');
  assert.equal(pkg.author.name, 'ReceiptEdit');
  assert.equal(pkg.author.email, 'hello@receiptedit.com');
  assert.equal(pkg.license, 'MIT');
  assert.equal(Object.keys(pkg.dependencies || {}).length, 0, 'no runtime dependencies');
  assert.match(readFileSync(join(root, 'LICENSE'), 'utf8'), /Copyright \(c\) 2026 ReceiptEdit/);
});

test('no em or en dashes in any text file', () => {
  const skip = new Set(['node_modules', '.git']);
  const bad = [];
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      if (skip.has(name)) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(m?js|ts|mts|json|md|html|css|txt)$|^LICENSE$/.test(name)) {
        const text = readFileSync(path, 'utf8');
        if (/[\u2013\u2014]/.test(text)) bad.push(relative(root, path));
      }
    }
  };
  walk(root);
  assert.deepEqual(bad, []);
});
