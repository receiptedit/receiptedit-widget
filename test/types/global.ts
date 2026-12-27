// Type check for <script> tag users: the ReceiptEdit global from the UMD file.
/// <reference path="../../dist/receiptedit-widget.d.ts" />
const fromGlobal: number = ReceiptEdit.totals([{ price: 2 }]).total;
ReceiptEdit.open({ tool: 'invoice', mode: 'tab' });
