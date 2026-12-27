// Builds dist/: ESM (.mjs), UMD (.js for <script> tags, CommonJS and AMD), minified copies and types.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const source = readFileSync(join(root, 'src/index.js'), 'utf8');
if (!source.includes(`export const VERSION = '${pkg.version}';`)) throw new Error(`VERSION in src/index.js does not match package.json ${pkg.version}`);

const banner = `/*! receiptedit-widget v${pkg.version} | MIT License | https://receiptedit.com */`;
const target = ['es2017'];
const GLOBAL = '__receipteditWidget';

async function bundle(entry, options) {
  const result = await build({ entryPoints: [join(root, entry)], bundle: true, write: false, target, legalComments: 'none', charset: 'utf8', ...options });
  return result.outputFiles[0].text;
}

// UMD: AMD define(), CommonJS module.exports, or the ReceiptEditWidget global. ReceiptEdit is
// also set as a global unless the page already has one.
function umd(code, minified) {
  const n = minified ? '' : '\n';
  return `${banner}\n(function (root, factory) {${n}` +
    `  if (typeof define === 'function' && define.amd) define([], factory);${n}` +
    `  else if (typeof module === 'object' && module.exports) module.exports = factory();${n}` +
    `  else { var api = factory(); root.ReceiptEditWidget = api; if (!root.ReceiptEdit) root.ReceiptEdit = api; }${n}` +
    `})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {\n` +
    `${code.trim()}\nreturn ${GLOBAL}.default;\n});\n`;
}

mkdirSync(dist, { recursive: true });
const files = {
  'receiptedit-widget.mjs': `${banner}\n${await bundle('src/index.js', { format: 'esm' })}`,
  'receiptedit-widget.min.mjs': `${banner}\n${await bundle('src/index.js', { format: 'esm', minify: true })}`,
  'receiptedit-widget.js': umd(await bundle('src/umd.js', { format: 'iife', globalName: GLOBAL }), false),
  'receiptedit-widget.min.js': umd(await bundle('src/umd.js', { format: 'iife', globalName: GLOBAL, minify: true }), true),
};

// Types: the ESM declarations as they are (.d.mts), and a CommonJS/UMD version (.d.ts) that
// wraps the same declarations in a namespace with "export =" and a global for <script> users.
const types = readFileSync(join(root, 'src/index.d.ts'), 'utf8');
const marker = 'declare const ReceiptEdit: {';
const cut = types.indexOf(marker);
if (cut < 0) throw new Error('src/index.d.ts must declare the default ReceiptEdit object last');
const body = types.slice(0, cut).replace(/^\/\/ Types for receiptedit-widget\..*\n/, '').replace(/^export declare /gm, 'export ').trim();
files['receiptedit-widget.d.mts'] = types;
files['receiptedit-widget.d.ts'] = `// Types for receiptedit-widget (CommonJS and <script> tag). https://receiptedit.com\n` +
  `export = ReceiptEdit;\nexport as namespace ReceiptEdit;\n\ndeclare namespace ReceiptEdit {\n` +
  body.split('\n').map(line => (line ? `  ${line}` : line)).join('\n') + '\n}\n';

for (const [name, text] of Object.entries(files)) writeFileSync(join(dist, name), text);
for (const name of Object.keys(files).filter(name => /\.m?js$/.test(name))) {
  const bytes = Buffer.byteLength(files[name]);
  console.log(`${name.padEnd(30)} ${String(bytes).padStart(7)} B  ${String(gzipSync(files[name], { level: 9 }).length).padStart(6)} B gzip`);
}
