// Type check for ESM users (import). Compiled with tsc --noEmit only.
import ReceiptEdit, { totals, salesTax, url, open, embed, button, init, ReceiptEditError, type Totals, type SalesTaxResult, type OpenHandle } from 'receiptedit-widget';

const result: Totals = totals([{ description: 'Coffee', quantity: 2, price: 3.5 }, { unitPrice: '1.25', taxable: false }], { taxRate: 8.875, currency: 'USD', tip: 1 });
const total: number = result.total + result.taxes[0].amount;
const viaDefault: Totals = ReceiptEdit.totals([{ price: 1 }]);
const address: string = url({ tool: 'invoice', paper: 'letter', currency: 'EUR', business: { name: 'Corner Cafe' }, site: false, credit: true });

async function lookup(): Promise<number> {
  try {
    const tax: SalesTaxResult = await salesTax('98101', { timeout: 5000 });
    return tax.rate + (tax.rates[0]?.cityRate ?? 0);
  } catch (error) {
    if (error instanceof ReceiptEditError && error.code === 'ZIP_NOT_FOUND') return 0;
    throw error;
  }
}

function ui(element: HTMLElement): void {
  const handle: OpenHandle = open({ mode: 'modal', taxRate: 7.25, onDownload: detail => console.log(detail.format), onClose: () => {} });
  handle.close();
  embed(element, { tool: 'receipt', minHeight: 800 }).destroy();
  const made: HTMLButtonElement = button('#make-receipt', { label: 'Make a receipt', unstyled: true });
  const count: number = init(document);
  void made; void count;
}

// @ts-expect-error tool must be receipt or invoice
url({ tool: 'quote' });
// @ts-expect-error items must be objects
totals([1]);

export { total, viaDefault, address, lookup, ui };
