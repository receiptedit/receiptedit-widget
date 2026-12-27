# Changelog

## 1.0.0

First release.

- "Make a receipt" and "Create an invoice" buttons from `data-receiptedit` attributes or `ReceiptEdit.button()`.
- `ReceiptEdit.open()`: the receipt maker or invoice generator in a modal or a new tab, prefilled with currency, tax rate, paper size, accent color and business details.
- `ReceiptEdit.embed()`: the tool inline on the page, sized to its content.
- `ReceiptEdit.totals()`: receipt and invoice totals in the browser, rounded like the ReceiptEdit API.
- `ReceiptEdit.salesTax()`: US sales tax by ZIP code from the free ReceiptEdit endpoint, cached for 24 hours.
- `receiptedit:download` event and `onDownload` callback.
- UMD and ES module builds, minified copies, TypeScript types. No dependencies.
