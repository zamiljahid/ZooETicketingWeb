/* Shared UI primitives. Exposes window.UI and the global `html` tagged template. */
window.html = htm.bind(React.createElement);
const { useState, useEffect, useRef } = React;
const html = window.html;
const t = window.t;

/* ---- buttons / inputs ---- */
function Button({ children, onClick, variant = 'primary', type = 'button', disabled, className = '' }) {
  return html`<button type=${type} disabled=${disabled} onClick=${onClick}
    className=${`btn btn-${variant} ${className}`}>${children}</button>`;
}

function Field({ label, children }) {
  return html`<label className="block mb-3">
    <span className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1.5">${label}</span>
    ${children}</label>`;
}

const inputCls = 'inp';

function Input(props) { return html`<input ...${props} className=${`${inputCls} ${props.className || ''}`} />`; }
function Select({ children, ...props }) { return html`<select ...${props} className=${`${inputCls} ${props.className || ''}`}>${children}</select>`; }

/* ---- layout ---- */
function Card({ title, children, actions, className = '' }) {
  return html`<div className=${`glass lift card-anim rounded-2xl p-5 ${className}`}>
    ${title && html`<div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">${title}</h3>${actions}</div>`}
    ${children}</div>`;
}

function Stat({ label, value, icon, accent = 'emerald' }) {
  const ring = { emerald: 'text-emerald-600 bg-emerald-100/70 dark:bg-emerald-900/40',
    sky: 'text-sky-600 bg-sky-100/70 dark:bg-sky-900/40', amber: 'text-amber-600 bg-amber-100/70 dark:bg-amber-900/40',
    violet: 'text-violet-600 bg-violet-100/70 dark:bg-violet-900/40' }[accent];
  return html`<div className="glass lift card-anim rounded-2xl p-5 flex items-center gap-4">
    <div className=${`w-12 h-12 rounded-xl grid place-items-center text-2xl shrink-0 ${ring}`}>${icon}</div>
    <div className="min-w-0"><div className="text-2xl font-bold text-slate-800 dark:text-slate-100 truncate">${value}</div>
      <div className="text-sm text-slate-500 dark:text-slate-400 truncate">${label}</div></div></div>`;
}

function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return html`<div className="fixed inset-0 z-50 grid place-items-center bg-black/40 backdrop-blur-sm p-4" onClick=${onClose}>
    <div className="glass pop rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-auto"
      onClick=${(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">${title}</h3>
        <button onClick=${onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-2xl leading-none">×</button></div>
      ${children}</div></div>`;
}

function Spinner({ label }) {
  return html`<div className="flex items-center justify-center gap-3 py-10 text-slate-500 dark:text-slate-300">
    <div className="w-6 h-6 border-2 border-slate-300 border-t-emerald-500 rounded-full spin"></div>
    <span>${label || t('loading')}</span></div>`;
}

function Empty({ label }) {
  return html`<div className="text-center py-10 text-slate-400 dark:text-slate-500">${label || t('noData')}</div>`;
}

/* ---- toasts ---- */
function Toaster() {
  const s = window.useStore();
  const color = { info: 'bg-slate-800', success: 'bg-emerald-600', error: 'bg-red-600' };
  return html`<div className="fixed bottom-4 right-4 z-[60] space-y-2">
    ${s.toasts.map((x) => html`<div key=${x.id}
      className=${`text-white text-sm px-4 py-3 rounded-lg shadow-lg max-w-xs ${color[x.type] || color.info} animate-[fadeIn_.2s]`}
      onClick=${() => window.Store.dismissToast(x.id)}>${x.msg}</div>`)}</div>`;
}

/* ---- QR code ----
 * The QR is drawn directly onto a <canvas> we own, using the `qrcode-generator`
 * library (global `qrcode`). Two reasons:
 *   1. node-qrcode ("QRCode") has no browser build on the CDN — it 404s, so it was
 *      never defined and the QR box stayed blank everywhere.
 *   2. A self-drawn canvas (no <img>) is snapshotted reliably by html2canvas, so the
 *      QR always appears in the downloaded ticket too. */
function QR({ text, size = 160 }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!text || typeof qrcode === 'undefined') { setReady(false); return; }
    try {
      /* global qrcode */
      const qr = qrcode(0, 'M');            // type 0 = auto-pick smallest version
      qr.addData(String(text));
      qr.make();
      const count = qr.getModuleCount();
      const cell = Math.max(1, Math.floor(size / (count + 2)));   // 1-module quiet zone each side
      const dim = cell * (count + 2);
      const off = cell;
      const dpr = window.devicePixelRatio || 1;
      el.width = dim * dpr; el.height = dim * dpr;
      el.style.width = dim + 'px'; el.style.height = dim + 'px';
      const ctx = el.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, dim, dim);
      ctx.fillStyle = '#0f172a';
      for (let r = 0; r < count; r++)
        for (let c = 0; c < count; c++)
          if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
      setReady(true);
    } catch (e) { setReady(false); }
  }, [text, size]);
  return html`<canvas ref=${ref}
    style=${{ width: size + 'px', height: size + 'px' }}
    className=${`block rounded ${ready ? '' : 'bg-slate-100 animate-pulse'}`}></canvas>`;
}

function downloadQR(container, filename) {
  const img = container.querySelector('img');
  const canvas = container.querySelector('canvas');
  const url = img ? img.src : (canvas && canvas.toDataURL('image/png'));
  if (!url) return;
  saveDataUrl(url, (filename || 'ticket') + '.png');
}

function saveDataUrl(url, filename) {
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
}

/* Render a whole ticket DOM node to a PNG (uses html2canvas). */
async function downloadNode(node, filename) {
  if (!node || typeof html2canvas === 'undefined') return;
  // Wait for any <img> data-URLs to finish decoding before the snapshot, so
  // nothing renders as an empty box.
  await Promise.all([...node.querySelectorAll('img')].map((img) =>
    (img.complete && img.naturalWidth) ? Promise.resolve()
      : (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
  const canvas = await html2canvas(node, {
    backgroundColor: '#ffffff', scale: 2, logging: false, useCORS: true, imageTimeout: 15000,
    ignoreElements: (el) => el.classList && el.classList.contains('no-print'),
  });
  saveDataUrl(canvas.toDataURL('image/png'), (filename || 'ticket') + '.png');
}

/* Download every .ticket-print node inside a container, one PNG each. */
async function downloadAllTickets(container, prefix = 'ticket') {
  if (!container) return;
  const nodes = container.querySelectorAll('.ticket-print');
  let i = 1;
  for (const node of nodes) { await downloadNode(node, `${prefix}-${i}`); i++; }
}

/* ---- error helper ---- */
function errMsg(e) {
  if (!navigator.onLine) return t('connectionLost');
  return (e && e.message) || t('errGeneric');
}

window.UI = { Button, Field, Input, Select, Card, Stat, Modal, Spinner, Empty, Toaster, QR, downloadQR, downloadNode, downloadAllTickets, errMsg, inputCls };
