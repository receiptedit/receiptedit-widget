// Type check for CommonJS users (require).
import ReceiptEdit = require('receiptedit-widget');

const result: ReceiptEdit.Totals = ReceiptEdit.totals([{ price: 4.99, quantity: 3 }], { taxRate: 10.55 });
const address: string = ReceiptEdit.url({ currency: 'USD' });
const pending: Promise<ReceiptEdit.SalesTaxResult> = ReceiptEdit.salesTax(98101);
const error = new ReceiptEdit.ReceiptEditError('x', 'INVALID_INPUT', { field: 'zip' });

export { result, address, pending, error };
