/* Counter staff: issue tickets for a walk-in guest (or a looked-up account) + scan QR codes. */
(function () {
  const { useState, useEffect } = React;
  const html = window.html;
  const t = window.t;
  const { Button, Input, Field, Card, Spinner, errMsg } = window.UI;
  const today = () => new Date().toISOString().slice(0, 10);

  /* Counter order: one buyer (guest name or an existing account found by phone/email)
   * and quantities per ticket type — no per-ticket name entry. */
  function CounterOrderForm({ onCreated }) {
    const [types, setTypes] = useState(null);
    const [qty, setQty] = useState({});                 // { ticketTypeId: count }
    const [visitDate, setVisitDate] = useState(today());
    const [payment, setPayment] = useState('cash');
    const [guestName, setGuestName] = useState('');
    const [contact, setContact] = useState('');
    const [account, setAccount] = useState(null);       // looked-up user
    const [looking, setLooking] = useState(false);
    const [busy, setBusy] = useState(false);
    const user = window.Store.get().user;

    useEffect(() => { window.API.ticketTypes().then((r) => setTypes(r || [])).catch((e) => window.notify(errMsg(e), 'error')); }, []);

    const setCount = (id, n) => setQty({ ...qty, [id]: Math.max(0, n) });
    const totalTickets = Object.values(qty).reduce((a, b) => a + b, 0);
    const total = (types || []).reduce((s, tt) => s + (qty[tt.id] || 0) * Number(tt.price), 0);

    async function lookup() {
      if (!contact.trim()) return;
      setLooking(true);
      try {
        const u = await window.API.findByContact(contact.trim());
        setAccount(u);
        setGuestName(u.name);
        window.notify(t('accountFound') + ': ' + u.name, 'success');
      } catch (e) {
        setAccount(null);
        window.notify(errMsg(e), 'error');
      } finally { setLooking(false); }
    }
    function clearAccount() { setAccount(null); setContact(''); }

    async function submit() {
      if (totalTickets === 0) { window.notify(t('fillFields'), 'error'); return; }
      const holder = (account ? account.name : guestName.trim()) || t('guest');
      setBusy(true);
      try {
        const tickets = [];
        (types || []).forEach((tt) => {
          for (let i = 0; i < (qty[tt.id] || 0); i++) tickets.push({ TicketTypeId: tt.id, HolderName: holder });
        });
        const body = {
          UserId: account ? account.userId : null,
          GuestName: account ? null : (guestName.trim() || null),
          GuestPhone: account ? null : (contact.trim() || null),
          IssuedChannel: 'counter',
          PaymentMethod: payment,
          VisitDate: visitDate,
          Tickets: tickets,
        };
        const res = await window.API.createOrder(body);
        window.notify(t('createOrderSuccess'), 'success');
        onCreated(res);
      } catch (e) { window.notify(errMsg(e), 'error'); } finally { setBusy(false); }
    }

    if (!types) return html`<${Spinner} />`;

    return html`<${Card} title=${t('issueTickets')}>
      <!-- Buyer: phone/email lookup or guest name -->
      <div className="rounded-xl bg-slate-50 dark:bg-slate-900/40 p-4 mb-4">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">${t('findAccount')}</div>
        ${account ? html`<div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-900/30 rounded-lg px-3 py-2">
            <div className="text-sm"><b>${account.name}</b><span className="text-slate-500"> · ${account.phone || account.email}</span>
              <div className="text-xs text-emerald-600">✓ ${t('accountFound')}</div></div>
            <${Button} variant="ghost" onClick=${clearAccount}>${t('clear')}<//>
          </div>`
        : html`<div>
            <div className="flex gap-2">
              <div className="flex-1"><${Input} placeholder=${t('phoneOrEmail')} value=${contact}
                onInput=${(e) => setContact(e.target.value)}
                onKeyDown=${(e) => { if (e.key === 'Enter') lookup(); }} /></div>
              <${Button} variant="secondary" onClick=${lookup} disabled=${looking || !contact.trim()}>${looking ? '…' : t('find')}<//>
            </div>
            <div className="mt-3"><${Field} label=${t('guestName')}>
              <${Input} placeholder=${t('guest')} value=${guestName} onInput=${(e) => setGuestName(e.target.value)} /><//></div>
          </div>`}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <${Field} label=${t('visitDate')}><${Input} type="date" min=${today()} value=${visitDate} onInput=${(e) => setVisitDate(e.target.value)} /><//>
        <${Field} label=${t('paymentMethod')}>
          <select value=${payment} onChange=${(e) => setPayment(e.target.value)} className=${window.UI.inputCls}>
            <option value="cash">${t('cash')}</option><option value="card">${t('card')}</option>
            <option value="bkash">${t('bkash')}</option><option value="nagad">${t('nagad')}</option>
          </select><//>
      </div>

      <!-- Quantity per ticket type -->
      <div className="mt-2 mb-4">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-2">${t('quantity')}</div>
        <div className="space-y-2">
          ${types.map((tt) => html`<div key=${tt.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">
            <div className="text-sm"><b>${tt.name}</b> <span className="text-slate-500">৳${tt.price}</span></div>
            <div className="flex items-center gap-2">
              <button onClick=${() => setCount(tt.id, (qty[tt.id] || 0) - 1)} className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 text-lg font-bold">−</button>
              <input type="number" min="0" value=${qty[tt.id] || 0} onInput=${(e) => setCount(tt.id, parseInt(e.target.value || '0', 10))}
                className=${`${window.UI.inputCls} !w-16 text-center`} />
              <button onClick=${() => setCount(tt.id, (qty[tt.id] || 0) + 1)} className="w-8 h-8 rounded-lg bg-emerald-600 text-white text-lg font-bold">+</button>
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

  function Counter({ tab }) {
    const [result, setResult] = useState(null);
    if (tab === 'scanTicket') return html`<${window.Shared.Scanner} />`;
    return result
      ? html`<${window.Shared.TicketResult} result=${result} onReset=${() => setResult(null)} />`
      : html`<${CounterOrderForm} onCreated=${setResult} />`;
  }

  window.Pages = window.Pages || {};
  window.Pages.Counter = Counter;
  window.Pages.CounterTabs = ['issueTickets', 'scanTicket'];
})();
