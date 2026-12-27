// Entry for the <script> tag build (UMD): sets up every data-receiptedit element on the page.
import ReceiptEdit, { init } from './index.js';

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
}

export default ReceiptEdit;
