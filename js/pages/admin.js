/* Admin console: analytics overview + management of ticket types, gates, sales control, staff. */
(function () {
  const { useState, useEffect, useRef, useMemo } = React;
  const html = window.html;
  const t = window.t;
  const { Button, Input, Select, Field, Card, Stat, Modal, Spinner, Empty, errMsg } = window.UI;
  const today = () => new Date().toISOString().slice(0, 10);

  const PALETTE = ['#059669', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#ef4444', '#6366f1'];
  const TICK = '#94a3b8';

  /* Self-contained Chart.js canvas: (re)builds when its config changes, cleans up on unmount. */
  function ChartBox({ cfg, height = 'h-64' }) {
    const ref = useRef(null);
    const inst = useRef(null);
    useEffect(() => {
      if (!ref.current || !cfg) return;
      if (inst.current) inst.current.destroy();
      /* global Chart */
      inst.current = new Chart(ref.current, cfg);
      return () => { if (inst.current) { inst.current.destroy(); inst.current = null; } };
    }, [cfg]);
    return html`<div className=${height}><canvas ref=${ref}></canvas></div>`;
  }

  const baseOpts = (extra = {}) => ({
    responsive: true, maintainAspectRatio: false,
    animation: { duration: 700, easing: 'easeOutQuart' },
    interaction: { mode: 'nearest', intersect: false },
    plugins: {
      legend: { labels: { color: TICK, usePointStyle: true, padding: 14 } },
      tooltip: { backgroundColor: 'rgba(15,23,42,.92)', padding: 10, cornerRadius: 8, titleColor: '#fff', bodyColor: '#e2e8f0', displayColors: true },
    },
    ...extra,
  });
  const axisOpts = baseOpts({ scales: { x: { ticks: { color: TICK }, grid: { display: false } }, y: { ticks: { color: TICK }, beginAtZero: true, grid: { color: 'rgba(148,163,184,.15)' } } }, plugins: { legend: { display: false }, tooltip: { backgroundColor: 'rgba(15,23,42,.92)', padding: 10, cornerRadius: 8 } } });
  const sumBy = (rows, keyFn, valFn) => {
    const m = {};
    rows.forEach((r) => { const k = keyFn(r); m[k] = (m[k] || 0) + Number(valFn(r) || 0); });
    return m;
  };

  /* ----- Analytics overview ----- */
  function Overview() {
    const [sales, setSales] = useState(null);
    const [gates, setGates] = useState(null);
    const [range, setRange] = useState({ from: '', to: '' });
    const [loading, setLoading] = useState(true);

    async function load() {
      setLoading(true);
      try {
        const [s, g] = await Promise.all([
          window.API.analyticsSales(range.from || undefined, range.to || undefined),
          window.API.analyticsGates(undefined),
        ]);
        setSales(Array.isArray(s) ? s : []);
        setGates(Array.isArray(g) ? g : []);
      } catch (e) { window.notify(errMsg(e), 'error'); }
      finally { setLoading(false); }
    }
    useEffect(() => { load(); }, []);

    // --- chart configs (memoised so charts only rebuild when data changes) ---
    const revTrend = useMemo(() => {
      if (!sales || !sales.length) return null;
      const m = sumBy(sales, (r) => r.date, (r) => r.revenue);
      const labels = Object.keys(m).sort();
      return { type: 'line', data: { labels, datasets: [{ label: t('revenue'), data: labels.map((l) => m[l]), borderColor: '#059669', backgroundColor: 'rgba(5,150,105,.15)', fill: true, tension: .3 }] }, options: axisOpts };
    }, [sales]);

    const byType = useMemo(() => {
      if (!sales || !sales.length) return null;
      const m = sumBy(sales, (r) => r.ticketType, (r) => r.count);
      const labels = Object.keys(m);
      return { type: 'doughnut', data: { labels, datasets: [{ data: labels.map((l) => m[l]), backgroundColor: PALETTE, hoverOffset: 10, borderWidth: 0 }] }, options: baseOpts() };
    }, [sales]);

    const revByType = useMemo(() => {
      if (!sales || !sales.length) return null;
      const m = sumBy(sales, (r) => r.ticketType, (r) => r.revenue);
      const labels = Object.keys(m);
      return { type: 'bar', data: { labels, datasets: [{ label: t('revenue'), data: labels.map((l) => m[l]), backgroundColor: PALETTE }] }, options: axisOpts };
    }, [sales]);

    const byChannel = useMemo(() => {
      if (!sales || !sales.length) return null;
      const m = sumBy(sales, (r) => r.channel, (r) => r.count);
      const labels = Object.keys(m);
      return { type: 'doughnut', data: { labels, datasets: [{ data: labels.map((l) => m[l]), backgroundColor: ['#0ea5e9', '#f59e0b', '#8b5cf6', '#14b8a6'], hoverOffset: 10, borderWidth: 0 }] }, options: baseOpts() };
    }, [sales]);

    const gateEntries = useMemo(() => {
      if (!gates || !gates.length) return null;
      const m = sumBy(gates.filter((g) => /allow/i.test(g.result)), (r) => r.gate, (r) => r.total);
      const labels = Object.keys(m).sort((a, b) => m[b] - m[a]);
      if (!labels.length) return null;
      return { type: 'bar', data: { labels, datasets: [{ label: t('entriesByGate'), data: labels.map((l) => m[l]), backgroundColor: '#10b981' }] }, options: { ...axisOpts, indexAxis: 'y' } };
    }, [gates]);

    const allowedDenied = useMemo(() => {
      if (!gates || !gates.length) return null;
      const allowed = gates.filter((g) => /allow/i.test(g.result)).reduce((a, b) => a + b.total, 0);
      const denied = gates.reduce((a, b) => a + b.total, 0) - allowed;
      return { type: 'doughnut', data: { labels: [t('allowed'), t('denied')], datasets: [{ data: [allowed, denied], backgroundColor: ['#10b981', '#ef4444'], hoverOffset: 10, borderWidth: 0 }] }, options: baseOpts() };
    }, [gates]);

    if (loading) return html`<${Spinner} />`;
    const totalRev = (sales || []).reduce((a, b) => a + Number(b.revenue || 0), 0);
    const totalSold = (sales || []).reduce((a, b) => a + Number(b.count || 0), 0);
    const scans = (gates || []).reduce((a, b) => a + b.total, 0);
    const busiest = gateEntries ? gateEntries.data.labels[0] : '—';

    const ChartCard = (title, cfg) => html`<${Card} title=${title}>
      ${cfg ? html`<${ChartBox} cfg=${cfg} />` : html`<div className="h-64 grid place-items-center"><${Empty} /></div>`}<//>`;

    return html`<div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <${Stat} label=${t('totalRevenue')} value=${'৳' + totalRev.toLocaleString()} icon="💰" accent="emerald" />
        <${Stat} label=${t('ticketsSold')} value=${totalSold} icon="🎟️" accent="sky" />
        <${Stat} label=${t('scansToday')} value=${scans} icon="📷" accent="amber" />
        <${Stat} label=${t('entriesByGate')} value=${busiest} icon="🚪" accent="violet" />
      </div>

      <${Card} title=${t('dailySales')} actions=${html`<div className="flex gap-2 items-center">
        <${Input} type="date" value=${range.from} onInput=${(e) => setRange({ ...range, from: e.target.value })} className="!w-auto !py-1" />
        <${Input} type="date" value=${range.to} onInput=${(e) => setRange({ ...range, to: e.target.value })} className="!w-auto !py-1" />
        <${Button} variant="secondary" onClick=${load}>${t('apply')}<//></div>`}>
        ${revTrend ? html`<${ChartBox} cfg=${revTrend} height="h-72" />` : html`<div className="h-72 grid place-items-center"><${Empty} /></div>`}
      <//>

      <div className="grid lg:grid-cols-2 gap-5">
        ${ChartCard(t('ticketsByType'), byType)}
        ${ChartCard(t('salesByChannel'), byChannel)}
        ${ChartCard(t('entriesByGate'), gateEntries)}
        ${ChartCard(t('revenueByType'), revByType)}
        ${ChartCard(t('gateActivity'), allowedDenied)}
        <${Card} title=${t('dailySales')}>
          <div className="overflow-auto h-64"><table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-700">
              <th className="py-2">${t('date')}</th><th>${t('type')}</th><th>${t('channel')}</th>
              <th className="text-right">${t('count')}</th><th className="text-right">${t('revenue')}</th></tr></thead>
            <tbody>${(sales || []).map((r, i) => html`<tr key=${i} className="border-b border-slate-100 dark:border-slate-700/50">
              <td className="py-2">${r.date}</td><td>${r.ticketType}</td><td>${r.channel}</td>
              <td className="text-right">${r.count}</td><td className="text-right">৳${r.revenue}</td></tr>`)}</tbody>
          </table>${(sales && !sales.length) && html`<${Empty} />`}</div>
        <//>
      </div>
    </div>`;
  }

  /* ----- Ticket types ----- */
  function TicketTypesPanel() {
    const [rows, setRows] = useState(null);
    const [modal, setModal] = useState(null); // {id?, name, price}
    const load = () => window.API.ticketTypes().then((r) => setRows(r || [])).catch((e) => window.notify(errMsg(e), 'error'));
    useEffect(() => { load(); }, []);

    async function save() {
      try {
        const body = { Name: modal.name, Price: Number(modal.price) };
        if (modal.id) await window.API.updateTicketType(modal.id, body);
        else await window.API.createTicketType(body);
        setModal(null); window.notify(t('save') + ' ✓', 'success'); load();
      } catch (e) { window.notify(errMsg(e), 'error'); }
    }
    async function del(id) {
      if (!confirm(t('confirmDelete'))) return;
      try { await window.API.deleteTicketType(id); window.notify(t('delete') + ' ✓', 'success'); load(); }
      catch (e) { window.notify(errMsg(e), 'error'); }
    }

    if (!rows) return html`<${Spinner} />`;
    return html`<${Card} title=${t('ticketTypes')} actions=${html`<${Button} onClick=${() => setModal({ name: '', price: '' })}>+ ${t('add')}<//>`}>
      ${rows.length ? html`<table className="w-full text-sm">
        <thead><tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-700">
          <th className="py-2">${t('name')}</th><th>${t('price')}</th><th className="text-right">${t('actions')}</th></tr></thead>
        <tbody>${rows.map((r) => html`<tr key=${r.id} className="border-b border-slate-100 dark:border-slate-700/50">
          <td className="py-2">${r.name}</td><td>৳${r.price}</td>
          <td className="text-right space-x-2">
            <${Button} variant="ghost" onClick=${() => setModal({ id: r.id, name: r.name, price: r.price })}>${t('edit')}<//>
            <${Button} variant="danger" onClick=${() => del(r.id)}>${t('delete')}<//></td></tr>`)}</tbody>
      </table>` : html`<${Empty} />`}
      <${Modal} open=${!!modal} onClose=${() => setModal(null)} title=${modal && modal.id ? t('edit') : t('add')}>
        ${modal && html`<div>
          <${Field} label=${t('name')}><${Input} value=${modal.name} onInput=${(e) => setModal({ ...modal, name: e.target.value })} /><//>
          <${Field} label=${t('price')}><${Input} type="number" value=${modal.price} onInput=${(e) => setModal({ ...modal, price: e.target.value })} /><//>
          <div className="flex justify-end gap-2 mt-2"><${Button} variant="secondary" onClick=${() => setModal(null)}>${t('cancel')}<//><${Button} onClick=${save}>${t('save')}<//></div>
        </div>`}
      <//>
    <//>`;
  }

  /* ----- Gates ----- */
  function GatesPanel() {
    const [rows, setRows] = useState(null);
    const [modal, setModal] = useState(null);
    const load = () => window.API.gates().then((r) => setRows(r || [])).catch((e) => window.notify(errMsg(e), 'error'));
    useEffect(() => { load(); }, []);

    async function save() {
      try {
        const body = { Name: modal.name, IsActive: !!modal.isActive, OpenTime: modal.openTime, CloseTime: modal.closeTime };
        if (modal.id) await window.API.updateGate(modal.id, body); else await window.API.createGate(body);
        setModal(null); window.notify(t('save') + ' ✓', 'success'); load();
      } catch (e) { window.notify(errMsg(e), 'error'); }
    }
    async function toggle(g) { try { await window.API.toggleGate(g.id, !g.isActive); load(); } catch (e) { window.notify(errMsg(e), 'error'); } }
    async function del(id) { if (!confirm(t('confirmDelete'))) return; try { await window.API.deleteGate(id); load(); } catch (e) { window.notify(errMsg(e), 'error'); } }

    if (!rows) return html`<${Spinner} />`;
    return html`<${Card} title=${t('gates')} actions=${html`<${Button} onClick=${() => setModal({ name: '', isActive: true, openTime: '09:00:00', closeTime: '17:00:00' })}>+ ${t('add')}<//>`}>
      ${rows.length ? html`<table className="w-full text-sm">
        <thead><tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-700">
          <th className="py-2">${t('name')}</th><th>${t('openTime')}</th><th>${t('closeTime')}</th><th>${t('status')}</th><th className="text-right">${t('actions')}</th></tr></thead>
        <tbody>${rows.map((r) => html`<tr key=${r.id} className="border-b border-slate-100 dark:border-slate-700/50">
          <td className="py-2">${r.name}</td><td>${r.openTime}</td><td>${r.closeTime}</td>
          <td><button onClick=${() => toggle(r)} className=${`px-2 py-1 rounded text-xs ${r.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>${r.isActive ? t('active') : t('inactive')}</button></td>
          <td className="text-right space-x-2">
            <${Button} variant="ghost" onClick=${() => setModal({ id: r.id, name: r.name, isActive: r.isActive, openTime: r.openTime, closeTime: r.closeTime })}>${t('edit')}<//>
            <${Button} variant="danger" onClick=${() => del(r.id)}>${t('delete')}<//></td></tr>`)}</tbody>
      </table>` : html`<${Empty} />`}
      <${Modal} open=${!!modal} onClose=${() => setModal(null)} title=${modal && modal.id ? t('edit') : t('add')}>
        ${modal && html`<div>
          <${Field} label=${t('name')}><${Input} value=${modal.name} onInput=${(e) => setModal({ ...modal, name: e.target.value })} /><//>
          <div className="grid grid-cols-2 gap-3">
            <${Field} label=${t('openTime')}><${Input} type="time" step="1" value=${modal.openTime} onInput=${(e) => setModal({ ...modal, openTime: e.target.value })} /><//>
            <${Field} label=${t('closeTime')}><${Input} type="time" step="1" value=${modal.closeTime} onInput=${(e) => setModal({ ...modal, closeTime: e.target.value })} /><//>
          </div>
          <label className="flex items-center gap-2 mb-3 text-sm text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked=${modal.isActive} onChange=${(e) => setModal({ ...modal, isActive: e.target.checked })} /> ${t('active')}</label>
          <div className="flex justify-end gap-2"><${Button} variant="secondary" onClick=${() => setModal(null)}>${t('cancel')}<//><${Button} onClick=${save}>${t('save')}<//></div>
        </div>`}
      <//>
    <//>`;
  }

  /* ----- Sales control ----- */
  function SalesPanel() {
    const [rows, setRows] = useState(null);
    const [form, setForm] = useState({ date: today(), open: true, capacity: '' });
    const load = () => window.API.salesControl().then((r) => setRows(r || [])).catch((e) => window.notify(errMsg(e), 'error'));
    useEffect(() => { load(); }, []);

    async function upsert() {
      try {
        await window.API.upsertSalesControl({ ControlDate: form.date, SalesOpen: form.open, Capacity: form.capacity ? Number(form.capacity) : null });
        window.notify(t('save') + ' ✓', 'success'); load();
      } catch (e) { window.notify(errMsg(e), 'error'); }
    }
    async function toggle(r) { try { await window.API.toggleSales(r.controlDate, !r.salesOpen); load(); } catch (e) { window.notify(errMsg(e), 'error'); } }

    return html`<div className="grid lg:grid-cols-3 gap-5">
      <${Card} title=${t('upsertCapacity')} className="lg:col-span-1">
        <${Field} label=${t('date')}><${Input} type="date" value=${form.date} onInput=${(e) => setForm({ ...form, date: e.target.value })} /><//>
        <${Field} label=${t('capacity')}><${Input} type="number" value=${form.capacity} onInput=${(e) => setForm({ ...form, capacity: e.target.value })} /><//>
        <label className="flex items-center gap-2 mb-4 text-sm text-slate-600 dark:text-slate-300">
          <input type="checkbox" checked=${form.open} onChange=${(e) => setForm({ ...form, open: e.target.checked })} /> ${t('salesOpen')}</label>
        <${Button} onClick=${upsert} className="w-full">${t('save')}<//>
      <//>
      <${Card} title=${t('salesControl')} className="lg:col-span-2">
        ${!rows ? html`<${Spinner} />` : rows.length ? html`<table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-700">
            <th className="py-2">${t('date')}</th><th>${t('capacity')}</th><th>${t('status')}</th><th className="text-right">${t('actions')}</th></tr></thead>
          <tbody>${rows.map((r) => html`<tr key=${r.id} className="border-b border-slate-100 dark:border-slate-700/50">
            <td className="py-2">${r.controlDate}</td><td>${r.capacity ?? '∞'}</td>
            <td><span className=${`px-2 py-1 rounded text-xs ${r.salesOpen ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>${r.salesOpen ? t('salesOpen') : t('salesClosed')}</span></td>
            <td className="text-right"><${Button} variant="secondary" onClick=${() => toggle(r)}>${t('toggle')}<//></td></tr>`)}</tbody>
        </table>` : html`<${Empty} />`}
      <//>
    </div>`;
  }

  /* ----- Staff (registration only; API has no list endpoint) ----- */
  function EmployeesPanel() {
    const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
    const [busy, setBusy] = useState(false);
    async function create() {
      setBusy(true);
      try {
        await window.API.register({ Name: form.name, Email: form.email, Password: form.password, Phone: form.phone || null });
        window.notify(t('staffAccount') + ' ✓', 'success');
        setForm({ name: '', email: '', password: '', phone: '' });
      } catch (e) { window.notify(errMsg(e), 'error'); } finally { setBusy(false); }
    }
    return html`<${Card} title=${t('createStaff')} className="max-w-lg">
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">${t('noStaffList')}</p>
      <${Field} label=${t('name')}><${Input} value=${form.name} onInput=${(e) => setForm({ ...form, name: e.target.value })} /><//>
      <${Field} label=${t('email')}><${Input} type="email" value=${form.email} onInput=${(e) => setForm({ ...form, email: e.target.value })} /><//>
      <${Field} label=${t('password')}><${Input} type="password" value=${form.password} onInput=${(e) => setForm({ ...form, password: e.target.value })} /><//>
      <${Field} label=${t('phone')}><${Input} value=${form.phone} onInput=${(e) => setForm({ ...form, phone: e.target.value })} /><//>
      <${Button} onClick=${create} disabled=${busy} className="w-full mt-2">${t('create')}<//>
    <//>`;
  }

  function Admin({ tab }) {
    switch (tab) {
      case 'ticketTypes': return html`<${TicketTypesPanel} />`;
      case 'gates': return html`<${GatesPanel} />`;
      case 'salesControl': return html`<${SalesPanel} />`;
      case 'employees': return html`<${EmployeesPanel} />`;
      default: return html`<${Overview} />`;
    }
  }

  window.Pages = window.Pages || {};
  window.Pages.Admin = Admin;
  window.Pages.AdminTabs = ['overview', 'ticketTypes', 'gates', 'salesControl', 'employees'];
})();
