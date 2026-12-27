/*! receiptedit-widget v1.0.0 | MIT License | https://receiptedit.com */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) module.exports = factory();
  else { var api = factory(); root.ReceiptEditWidget = api; if (!root.ReceiptEdit) root.ReceiptEdit = api; }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {
var __receipteditWidget = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/umd.js
  var umd_exports = {};
  __export(umd_exports, {
    default: () => umd_default
  });

  // src/index.js
  var VERSION = "1.0.0";
  var DEFAULT_BASE_URL = "https://receiptedit.com";
  var MESSAGE_SOURCE = "receiptedit-embed";
  var MAX_ITEMS = 100;
  var CACHE_MS = 24 * 60 * 60 * 1e3;
  var TOOLS = {
    receipt: { path: "/embed/receipt-maker", label: "Make a receipt", title: "Receipt maker", papers: ["58mm", "76mm", "80mm", "112mm"] },
    invoice: { path: "/embed/invoice-generator", label: "Create an invoice", title: "Invoice generator", papers: ["a4", "letter"] }
  };
  var TEXT_LIMITS = { name: 100, address: 300, email: 254, phone: 40, website: 200 };
  var EMBED_CURRENCIES = "USD EUR GBP JPY INR KRW CAD AUD NZD MXN BRL CHF SEK NOK DKK PLN CZK HUF TRY ILS ZAR NGN KES EGP AED SAR QAR SGD HKD CNY TWD PHP MYR THB IDR VND PKR BDT LKR".split(" ");
  var SITE_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
  var BRAND_BLUE = "#2563eb";
  var ReceiptEditError = class extends Error {
    constructor(message, code, { field, status, cause } = {}) {
      super(message);
      this.name = "ReceiptEditError";
      this.code = code;
      if (field !== void 0) this.field = field;
      if (status !== void 0) this.status = status;
      if (cause !== void 0) this.cause = cause;
    }
  };
  var inputError = (message, field) => new ReceiptEditError(message, "INVALID_INPUT", { field });
  var isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  var given = (value) => value !== void 0 && value !== null && value !== "";
  function readNumber(value, field, { min, max, fallback, required = false }) {
    if (!given(value)) {
      if (required) throw inputError(`${field} is required.`, field);
      return fallback;
    }
    const parsed = typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : value;
    if (typeof parsed !== "number" || !Number.isFinite(parsed)) throw inputError(`${field} must be a number.`, field);
    if (parsed < min || parsed > max) throw inputError(`${field} must be between ${min} and ${max}.`, field);
    return parsed;
  }
  function readBoolean(value, field, fallback) {
    if (value === void 0 || value === null) return fallback;
    if (typeof value !== "boolean") throw inputError(`${field} must be true or false.`, field);
    return value;
  }
  function readCurrency(value, field = "currency") {
    if (typeof value !== "string" || !/^[A-Za-z]{3}$/.test(value)) throw inputError(`${field} must be a 3-letter code like USD, EUR or GBP.`, field);
    return value.toUpperCase();
  }
  var knownCurrencies;
  function currencyDigits(currency) {
    const code = readCurrency(currency);
    if (knownCurrencies === void 0) {
      try {
        knownCurrencies = typeof Intl.supportedValuesOf === "function" ? new Set(Intl.supportedValuesOf("currency")) : null;
      } catch (e) {
        knownCurrencies = null;
      }
    }
    if (knownCurrencies && !knownCurrencies.has(code)) throw inputError(`currency ${code} is not supported.`, "currency");
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits;
    } catch (e) {
      throw inputError(`currency ${code} is not supported.`, "currency");
    }
  }
  function allocate(amount, weights) {
    const sum = weights.reduce((total, weight) => total + weight, 0);
    if (!amount || !sum) return weights.map(() => 0);
    const parts = weights.map((weight) => Math.trunc(amount * weight / sum));
    let left = amount - parts.reduce((total, part) => total + part, 0);
    const order = weights.map((weight, index) => index).sort((a, b) => Math.abs(weights[b]) - Math.abs(weights[a]));
    for (let step = 0; left !== 0 && step < order.length * 2; step++) {
      const index = order[step % order.length];
      parts[index] += Math.sign(left);
      left -= Math.sign(left);
    }
    return parts;
  }
  function totals(items, options = {}) {
    if (!Array.isArray(items)) throw inputError("items must be an array.", "items");
    if (!items.length) throw inputError("items must have at least one item.", "items");
    if (items.length > MAX_ITEMS) throw inputError(`items can have at most ${MAX_ITEMS} entries.`, "items");
    if (options === null || options === void 0) options = {};
    if (!isObject(options)) throw inputError("options must be an object.", "options");
    const currency = given(options.currency) ? readCurrency(options.currency) : "USD";
    const digits = currencyDigits(currency);
    const scale = 10 ** digits;
    const minor = (amount) => Math.round(amount * scale + (amount >= 0 ? 1e-9 : -1e-9));
    const major = (units) => units / scale;
    const taxRate = readNumber(options.taxRate, "taxRate", { min: 0, max: 100, fallback: 0 });
    const pricesIncludeTax = readBoolean(options.pricesIncludeTax, "pricesIncludeTax", false);
    const lines = items.map((item, index) => {
      const field = `items[${index}]`;
      if (!isObject(item)) throw inputError(`${field} must be an object.`, field);
      if (given(item.price) && given(item.unitPrice)) throw inputError(`Send either ${field}.price or ${field}.unitPrice, not both.`, `${field}.unitPrice`);
      const quantity = readNumber(item.quantity, `${field}.quantity`, { min: 0, max: 1e6, fallback: 1 });
      const priceField = given(item.unitPrice) ? `${field}.unitPrice` : `${field}.price`;
      const price = readNumber(given(item.unitPrice) ? item.unitPrice : item.price, priceField, { min: -1e9, max: 1e9, required: true });
      const gross = minor(quantity * price);
      if (given(item.discount) && given(item.discountPercent)) throw inputError(`Send either ${field}.discount or ${field}.discountPercent, not both.`, `${field}.discountPercent`);
      const discountPercent2 = readNumber(item.discountPercent, `${field}.discountPercent`, { min: 0, max: 100, fallback: 0 });
      const discount2 = discountPercent2 ? Math.round(gross * discountPercent2 / 100) : minor(readNumber(item.discount, `${field}.discount`, { min: 0, max: 1e9, fallback: 0 }));
      if (discount2 && (gross <= 0 || discount2 > gross)) throw inputError(`${field}.discount cannot be larger than the line amount.`, `${field}.discount`);
      const taxable = readBoolean(item.taxable, `${field}.taxable`, true);
      const lineRate = readNumber(item.taxRate, `${field}.taxRate`, { min: 0, max: 100, fallback: void 0 });
      if (lineRate !== void 0 && !taxable) throw inputError(`${field} cannot have taxRate and taxable: false.`, `${field}.taxRate`);
      if (item.description !== void 0 && item.description !== null && typeof item.description !== "string") throw inputError(`${field}.description must be text.`, `${field}.description`);
      return {
        description: item.description || "",
        quantity,
        priceUnits: minor(price),
        discountUnits: discount2,
        amountUnits: gross - discount2,
        rate: !taxable ? 0 : lineRate !== void 0 ? lineRate : taxRate
      };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.amountUnits, 0);
    if (given(options.discount) && given(options.discountPercent)) throw inputError("Send either discount or discountPercent, not both.", "discountPercent");
    const discountPercent = readNumber(options.discountPercent, "discountPercent", { min: 0, max: 100, fallback: 0 });
    const discount = discountPercent ? Math.round(Math.max(0, subtotal) * discountPercent / 100) : minor(readNumber(options.discount, "discount", { min: 0, max: 1e9, fallback: 0 }));
    if (discount > Math.max(0, subtotal)) throw inputError("discount cannot be larger than the subtotal.", "discount");
    const shares = allocate(discount, lines.map((line) => line.amountUnits));
    const groups = /* @__PURE__ */ new Map();
    lines.forEach((line, index) => {
      if (!line.rate) return;
      groups.set(line.rate, (groups.get(line.rate) || 0) + line.amountUnits - shares[index]);
    });
    const taxes = [...groups].map(([rate, base]) => ({
      rate,
      amount: pricesIncludeTax ? base - Math.round(base * 100 / (100 + rate)) : Math.round(base * rate / 100),
      base
    }));
    const tax = taxes.reduce((sum, line) => sum + line.amount, 0);
    const shipping = minor(readNumber(options.shipping, "shipping", { min: 0, max: 1e9, fallback: 0 }));
    const tip = minor(readNumber(options.tip, "tip", { min: 0, max: 1e9, fallback: 0 }));
    const total = subtotal - discount + (pricesIncludeTax ? 0 : tax) + shipping + tip;
    if (Math.abs(total) > 1e12) throw inputError("The total is too large.", "items");
    return {
      currency,
      digits,
      pricesIncludeTax,
      subtotal: major(subtotal),
      discount: major(discount),
      tax: major(tax),
      taxes: taxes.map((line) => ({ rate: line.rate, amount: major(line.amount), taxableAmount: major(line.base) })),
      shipping: major(shipping),
      tip: major(tip),
      total: major(total),
      lines: lines.map((line) => ({ description: line.description, quantity: line.quantity, price: major(line.priceUnits), discount: major(line.discountUnits), amount: major(line.amountUnits), taxRate: line.rate }))
    };
  }
  function formatMoney(amount, { currency = "USD", locale } = {}) {
    if (typeof amount !== "number" || !Number.isFinite(amount)) throw inputError("amount must be a number.", "amount");
    const code = readCurrency(currency);
    const digits = currencyDigits(code);
    return new Intl.NumberFormat(locale, { style: "currency", currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
  }
  function readBaseUrl(value) {
    if (!given(value)) return DEFAULT_BASE_URL;
    let parsed;
    try {
      parsed = new URL(value);
    } catch (e) {
      throw inputError("baseUrl must be an absolute URL.", "baseUrl");
    }
    if (!["https:", "http:"].includes(parsed.protocol)) throw inputError("baseUrl must be an http(s) URL.", "baseUrl");
    return parsed.origin;
  }
  var salesTaxCache = /* @__PURE__ */ new Map();
  function readZip(value) {
    const zip = typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 99999 ? String(value).padStart(5, "0") : value;
    if (typeof zip !== "string" || !/^\d{5}(?:-?\d{4})?$/.test(zip.trim())) throw new ReceiptEditError("zip must be a 5-digit US ZIP code, like 98101 or 98101-2034.", "INVALID_ZIP", { field: "zip" });
    const digits = zip.trim().replace("-", "");
    return digits.length === 9 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
  }
  var optionalNumber = (value) => typeof value === "number" && Number.isFinite(value) ? value : null;
  function normalizeSalesTax(body) {
    if (!isObject(body) || typeof body.rate_pct !== "number") throw new ReceiptEditError("The sales tax answer was not in the expected format.", "BAD_RESPONSE");
    const rates = Array.isArray(body.rates) ? body.rates : [];
    return Object.freeze({
      zip: String(body.zip || ""),
      state: body.state || null,
      stateCode: body.state_code || null,
      rate: body.rate_pct,
      zip5Rate: optionalNumber(body.zip5_rate_pct),
      rates: Object.freeze(rates.map((part) => Object.freeze({
        rate: optionalNumber(part.combined_rate_pct),
        stateRate: optionalNumber(part.state_rate_pct),
        countyRate: optionalNumber(part.county_rate_pct),
        cityRate: optionalNumber(part.city_rate_pct),
        specialRate: optionalNumber(part.special_rate_pct),
        jurisdiction: part.jurisdiction || null,
        share: optionalNumber(part.share)
      }))),
      mixed: Boolean(body.mixed),
      localTaxesIncluded: Boolean(body.local_taxes_included),
      accuracy: body.accuracy || null,
      accuracyNote: body.accuracy_note || null,
      ratesAsOf: body.rates_as_of || null,
      note: body.note || null,
      sources: Object.freeze(Array.isArray(body.sources) ? body.sources.slice() : []),
      attribution: body.attribution || "Data by ReceiptEdit (https://receiptedit.com)."
    });
  }
  function salesTax(zip, options = {}) {
    let url2, key, fetchImpl, timeout;
    try {
      if (!isObject(options)) throw inputError("options must be an object.", "options");
      const code = readZip(zip);
      const base = readBaseUrl(options.baseUrl);
      fetchImpl = options.fetch || (typeof fetch === "function" ? fetch : null);
      if (typeof fetchImpl !== "function") throw new ReceiptEditError("No fetch function is available here. Pass options.fetch.", "NO_FETCH");
      timeout = readNumber(options.timeout, "timeout", { min: 1, max: 12e4, fallback: 15e3 });
      url2 = `${base}/api/v1/sales-tax/zip/${code}`;
      key = url2;
    } catch (error) {
      return Promise.reject(error);
    }
    const cached = salesTaxCache.get(key);
    if (cached && cached.expires > Date.now() && !options.signal) return cached.promise;
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
    const outer = options.signal;
    const onAbort = () => controller && controller.abort();
    if (outer && controller) {
      if (outer.aborted) controller.abort();
      else outer.addEventListener("abort", onAbort, { once: true });
    }
    const promise = (async () => {
      let response;
      try {
        response = await fetchImpl(url2, __spreadValues({ method: "GET", headers: { Accept: "application/json" }, credentials: "omit" }, controller ? { signal: controller.signal } : {}));
      } catch (cause) {
        const aborted = controller && controller.signal.aborted;
        throw new ReceiptEditError(aborted ? outer && outer.aborted ? "The sales tax lookup was canceled." : "The sales tax lookup timed out." : "The sales tax lookup could not reach ReceiptEdit.", aborted ? outer && outer.aborted ? "ABORTED" : "TIMEOUT" : "NETWORK_ERROR", { cause });
      } finally {
        if (timer) clearTimeout(timer);
        if (outer) outer.removeEventListener("abort", onAbort);
      }
      let body = null;
      try {
        body = await response.json();
      } catch (e) {
        body = null;
      }
      if (response.status === 404) throw new ReceiptEditError(body && body.message || "No sales tax data for this ZIP code.", "ZIP_NOT_FOUND", { status: 404, field: "zip" });
      if (response.status === 429) throw new ReceiptEditError("Too many sales tax lookups. Please wait a minute.", "RATE_LIMITED", { status: 429 });
      if (!response.ok) throw new ReceiptEditError(`The sales tax lookup failed (HTTP ${response.status}).`, "HTTP_ERROR", { status: response.status });
      return normalizeSalesTax(body);
    })();
    if (!outer) {
      salesTaxCache.set(key, { promise, expires: Date.now() + CACHE_MS });
      promise.catch(() => {
        var _a;
        if (((_a = salesTaxCache.get(key)) == null ? void 0 : _a.promise) === promise) salesTaxCache.delete(key);
      });
    }
    return promise;
  }
  function clearCache() {
    salesTaxCache.clear();
  }
  function readTool(value) {
    const tool = value === void 0 || value === null ? "receipt" : value;
    if (!Object.prototype.hasOwnProperty.call(TOOLS, tool)) throw inputError('tool must be "receipt" or "invoice".', "tool");
    return tool;
  }
  function readText(value, field, max, multiline = false) {
    if (!given(value)) return null;
    if (typeof value !== "string") throw inputError(`${field} must be text.`, field);
    const text = multiline ? value.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim()).filter(Boolean).join("\n") : value.replace(/\s+/g, " ").trim();
    if (Array.from(text).length > max) throw inputError(`${field} can be at most ${max} characters.`, field);
    return text || null;
  }
  function defaultSite() {
    try {
      const host = typeof location !== "undefined" && location.hostname ? location.hostname.toLowerCase() : "";
      return host && host.length <= 100 && SITE_PATTERN.test(host) ? host : null;
    } catch (e) {
      return null;
    }
  }
  function url(options = {}) {
    if (options === null || options === void 0) options = {};
    if (!isObject(options)) throw inputError("options must be an object.", "options");
    const tool = readTool(options.tool);
    const base = readBaseUrl(options.baseUrl);
    const params = new URLSearchParams();
    if (given(options.currency)) {
      const currency = readCurrency(options.currency);
      if (!EMBED_CURRENCIES.includes(currency)) throw inputError(`The receipt maker and invoice generator cannot start in ${currency}. Use one of ${EMBED_CURRENCIES.join(", ")}.`, "currency");
      params.set("currency", currency);
    }
    if (given(options.paper)) {
      const paper = typeof options.paper === "string" ? options.paper.toLowerCase() : "";
      if (!TOOLS[tool].papers.includes(paper)) throw inputError(`paper for the ${tool} tool must be one of ${TOOLS[tool].papers.join(", ")}.`, "paper");
      params.set("paper", paper);
    }
    if (given(options.accent)) {
      if (typeof options.accent !== "string" || !/^#?[0-9a-f]{6}$/i.test(options.accent)) throw inputError("accent must be a hex color like #2563eb.", "accent");
      params.set("accent", options.accent.replace("#", "").toLowerCase());
    }
    if (given(options.taxRate)) {
      const rate = Math.round(readNumber(options.taxRate, "taxRate", { min: 0, max: 100 }) * 1e3) / 1e3;
      params.set("tax", String(rate));
    }
    const business = options.business;
    if (business !== void 0 && business !== null) {
      if (!isObject(business)) throw inputError("business must be an object.", "business");
      for (const name of Object.keys(TEXT_LIMITS)) {
        const text = readText(business[name], `business.${name}`, TEXT_LIMITS[name], name === "address");
        if (text) params.set(name, text);
      }
      if (given(business.logo)) {
        let logo;
        try {
          logo = new URL(business.logo);
        } catch (e) {
          logo = null;
        }
        if (!logo || logo.protocol !== "https:" || logo.username || logo.password || logo.href.length > 500) throw inputError("business.logo must be an https:// image link of at most 500 characters.", "business.logo");
        params.set("logo", logo.href);
      }
    }
    if (options.site !== false) {
      let site = null;
      if (given(options.site)) {
        site = typeof options.site === "string" ? options.site.trim().toLowerCase().replace(/\.$/, "") : "";
        if (!site || site.length > 100 || !SITE_PATTERN.test(site)) throw inputError("site must be a hostname like example.com.", "site");
      } else site = defaultSite();
      if (site) params.set("site", site);
    }
    const credit = readBoolean(options.credit, "credit", void 0);
    if (credit !== void 0) params.set("credit", credit ? "1" : "0");
    const query = params.toString();
    return `${base}${TOOLS[tool].path}${query ? `?${query}` : ""}`;
  }
  var inBrowser = () => typeof window !== "undefined" && typeof document !== "undefined";
  function requireBrowser(name) {
    if (!inBrowser()) throw new ReceiptEditError(`${name}() needs a browser page.`, "NO_DOCUMENT");
  }
  function resolveElement(target, name) {
    const element = typeof target === "string" ? document.querySelector(target) : target;
    if (!element || element.nodeType !== 1) throw inputError(`${name} target must be an element or a CSS selector that matches one.`, "target");
    return element;
  }
  function style(element, rules) {
    for (const [name, value] of Object.entries(rules)) element.style.setProperty(name, value);
    return element;
  }
  function listenToFrame(iframe, base, handlers) {
    const origin = new URL(base).origin;
    const onMessage = (event) => {
      if (event.origin !== origin || event.source !== iframe.contentWindow) return;
      const data = event.data;
      if (!isObject(data) || data.source !== MESSAGE_SOURCE) return;
      if (data.type === "height" && typeof data.height === "number" && handlers.height) handlers.height(data.height);
      if (data.type === "download" && handlers.download) {
        const detail = { tool: data.tool, format: data.format };
        handlers.download(detail);
        try {
          document.dispatchEvent(new CustomEvent("receiptedit:download", { detail }));
        } catch (e) {
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }
  function makeFrame(src, title) {
    const iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.title = title;
    iframe.setAttribute("loading", "lazy");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.setAttribute("allow", "clipboard-write");
    return style(iframe, { display: "block", width: "100%", border: "0", background: "#fff" });
  }
  var openModal = null;
  function open(options = {}) {
    requireBrowser("open");
    if (options === null || options === void 0) options = {};
    if (!isObject(options)) throw inputError("options must be an object.", "options");
    const mode = options.mode === void 0 ? "modal" : options.mode;
    if (mode !== "modal" && mode !== "tab") throw inputError('mode must be "modal" or "tab".', "mode");
    const tool = readTool(options.tool);
    const src = url(options);
    const base = readBaseUrl(options.baseUrl);
    if (mode === "tab") {
      const opened = window.open(src, "_blank");
      if (opened) {
        try {
          opened.opener = null;
        } catch (e) {
        }
      }
      return { mode, url: src, element: null, iframe: null, opened: Boolean(opened), close() {
        if (opened && !opened.closed) opened.close();
      } };
    }
    if (openModal) openModal.close();
    const previousFocus = document.activeElement;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    const overlay = style(document.createElement("div"), {
      position: "fixed",
      inset: "0",
      "z-index": "2147483000",
      background: "rgba(15, 23, 42, 0.6)",
      display: "flex",
      "align-items": "center",
      "justify-content": "center",
      padding: "16px",
      "box-sizing": "border-box"
    });
    overlay.className = "receiptedit-overlay";
    const small = typeof window.matchMedia === "function" && window.matchMedia("(max-width: 640px)").matches;
    if (small) overlay.style.setProperty("padding", "0");
    const dialog = style(document.createElement("div"), {
      position: "relative",
      width: "100%",
      "max-width": "1100px",
      height: small ? "100%" : "min(92vh, 960px)",
      background: "#fff",
      "border-radius": small ? "0" : "12px",
      overflow: "hidden",
      display: "flex",
      "flex-direction": "column",
      "box-shadow": "0 24px 64px rgba(15, 23, 42, 0.35)",
      "box-sizing": "border-box"
    });
    dialog.className = "receiptedit-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", options.title || `${TOOLS[tool].title} by ReceiptEdit`);
    dialog.tabIndex = -1;
    const bar = style(document.createElement("div"), {
      display: "flex",
      "align-items": "center",
      "justify-content": "space-between",
      gap: "8px",
      padding: "8px 8px 8px 16px",
      "border-bottom": "1px solid #e2e8f0",
      font: '600 15px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      color: "#0f172a"
    });
    const heading = document.createElement("span");
    heading.textContent = options.title || TOOLS[tool].title;
    const closeButton = style(document.createElement("button"), {
      border: "0",
      background: "transparent",
      color: "#334155",
      cursor: "pointer",
      "font-size": "24px",
      "line-height": "1",
      width: "40px",
      height: "40px",
      "border-radius": "8px",
      padding: "0"
    });
    closeButton.type = "button";
    closeButton.className = "receiptedit-close";
    closeButton.setAttribute("aria-label", "Close");
    closeButton.textContent = "×";
    bar.append(heading, closeButton);
    const iframe = makeFrame(src, options.title || `${TOOLS[tool].title} by ReceiptEdit`);
    iframe.removeAttribute("loading");
    style(iframe, { flex: "1 1 auto", height: "100%", "min-height": "0" });
    dialog.append(bar, iframe);
    overlay.append(dialog);
    let closed = false;
    const stopListening = listenToFrame(iframe, base, {
      download: (detail) => {
        if (typeof options.onDownload === "function") options.onDownload(detail);
      }
    });
    const onKey = (event) => {
      if (event.key === "Escape") handle.close();
    };
    const handle = {
      mode,
      url: src,
      element: overlay,
      iframe,
      opened: true,
      close() {
        if (closed) return;
        closed = true;
        stopListening();
        document.removeEventListener("keydown", onKey, true);
        overlay.remove();
        root.style.overflow = previousOverflow;
        if (openModal === handle) openModal = null;
        if (previousFocus && typeof previousFocus.focus === "function") {
          try {
            previousFocus.focus();
          } catch (e) {
          }
        }
        if (typeof options.onClose === "function") options.onClose();
      }
    };
    closeButton.addEventListener("click", () => handle.close());
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) handle.close();
    });
    document.addEventListener("keydown", onKey, true);
    root.style.overflow = "hidden";
    document.body.append(overlay);
    openModal = handle;
    closeButton.focus();
    return handle;
  }
  function embed(target, options = {}) {
    requireBrowser("embed");
    const container = resolveElement(target, "embed()");
    if (options === null || options === void 0) options = {};
    if (!isObject(options)) throw inputError("options must be an object.", "options");
    const tool = readTool(options.tool);
    const minHeight = readNumber(options.minHeight, "minHeight", { min: 200, max: 5e3, fallback: 720 });
    const src = url(options);
    const base = readBaseUrl(options.baseUrl);
    const iframe = makeFrame(src, options.title || `${TOOLS[tool].title} by ReceiptEdit`);
    iframe.className = "receiptedit-embed";
    iframe.style.setProperty("height", `${minHeight}px`);
    const stopListening = listenToFrame(iframe, base, {
      height: (height) => iframe.style.setProperty("height", `${Math.max(minHeight, Math.min(1e5, Math.ceil(height)))}px`),
      download: (detail) => {
        if (typeof options.onDownload === "function") options.onDownload(detail);
      }
    });
    container.append(iframe);
    return {
      url: src,
      iframe,
      destroy() {
        stopListening();
        iframe.remove();
      }
    };
  }
  function button(target, options = {}) {
    requireBrowser("button");
    const container = resolveElement(target, "button()");
    if (options === null || options === void 0) options = {};
    if (!isObject(options)) throw inputError("options must be an object.", "options");
    const tool = readTool(options.tool);
    url(options);
    let element = container;
    if (container.tagName !== "BUTTON") {
      element = document.createElement("button");
      element.type = "button";
      element.textContent = options.label || TOOLS[tool].label;
      if (!options.unstyled) {
        style(element, {
          display: "inline-flex",
          "align-items": "center",
          gap: "8px",
          padding: "10px 18px",
          border: "0",
          "border-radius": "8px",
          background: given(options.accent) ? `#${String(options.accent).replace("#", "")}` : BRAND_BLUE,
          color: "#fff",
          cursor: "pointer",
          font: '600 15px/1.2 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
        });
      }
      container.append(element);
    }
    element.classList.add("receiptedit-button");
    element.addEventListener("click", (event) => {
      event.preventDefault();
      open(options);
    });
    return element;
  }
  var BOOL = { true: true, false: false, 1: true, 0: false, yes: true, no: false };
  function optionsFromData(element) {
    const data = element.dataset;
    const options = {};
    const copy = (from, to = from) => {
      if (given(data[from])) options[to] = data[from];
    };
    copy("tool");
    copy("mode");
    copy("currency");
    copy("taxRate");
    copy("paper");
    copy("accent");
    copy("label");
    copy("title");
    copy("minHeight");
    if (given(data.site)) options.site = data.site === "false" ? false : data.site;
    if (given(data.credit)) {
      if (!(data.credit in BOOL)) throw inputError("data-credit must be true or false.", "credit");
      options.credit = BOOL[data.credit];
    }
    if (data.unstyled !== void 0) options.unstyled = data.unstyled !== "false";
    const business = {};
    for (const name of ["name", "address", "email", "phone", "website", "logo"]) {
      const key = `business${name[0].toUpperCase()}${name.slice(1)}`;
      if (given(data[key])) business[name] = data[key];
    }
    if (Object.keys(business).length) options.business = business;
    return options;
  }
  function init(root) {
    if (!inBrowser()) return 0;
    const scope = root || document;
    let count = 0;
    for (const element of scope.querySelectorAll("[data-receiptedit]")) {
      if (element.hasAttribute("data-receiptedit-ready")) continue;
      const kind = element.getAttribute("data-receiptedit");
      try {
        const options = optionsFromData(element);
        if (kind === "embed") embed(element, options);
        else if (kind === "button" || kind === "") button(element, options);
        else throw inputError('data-receiptedit must be "button" or "embed".', "data-receiptedit");
        element.setAttribute("data-receiptedit-ready", "");
        count++;
      } catch (error) {
        element.setAttribute("data-receiptedit-error", error && error.message ? error.message : "error");
        if (typeof console !== "undefined") console.error("[receiptedit-widget]", error);
      }
    }
    return count;
  }
  var ReceiptEdit = { VERSION, DEFAULT_BASE_URL, ReceiptEditError, totals, formatMoney, currencyDigits, salesTax, clearCache, url, open, embed, button, init };
  var index_default = ReceiptEdit;

  // src/umd.js
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init());
    else init();
  }
  var umd_default = index_default;
  return __toCommonJS(umd_exports);
})();
return __receipteditWidget.default;
});
