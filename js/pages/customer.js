/* Customer: buy tickets online (one name + quantities), view orders, download QR/tickets. */
(function () {
  const { useState, useEffect } = React;
  const html = window.html;
  const t = window.t;
  const { Button, Input, Select, Field, Card, Spinner, Empty, errMsg } = window.UI;
  const today = () => new Date().toISOString().slice(0, 10);

  /* One holder name + a quantity per ticket type (Adult / Child / …). */
  function CustomerOrderForm({ onCreated }) {
    const user = window.Store.get().user;
    const [types, setTypes] = useState(null);
    const [qty, setQty] = useState({});
    const [name, setName] = useState(user.name || '');
    const [visitDate, setVisitDate] = useState(today());
    const [payment, setPayment] = useState('card');
    const [busy, setBusy] = useState(false);

    useEffect(() => { window.API.ticketTypes().then((r) => setTypes(r || [])).catch((e) => window.notify(errMsg(e), 'error')); }, []);

    const setCount = (id, n) => setQty({ ...qty, [id]: Math.max(0, n) });
    const totalTickets = Object.values(qty).reduce((a, b) => a + b, 0);
    const total = (types || []).reduce((s, tt) => s + (qty[tt.id] || 0) * Number(tt.price), 0);

    async function submit() {
      if (totalTickets === 0) { window.notify(t('fillFields'), 'error'); return; }
      const holder = name.trim() || user.name || t('guest');
      setBusy(true);
      try {
        const tickets = [];
        (types || []).forEach((tt) => { for (let i = 0; i < (qty[tt.id] || 0); i++) tickets.push({ TicketTypeId: tt.id, HolderName: holder }); });
        const res = await window.API.createOrder({
          UserId: user.userId, IssuedChannel: 'online', PaymentMethod: payment, VisitDate: visitDate, Tickets: tickets,
        });
        window.notify(t('createOrderSuccess'), 'success');
        onCreated(res);
      } catch (e) { window.notify(errMsg(e), 'error'); } finally { setBusy(false); }
    }

    if (!types) return html`<${Spinner} />`;

    return html`<${Card} title=${t('buyTickets')}>
      <div className="grid sm:grid-cols-2 gap-3">
        <${Field} label=${t('holderName')}><${Input} value=${name} onInput=${(e) => setName(e.target.value)} /><//>
        <${Field} label=${t('visitDate')}><${Input} type="date" min=${today()} value=${visitDate} onInput=${(e) => setVisitDate(e.target.value)} /><//>
      </div>
      <${Field} label=${t('paymentMethod')}>
        <${Select} value=${payment} onChange=${(e) => setPayment(e.target.value)}>
          <option value="bkash">${t('bkash')}</option><option value="nagad">${t('nagad')}</option>
          <option value="card">${t('card')}</option><option value="cash">${t('cash')}</option>
        <//><//>

      <div className="mt-2 mb-4">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">${t('quantity')}</div>
        <div className="space-y-2">
          ${types.map((tt) => html`<div key=${tt.id} className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 transition hover:border-emerald-400 hover:shadow-sm">
            <div className="text-sm"><b>${tt.name}</b> <span className="text-slate-500">৳${tt.price}</span></div>
            <div className="flex items-center gap-2">
              <button onClick=${() => setCount(tt.id, (qty[tt.id] || 0) - 1)} className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 text-lg font-bold transition active:scale-90 hover:bg-slate-300 dark:hover:bg-slate-600">−</button>
              <input type="number" min="0" value=${qty[tt.id] || 0} onInput=${(e) => setCount(tt.id, parseInt(e.target.value || '0', 10))} className=${`${window.UI.inputCls} !w-16 text-center`} />
              <button onClick=${() => setCount(tt.id, (qty[tt.id] || 0) + 1)} className="w-8 h-8 rounded-lg text-white text-lg font-bold transition active:scale-90 bg-gradient-to-br from-emerald-500 to-teal-500 hover:brightness-110">+</button>
            </div>
          </div>`)}
        </div>
      </div>

      <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
        <div>
          <div className="text-lg font-semibold text-slate-700 dark:text-slate-200">${t('grandTotal')}: ৳${total.toLocaleString()}</div>
          <div className="text-xs text-slate-500">${totalTickets} ${t('tickets')}</div>
        </div>
        <${Button} onClick=${submit} disabled=${busy || totalTickets === 0}>${busy ? '…' : t('proceedToPay')}<//>
      </div>
    <//>`;
  }

  function MyOrders() {
    const [orders, setOrders] = useState(null);
    const [open, setOpen] = useState(null);
    const user = window.Store.get().user;

    useEffect(() => { window.API.ordersByUser(user.userId).then((r) => setOrders(r || [])).catch((e) => window.notify(errMsg(e), 'error')); }, []);
    async function view(id) { try { setOpen(await window.API.order(id)); } catch (e) { window.notify(errMsg(e), 'error'); } }

    if (open) return html`<${window.Shared.TicketResult} result=${open} onReset=${() => setOpen(null)} />`;
    if (!orders) return html`<${Spinner} />`;
    if (!orders.length) return html`<${Empty} />`;

    return html`<${Card} title=${t('myOrders')}>
      <div className="overflow-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-700">
          <th className="py-2">${t('orderId')}</th><th>${t('createdAt')}</th><th>${t('channel')}</th>
          <th>${t('payStatus')}</th><th className="text-right">${t('total')}</th><th></th></tr></thead>
        <tbody>${orders.map((o) => html`<tr key=${o.id} className="border-b border-slate-100 dark:border-slate-700/50 transition hover:bg-slate-500/5">
          <td className="py-2">#${o.id}</td>
          <td>${(o.createdAt || '').slice(0, 16).replace('T', ' ')}</td>
          <td>${o.channel}</td><td>${o.payStatus}</td>
          <td className="text-right">৳${o.total}</td>
          <td className="text-right"><${Button} variant="ghost" onClick=${() => view(o.id)}>${t('viewQR')}<//></td></tr>`)}</tbody>
      </table></div>
    <//>`;
  }

  function Customer({ tab }) {
    const [result, setResult] = useState(null);
    if (tab === 'myOrders') return html`<${MyOrders} />`;
    return result
      ? html`<${window.Shared.TicketResult} result=${result} onReset=${() => setResult(null)} />`
      : html`<${CustomerOrderForm} onCreated=${setResult} />`;
  }

  window.Pages = window.Pages || {};
  window.Pages.Customer = Customer;
  window.Pages.CustomerTabs = ['buyTickets', 'myOrders'];
})();
