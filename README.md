# receiptedit-widget

Add a free receipt maker and invoice generator to any website with one script tag. Visitors click **Make a receipt**, fill in the receipt in a modal and download it as a PDF or PNG. No sign-up, no API key.

The same small library also does receipt math in the browser and looks up US sales tax by ZIP code.

- **Receipt maker button and modal**: one `data-receiptedit` attribute, prefilled with your business name, currency, tax rate and paper size.
- **Inline embed**: the receipt maker or invoice generator right on your page, sized to its content.
- **`ReceiptEdit.totals(items, options)`**: subtotal, discounts, tax per rate, shipping, tip and total, rounded the same way as the ReceiptEdit API. Pure math, no network.
- **`ReceiptEdit.salesTax(zip)`**: combined state and local sales tax rate for any US ZIP code from the free [ReceiptEdit sales tax endpoint](https://receiptedit.com/developers#zip-sales-tax). No key needed.
- Zero dependencies, under 8 KB gzipped, TypeScript types, MIT license.

Powered by [ReceiptEdit](https://receiptedit.com), the free online [receipt maker](https://receiptedit.com/receipt-maker) and [invoice generator](https://receiptedit.com/invoice-generator). API docs: [receiptedit.com/developers](https://receiptedit.com/developers).

## Install

From a CDN:

```html
<script src="https://cdn.jsdelivr.net/npm/receiptedit-widget@1/dist/receiptedit-widget.min.js"></script>
```

Or from npm:

```sh
npm install receiptedit-widget
```

```js
import { totals, salesTax, open } from 'receiptedit-widget';
```

The script tag build sets the global `ReceiptEdit` (and `ReceiptEditWidget`, which is always set, in case your page already uses the name `ReceiptEdit`). It also works with CommonJS `require` and AMD.

## A "Make a receipt" button

```html
<div data-receiptedit="button"
     data-currency="USD"
     data-tax-rate="8.875"
     data-paper="80mm"
     data-business-name="Corner Cafe"
     data-business-address="12 Main St, Springfield, IL 62701"></div>
```

The script turns the element into a button. Clicking it opens the receipt maker in a modal with your details already filled in. For an invoice generator button, add `data-tool="invoice"` (paper sizes `a4` and `letter`).

If the element is already a `<button>`, it is used as it is, with your own text and styles:

```html
<button data-receiptedit="button" data-tool="invoice" class="my-button">New invoice</button>
```

From JavaScript:

```js
ReceiptEdit.button('#receipt-button', { currency: 'USD', taxRate: 8.875, label: 'Make a receipt' });
```

### Data attributes

| Attribute | Example | Meaning |
| --- | --- | --- |
| `data-receiptedit` | `button` or `embed` | What to make. |
| `data-tool` | `receipt` (default) or `invoice` | Receipt maker or invoice generator. |
| `data-mode` | `modal` (default) or `tab` | Open in a modal or in a new tab (buttons only). |
| `data-currency` | `USD` | Starting currency. One of the 39 currencies the tools support (USD, EUR, GBP, JPY, INR, CAD, AUD and more). |
| `data-tax-rate` | `8.875` | Starting tax rate in percent, 0 to 100. |
| `data-paper` | `80mm` | Receipts: `58mm`, `76mm`, `80mm`, `112mm`. Invoices: `a4`, `letter`. |
| `data-accent` | `#0f766e` | Color of buttons inside the tool, and of the widget button. |
| `data-business-name`, `-address`, `-email`, `-phone`, `-website`, `-logo` | `Corner Cafe` | Your business details for the top of the receipt or the invoice "From" block. The logo must be an `https://` image link. |
| `data-label` | `Make a receipt` | Button text. |
| `data-unstyled` | (no value) | Add no inline styles; style `.receiptedit-button` yourself. |
| `data-min-height` | `720` | Smallest height of an inline embed, in pixels. |
| `data-site` | `false` | Do not send your hostname for usage counts. |
| `data-credit` | `true` or `false` | `true` makes the small "Made with ReceiptEdit" line a link; `false` hides it. |

A wrong value never breaks your page: the element gets a `data-receiptedit-error` attribute with the reason and the error is logged to the console.

## Open the receipt maker from code

```js
const handle = ReceiptEdit.open({
  tool: 'receipt',          // or 'invoice'
  mode: 'modal',            // or 'tab'
  currency: 'USD',
  taxRate: 8.875,
  paper: '80mm',
  business: { name: 'Corner Cafe', phone: '(555) 010-0100' },
  onDownload: ({ tool, format }) => console.log(`Downloaded a ${tool} as ${format}`),
  onClose: () => console.log('closed'),
});
// handle.close() closes it from code.
```

The modal closes with its close button, a click on the backdrop or Escape (while focus is on your page; key presses inside the tool belong to the tool). On small screens it fills the screen.

## Inline embed

```html
<div data-receiptedit="embed" data-currency="EUR" data-paper="80mm"></div>
```

```js
const embedded = ReceiptEdit.embed('#receipt-maker', { tool: 'invoice', paper: 'a4' });
// embedded.destroy() removes it.
```

The frame grows and shrinks with the tool, so there is no inner scroll bar.

## Receipt totals

```js
const result = ReceiptEdit.totals([
  { description: 'Latte', quantity: 2, price: 4.75 },
  { description: 'Muffin', price: 3.25, discountPercent: 10 },
  { description: 'Gift card', price: 25, taxable: false },
], { taxRate: 10.55, tip: 2, currency: 'USD' });

result.subtotal; // 37.42
result.tax;      // 1.31
result.total;    // 40.73
result.taxes;    // [{ rate: 10.55, amount: 1.31, taxableAmount: 12.42 }]
```

Items: `description`, `quantity` (default 1), `price` (or `unitPrice`), `discount` or `discountPercent`, `taxable` (default `true`) and `taxRate` (a rate for just this line). Options: `currency` (default `USD`), `taxRate`, `pricesIncludeTax` (VAT style), `discount` or `discountPercent` for the whole receipt, `shipping` and `tip`. Numbers may also be numeric strings such as `"4.99"`.

Money is worked out in whole cents (or yen, or fils) with the same rules as the ReceiptEdit API: each line is rounded, a receipt discount is spread over the lines in proportion, then tax is rounded once per rate. The tests compare the results with the API's own totals endpoint. Bad input throws a `ReceiptEditError` with `code: 'INVALID_INPUT'` and `field` naming the problem, like `items[1].price`.

`ReceiptEdit.formatMoney(40.73, { currency: 'USD' })` gives `"$40.73"`.

## US sales tax by ZIP code

```js
const tax = await ReceiptEdit.salesTax('98101');
tax.rate;        // 10.55 (combined state and local rate, percent)
tax.state;       // "Washington"
tax.accuracy;    // "zip_plus_4"
tax.attribution; // "Data by ReceiptEdit (https://receiptedit.com). Attribution required."

const result = ReceiptEdit.totals(items, { taxRate: tax.rate });
ReceiptEdit.open({ taxRate: tax.rate });
```

ZIP+4 codes work too (`'98101-2034'`). Answers are cached in memory for 24 hours. The data is free to use with credit: show the `attribution` text (or a link to https://receiptedit.com) near the rate. Errors have a `code`: `INVALID_ZIP` (checked before any request), `ZIP_NOT_FOUND`, `RATE_LIMITED`, `NETWORK_ERROR`, `TIMEOUT`, `ABORTED` or `HTTP_ERROR`. Options: `signal`, `timeout` (milliseconds, default 15000) and `fetch`.

Rates for receipts made in the ReceiptEdit receipt maker, invoice generator and API come from the same data. More endpoints (sales tax by state, VAT and GST by country) are in the [API docs](https://receiptedit.com/developers).

## Events

After a visitor downloads a receipt or invoice, the `onDownload` callback runs and `document` gets a `receiptedit:download` event:

```js
document.addEventListener('receiptedit:download', event => {
  console.log(event.detail); // { tool: 'receipt', format: 'pdf' }
});
```

Only messages from the ReceiptEdit frame itself are accepted.

## Content Security Policy

The widget adds no `<style>` tags and no inline scripts; it sets styles through the DOM, so it works on pages with a strict policy. Allow ReceiptEdit as a frame source and, for `salesTax()`, as a connect source:

```
frame-src https://receiptedit.com; connect-src https://receiptedit.com
```

## Privacy

The script sets no cookies and makes no requests of its own. The ReceiptEdit frame loads when a visitor opens the tool (an inline embed loads when it scrolls into view), and `salesTax()` calls the sales tax endpoint. The widget passes your page's hostname as `site` so ReceiptEdit can count use per site; turn that off with `site: false` or `data-site="false"`. The embedded tools need no account and load no ad or analytics scripts.

## Browser support

All current browsers (Chrome, Edge, Firefox, Safari on desktop and mobile). The build targets ES2017.

## Examples

`examples/index.html` shows every feature: buttons, the inline embed, totals with a ZIP code tax lookup and download events. Open it from a local web server after `npm run build`.

## Development

```sh
npm install
npm test             # build, type checks, unit tests, headless Chromium tests
npm run test:live    # read-only checks against https://receiptedit.com (no key, no documents)
```

## License

MIT. Made by [ReceiptEdit](https://receiptedit.com). Questions: hello@receiptedit.com.
