// Types for receiptedit-widget. https://receiptedit.com

/** Error codes this library uses. */
export type ReceiptEditErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_ZIP'
  | 'ZIP_NOT_FOUND'
  | 'RATE_LIMITED'
  | 'HTTP_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'ABORTED'
  | 'BAD_RESPONSE'
  | 'NO_FETCH'
  | 'NO_DOCUMENT';

export declare class ReceiptEditError extends Error {
  constructor(message: string, code: ReceiptEditErrorCode, details?: { field?: string; status?: number; cause?: unknown });
  readonly name: 'ReceiptEditError';
  /** What went wrong, for example INVALID_INPUT or ZIP_NOT_FOUND. */
  code: ReceiptEditErrorCode;
  /** The input that was wrong, like "items[0].price" or "zip". */
  field?: string;
  /** HTTP status of a failed sales tax lookup. */
  status?: number;
}

/** A number, or a numeric string like "4.99". */
export type NumberLike = number | string;

export interface LineItem {
  description?: string;
  /** Default 1. From 0 to 1,000,000. */
  quantity?: NumberLike;
  /** Price of one unit. Use price or unitPrice. */
  price?: NumberLike;
  unitPrice?: NumberLike;
  /** Amount off this line, in money. Use discount or discountPercent. */
  discount?: NumberLike;
  /** Percent off this line, 0 to 100. */
  discountPercent?: NumberLike;
  /** false leaves this line untaxed. Default true. */
  taxable?: boolean;
  /** This line's own tax rate in percent, instead of options.taxRate. */
  taxRate?: NumberLike;
}

export interface TotalsOptions {
  /** 3-letter currency code. Default USD. Amounts round to its minor unit (2 places for USD, 0 for JPY). */
  currency?: string;
  /** Tax rate in percent, 0 to 100, for example 8.875. Default 0. */
  taxRate?: NumberLike;
  /** true when prices already include tax (VAT style): tax is worked out of the prices. */
  pricesIncludeTax?: boolean;
  /** Amount off the whole receipt. Use discount or discountPercent. */
  discount?: NumberLike;
  /** Percent off the whole receipt, 0 to 100. */
  discountPercent?: NumberLike;
  shipping?: NumberLike;
  tip?: NumberLike;
}

export interface TotalsLine {
  description: string;
  quantity: number;
  price: number;
  discount: number;
  /** quantity x price, minus the line discount. */
  amount: number;
  /** Tax rate used for this line (0 when untaxed). */
  taxRate: number;
}

export interface TaxLine {
  rate: number;
  amount: number;
  /** The amount this rate applies to, after discounts. */
  taxableAmount: number;
}

export interface Totals {
  currency: string;
  /** Decimal places of the currency. */
  digits: number;
  pricesIncludeTax: boolean;
  subtotal: number;
  discount: number;
  tax: number;
  /** One entry per tax rate in use. */
  taxes: TaxLine[];
  shipping: number;
  tip: number;
  total: number;
  lines: TotalsLine[];
}

export interface SalesTaxOptions {
  /** Cancels the lookup. Lookups with a signal are not cached. */
  signal?: AbortSignal;
  /** Milliseconds before the lookup gives up. Default 15000. */
  timeout?: number;
  /** A fetch function to use instead of the global one. */
  fetch?: typeof fetch;
  /** Default https://receiptedit.com. */
  baseUrl?: string;
}

export interface SalesTaxRatePart {
  /** Combined rate in percent for this part of the ZIP code. */
  rate: number | null;
  stateRate: number | null;
  countyRate: number | null;
  cityRate: number | null;
  specialRate: number | null;
  jurisdiction: string | null;
  /** Share of the ZIP code in this area, 0 to 1. */
  share: number | null;
}

export interface SalesTaxResult {
  /** The ZIP code as looked up, like "98101" or "98101-2034". */
  zip: string;
  state: string | null;
  stateCode: string | null;
  /** Combined sales tax rate in percent, like 10.55. */
  rate: number;
  zip5Rate: number | null;
  rates: readonly SalesTaxRatePart[];
  /** true when the ZIP code crosses a city or county line and has more than one rate. */
  mixed: boolean;
  localTaxesIncluded: boolean;
  /** How exact the rate is: address, zip_plus_4, zip, estimate, estimate_partial, statewide or state_only. */
  accuracy: string | null;
  accuracyNote: string | null;
  /** Date of the rate data, like "2026-12-19". */
  ratesAsOf: string | null;
  note: string | null;
  sources: readonly string[];
  /** Show this credit near the rate: the data is free with attribution. */
  attribution: string;
}

export interface BusinessDetails {
  /** Up to 100 characters. */
  name?: string;
  /** Up to 300 characters and 5 lines. */
  address?: string;
  email?: string;
  phone?: string;
  website?: string;
  /** https:// link to a logo image. The image host must allow cross-origin use. */
  logo?: string;
}

export interface UrlOptions {
  /** "receipt" (default) opens the receipt maker; "invoice" opens the invoice generator. */
  tool?: 'receipt' | 'invoice';
  /** 3-letter currency code to start with, like USD or EUR. */
  currency?: string;
  /** Tax rate in percent to start with, 0 to 100 (up to 3 decimals). */
  taxRate?: NumberLike;
  /** Receipt maker: 58mm, 76mm, 80mm or 112mm. Invoice generator: a4 or letter. */
  paper?: '58mm' | '76mm' | '80mm' | '112mm' | 'a4' | 'letter';
  /** Button and highlight color inside the tool, like #2563eb. */
  accent?: string;
  /** Your business details, printed at the top of the receipt or in the invoice "From" block. */
  business?: BusinessDetails;
  /** Your site's hostname, counted for usage stats. Default: the page's hostname. false sends none. */
  site?: string | false;
  /** true links the "Made with ReceiptEdit" line under the tool; false hides it. */
  credit?: boolean;
  /** Default https://receiptedit.com. */
  baseUrl?: string;
}

export interface DownloadDetail {
  tool: 'receipt' | 'invoice';
  format: 'pdf' | 'png';
}

export interface OpenOptions extends UrlOptions {
  /** "modal" (default) shows the tool over the page; "tab" opens it in a new tab. */
  mode?: 'modal' | 'tab';
  /** Title of the modal. */
  title?: string;
  /** Called after a visitor downloads a PDF or PNG. */
  onDownload?: (detail: DownloadDetail) => void;
  /** Called when the modal closes. */
  onClose?: () => void;
}

export interface OpenHandle {
  mode: 'modal' | 'tab';
  url: string;
  /** The modal overlay (null in tab mode). */
  element: HTMLElement | null;
  iframe: HTMLIFrameElement | null;
  /** false when the browser blocked the new tab. */
  opened: boolean;
  close(): void;
}

export interface EmbedOptions extends UrlOptions {
  /** Smallest frame height in pixels. Default 720. */
  minHeight?: NumberLike;
  title?: string;
  onDownload?: (detail: DownloadDetail) => void;
}

export interface EmbedHandle {
  url: string;
  iframe: HTMLIFrameElement;
  destroy(): void;
}

export interface ButtonOptions extends OpenOptions {
  /** Button text. Default "Make a receipt" (or "Create an invoice"). */
  label?: string;
  /** true adds no inline styles, so your own CSS for .receiptedit-button applies. */
  unstyled?: boolean;
}

export declare const VERSION: string;
export declare const DEFAULT_BASE_URL: string;

/** Receipt or invoice totals, worked out locally with no network. */
export declare function totals(items: LineItem[], options?: TotalsOptions): Totals;
/** An amount formatted as money, like "$1,234.50". */
export declare function formatMoney(amount: number, options?: { currency?: string; locale?: string | string[] }): string;
/** Decimal places of a currency: 2 for USD, 0 for JPY, 3 for KWD. */
export declare function currencyDigits(currency: string): number;
/** Combined US sales tax rate for a ZIP code, from ReceiptEdit's free endpoint. No key. */
export declare function salesTax(zip: string | number, options?: SalesTaxOptions): Promise<SalesTaxResult>;
/** Forgets cached sales tax answers. */
export declare function clearCache(): void;
/** Address of the embeddable receipt maker or invoice generator with your settings. */
export declare function url(options?: UrlOptions): string;
/** Opens the receipt maker or invoice generator in a modal or a new tab. */
export declare function open(options?: OpenOptions): OpenHandle;
/** Puts the receipt maker or invoice generator inline in an element. */
export declare function embed(target: Element | string, options?: EmbedOptions): EmbedHandle;
/** Adds a "Make a receipt" button, or wires an existing button. */
export declare function button(target: Element | string, options?: ButtonOptions): HTMLButtonElement;
/** Sets up every data-receiptedit element inside root (default: the whole page). */
export declare function init(root?: ParentNode): number;

declare const ReceiptEdit: {
  readonly VERSION: typeof VERSION;
  readonly DEFAULT_BASE_URL: typeof DEFAULT_BASE_URL;
  readonly ReceiptEditError: typeof ReceiptEditError;
  totals: typeof totals;
  formatMoney: typeof formatMoney;
  currencyDigits: typeof currencyDigits;
  salesTax: typeof salesTax;
  clearCache: typeof clearCache;
  url: typeof url;
  open: typeof open;
  embed: typeof embed;
  button: typeof button;
  init: typeof init;
};
export default ReceiptEdit;
