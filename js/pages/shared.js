/* Reusable building blocks shared by Counter and Customer: order form, ticket result, QR scanner. */
(function () {
  const { useState, useEffect, useRef } = React;
  const html = window.html;
  const t = window.t;
  const { Button, Input, Select, Field, Card, Spinner, QR, downloadQR, errMsg } = window.UI;
  const today = () => new Date().toISOString().slice(0, 10);

  /* Order creation form. channel = 'Online' (customer) or 'Counter'.
   * onCreated(orderResult) is called with the API response so the caller can render tickets. */
  function OrderForm({ channel, userId, onCreated }) {
    const [types, setTypes] = useState(null);
    const [visitDate, setVisitDate] = useState(today());
    const [payment, setPayment] = useState(channel === 'Counter' ? 'cash' : 'card');
    const [guest, setGuest] = useState({ name: '', phone: '' });
    const [lines, setLines] = useState([{ ticketTypeId: '', holderName: '' }]);
    const [busy, setBusy] = useState(false);

    useEffect(() => { window.API.ticketTypes().then((r) => setTypes(r || [])).catch((e) => window.notify(errMsg(e), 'error')); }, []);

    const setLine = (i, k, v) => setLines(lines.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
    const addLine = () => setLines([...lines, { ticketTypeId: '', holderName: '' }]);
    const rmLine = (i) => setLines(lines.filter((_, idx) => idx !== i));

    const total = lines.reduce((sum, l) => {
      const tt = (types || []).find((x) => String(x.id) === String(l.ticketTypeId));
      return sum + (tt ? Number(tt.price) : 0);
    }, 0);

    async function submit() {
      const valid = lines.filter((l) => l.ticketTypeId && l.holderName.trim());
      if (!valid.length) { window.notify(t('fillFields'), 'error'); return; }
      setBusy(true);
      try {
        const body = {
          UserId: userId || null,
          GuestName: !userId ? (guest.name || null) : null,
          GuestPhone: !userId ? (guest.phone || null) : null,
          IssuedChannel: channel,
          PaymentMethod: payment,
          VisitDate: visitDate,
          Tickets: valid.map((l) => ({ TicketTypeId: Number(l.ticketTypeId), HolderName: l.holderName.trim() })),
        };
        const res = await window.API.createOrder(body);
        window.notify(t('createOrderSuccess'), 'success');
        onCreated(res);
      } catch (e) { window.notify(errMsg(e), 'error'); } finally { setBusy(false); }
    }

    if (!types) return html`<${Spinner} />`;

    return html`<${Card} title=${t('issueTickets')}>
      <div className="grid sm:grid-cols-2 gap-3">
        <${Field} label=${t('visitDate')}><${Input} type="date" min=${today()} value=${visitDate} onInput=${(e) => setVisitDate(e.target.value)} /><//>
        <${Field} label=${t('paymentMethod')}><${Select} value=${payment} onChange=${(e) => setPayment(e.target.value)}>
          <option value="cash">${t('cash')}</option><option value="card">${t('card')}</option>
          <option value="bkash">${t('bkash')}</option><option value="nagad">${t('nagad')}</option>
        <//><//>
      </div>
      ${channel === 'Counter' && html`<div className="grid sm:grid-cols-2 gap-3">
        <${Field} label=${t('guestName')}><${Input} value=${guest.name} onInput=${(e) => setGuest({ ...guest, name: e.target.value })} /><//>
        <${Field} label=${t('guestPhone')}><${Input} value=${guest.phone} onInput=${(e) => setGuest({ ...guest, phone: e.target.value })} /><//>
      </div>`}

      <div className="mt-2 space-y-2">
        ${lines.map((l, i) => html`<div key=${i} className="flex gap-2 items-end">
          <div className="flex-1"><${Select} value=${l.ticketTypeId} onChange=${(e) => setLine(i, 'ticketTypeId', e.target.value)}>
            <option value="">${t('selectType')}</option>
            ${types.map((tt) => html`<option key=${tt.id} value=${tt.id}>${tt.name} — ৳${tt.price}</option>`)}
          <//></div>
          <div className="flex-1"><${Input} placeholder=${t('holderName')} value=${l.holderName} onInput=${(e) => setLine(i, 'holderName', e.target.value)} /></div>
          <${Button} variant="ghost" onClick=${() => rmLine(i)} disabled=${lines.length === 1}>✕<//>
        </div>`)}
        <${Button} variant="secondary" onClick=${addLine}>+ ${t('addTicket')}<//>
      </div>

      <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-200 dark:border-slate-700">
        <span className="text-lg font-semibold text-slate-700 dark:text-slate-200">${t('grandTotal')}: ৳${total.toLocaleString()}</span>
        <${Button} onClick=${submit} disabled=${busy}>${busy ? '…' : t('proceedToPay')}<//>
      </div>
    <//>`;
  }

  /* Normalise the order response into a flat list of printable tickets. */
  function extractTickets(res) {
    if (!res) return [];
    if (Array.isArray(res.tickets)) return res.tickets;
    if (Array.isArray(res)) return res;
    if (res.token) return [res];
    return [];
  }

  function TicketCard({ tk }) {
    const ref = useRef(null);
    const nodeRef = useRef(null);
    const type = tk.type || tk.ticketType || '-';
    const ticketNo = tk.id ? '#' + String(tk.id).padStart(6, '0') : String(tk.token || '').slice(0, 8).toUpperCase();
    const fname = 'zoo-ticket-' + (tk.id || tk.holderName || 'qr');
    return html`<div ref=${nodeRef} className="ticket-print lift relative flex overflow-hidden rounded-2xl bg-white text-slate-900 shadow-lg ring-1 ring-slate-200">
      <!-- main body -->
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center justify-between bg-gradient-to-r from-emerald-600 to-teal-500 text-white px-4 py-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl leading-relaxed">🦁</span>
            <span className="font-extrabold tracking-tight leading-relaxed truncate py-0.5">${t('appName')}</span>
          </div>
          <span className="text-[10px] font-bold tracking-[0.18em] bg-white/25 rounded px-2 py-1 whitespace-nowrap">${t('admitOne')}</span>
        </div>
        <div className="p-4 flex-1">
          <span className="inline-block rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1 mb-4">${type}</span>
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">${t('visitor')}</div>
                <div className="font-semibold leading-relaxed pb-0.5 break-words">${tk.holderName || t('guest')}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">${t('visitDate')}</div>
                <div className="font-semibold leading-relaxed pb-0.5">${tk.visitDate}</div>
              </div>
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">${t('ticketNo')}</div>
                <div className="font-mono font-semibold leading-relaxed pb-0.5">${ticketNo}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">${t('price')}</div>
                <div className="font-bold text-emerald-600 leading-relaxed pb-0.5">৳${tk.price ?? '-'}</div>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-dashed border-slate-200 text-[10px] text-slate-400">${t('perEntry')}</div>
        </div>
      </div>
      <!-- perforated stub with QR (fixed width so the code always has room) -->
      <div className="relative w-[150px] shrink-0 flex flex-col items-center justify-center gap-1 px-3 py-4 bg-slate-50 border-l-2 border-dashed border-slate-300">
        <span className="absolute -top-2 -left-2 w-4 h-4 rounded-full bg-white"></span>
        <span className="absolute -bottom-2 -left-2 w-4 h-4 rounded-full bg-white"></span>
        <div ref=${ref}><${QR} text=${tk.token} size=${110} /></div>
        <div className="text-[9px] text-slate-400">${t('scanAtGate')}</div>
        <div className="no-print flex flex-col items-center gap-0.5 mt-1">
          <button className="text-emerald-600 text-xs font-semibold hover:underline"
            onClick=${() => window.UI.downloadNode(nodeRef.current, fname)}>⬇ ${t('downloadTicket')}</button>
          <button className="text-slate-400 text-[11px] hover:underline"
            onClick=${() => downloadQR(ref.current, fname + '-qr')}>${t('downloadQR')}</button>
        </div>
      </div>
    </div>`;
  }

  function TicketResult({ result, onReset }) {
    const containerRef = useRef(null);
    const [busy, setBusy] = useState(false);
    const tickets = extractTickets(result);
    async function dlAll() {
      setBusy(true);
      try { await window.UI.downloadAllTickets(containerRef.current, 'zoo-ticket'); }
      catch (e) { window.notify(errMsg(e), 'error'); }
      finally { setBusy(false); }
    }
    return html`<${Card} title=${t('yourTickets')} actions=${html`<div className="flex gap-2 no-print flex-wrap">
      <${Button} variant="secondary" onClick=${dlAll} disabled=${busy}>${busy ? '…' : '⬇ ' + t('downloadAllTickets')}<//>
      <${Button} variant="secondary" onClick=${() => window.print()}>🖨 ${t('print')}<//>
      <${Button} onClick=${onReset}>${t('backToForm')}<//></div>`}>
      <div ref=${containerRef} className="grid sm:grid-cols-2 gap-4">
        ${tickets.length ? tickets.map((tk, i) => html`<${TicketCard} key=${i} tk=${tk} />`)
          : html`<pre className="text-xs col-span-2 overflow-auto">${JSON.stringify(result, null, 2)}</pre>`}
      </div>
    <//>`;
  }

  /* Camera QR scanner (html5-qrcode). No manual entry — gate staff scan the ticket QR. */
  function Scanner() {
    const [gates, setGates] = useState([]);
    const [gateId, setGateId] = useState('');
    const [result, setResult] = useState(null);
    const [scanning, setScanning] = useState(false);
    const [cameras, setCameras] = useState([]);
    const [camId, setCamId] = useState('');
    const [status, setStatus] = useState('');     // '' | 'starting' | 'scanning' | 'detected'
    const [detected, setDetected] = useState(''); // last decoded QR value
    const scannerRef = useRef(null);
    const busyRef = useRef(false);
    const gateRef = useRef('');
    const user = window.Store.get().user;

    // keep latest gate id available to the decode callback without re-running the effect
    useEffect(() => { gateRef.current = gateId; }, [gateId]);
    useEffect(() => { window.API.gates().then((r) => { const a = (r || []).filter((g) => g.isActive); setGates(a); if (a[0]) setGateId(String(a[0].id)); }).catch(() => {}); }, []);

    function pickCamera(cams) {
      const back = cams.find((c) => /back|rear|environment/i.test(c.label));
      return (back || cams[0]).id;
    }

    // Enumerate every available camera up-front (and on demand) so the dropdown is
    // always populated — including a macOS Continuity (iPhone) camera, which only
    // shows once the phone is awake/nearby, hence the ↻ refresh button.
    async function loadCameras(announce) {
      const md = navigator.mediaDevices;
      try {
        // Standard MediaDevices flow. The key detail for macOS Continuity: keep the
        // getUserMedia probe stream OPEN while we enumerate, then stop it afterwards.
        // The iPhone camera only enumerates while a capture is active — stopping the
        // stream first (which html5-qrcode's getCameras() does) makes it disappear.
        let probe = null;
        if (md && md.getUserMedia) {
          try { probe = await md.getUserMedia({ video: true }); } catch (e) {}
        }
        let cams = [];
        if (md && md.enumerateDevices) {
          cams = (await md.enumerateDevices())
            .filter((d) => d.kind === 'videoinput')
            .map((d, i) => ({ id: d.deviceId, label: d.label || (t('camera') + ' ' + (i + 1)) }));
        }
        if (probe) probe.getTracks().forEach((tr) => tr.stop());   // release AFTER enumerating
        if (!cams.length && typeof Html5Qrcode !== 'undefined') cams = (await Html5Qrcode.getCameras()) || [];
        cams = cams.filter((c) => c.id);
        setCameras(cams);
        setCamId((prev) => (prev && cams.some((c) => c.id === prev)) ? prev : (cams.length ? pickCamera(cams) : ''));
        try { console.log('[scanner] cameras detected:', cams.map((c) => c.label || c.id)); } catch (e) {}
        if (announce) window.notify(
          cams.length + ' ' + t('camerasFound') + (cams.length ? ': ' + cams.map((c) => c.label || t('camera')).join(', ') : ''),
          cams.length ? 'success' : 'info');
      } catch (e) {
        window.notify(/denied|permission|NotAllowed/i.test(String(e && (e.name || e.message))) ? t('allowCamera') : t('cameraError'), 'error');
      }
    }
    useEffect(() => {
      loadCameras(false);
      const md = navigator.mediaDevices;
      if (md && md.addEventListener) {
        const onChange = () => loadCameras(false);   // iPhone connected/woken → list updates itself
        md.addEventListener('devicechange', onChange);
        return () => md.removeEventListener('devicechange', onChange);
      }
    }, []);

    async function doScan(tok) {
      const gid = gateRef.current;
      if (!gid || !tok) return;
      try {
        const r = await window.API.scan({ TicketToken: tok, GateId: Number(gid), ScannedBy: user ? user.userId : null });
        setResult(r);
        window.notify(r.allowed ? t('allowed') : t('denied'), r.allowed ? 'success' : 'error');
      } catch (e) { window.notify(errMsg(e), 'error'); }
    }

    // The camera is driven from an effect so it only starts AFTER React has
    // rendered (and made visible) the #qr-reader container. Starting against a
    // display:none element is the reason it previously "did nothing".
    useEffect(() => {
      if (!scanning) return;
      let cancelled = false;
      busyRef.current = false;

      (async () => {
        if (typeof Html5Qrcode === 'undefined') { window.notify(t('cameraError'), 'error'); setScanning(false); return; }
        // getUserMedia requires a secure context (HTTPS) — except on localhost.
        if (!window.isSecureContext && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
          window.notify(t('httpsRequired'), 'error'); setScanning(false); return;
        }
        setStatus('starting');
        try {
          let cams = cameras;
          if (!cams.length) { cams = (await Html5Qrcode.getCameras()) || []; if (!cancelled) setCameras(cams); }
          if (cancelled) return;
          // Prefer the explicitly-selected camera; fall back to a rear-facing one.
          const useId = (camId && cams.some((c) => c.id === camId)) ? camId : (cams.length ? pickCamera(cams) : '');
          if (!cancelled && useId && useId !== camId) setCamId(useId);

          const inst = new Html5Qrcode('qr-reader', { verbose: false });
          scannerRef.current = inst;
          const cfg = { fps: 10, qrbox: (w, h) => { const m = Math.floor(Math.min(w, h) * 0.7); return { width: m, height: m }; } };
          const onDecode = (decoded) => {
            if (busyRef.current) return;                      // one read per session
            busyRef.current = true;
            setDetected(decoded);                             // surface the raw QR value
            setStatus('detected');
            setScanning(false);                               // effect cleanup stops the camera
            doScan(decoded);
          };
          // html5-qrcode takes a bare deviceId string (its documented, most-compatible
          // form); if that exact device is rejected, retry with a generic rear camera.
          try {
            await inst.start(useId || { facingMode: 'environment' }, cfg, onDecode, () => {});
          } catch (err) {
            if (cancelled) return;
            await inst.start({ facingMode: 'environment' }, cfg, onDecode, () => {});
          }
          // Re-enumerate while the capture is live: macOS often only offers the
          // Continuity (iPhone) camera once a camera session is already running, so it
          // can now appear in the dropdown for the user to switch to.
          if (!cancelled) { setStatus('scanning'); loadCameras(false); }
        } catch (e) {
          if (cancelled) return;
          setStatus('');
          window.notify(/denied|permission|NotAllowed/i.test(String(e && (e.name || e.message))) ? t('allowCamera') : t('cameraError'), 'error');
          setScanning(false);
        }
      })();

      return () => {
        cancelled = true;
        const inst = scannerRef.current;
        scannerRef.current = null;
        if (inst) { inst.stop().then(() => inst.clear()).catch(() => {}); }
      };
    }, [scanning]);

    function begin() {
      if (!gateId) { window.notify(t('selectGate'), 'error'); return; }
      setResult(null); setDetected(''); setStatus('');
      setScanning(true);
    }
    function stop() { setScanning(false); setStatus(''); }
    function switchCamera(id) { setCamId(id); if (scanning) { setScanning(false); setTimeout(() => setScanning(true), 250); } }

    return html`<div className="grid lg:grid-cols-2 gap-5">
      <${Card} title=${t('scanTicket')}>
        <${Field} label=${t('gate')}><${Select} value=${gateId} onChange=${(e) => setGateId(e.target.value)}>
          <option value="">${t('selectGate')}</option>
          ${gates.map((g) => html`<option key=${g.id} value=${g.id}>${g.name}</option>`)}
        <//><//>
        <${Field} label=${t('camera')}>
          <div className="flex gap-2">
            <div className="flex-1"><${Select} value=${camId} onChange=${(e) => switchCamera(e.target.value)}>
              ${cameras.length
                ? cameras.map((c, i) => html`<option key=${c.id} value=${c.id}>${c.label || (t('camera') + ' ' + (i + 1))}</option>`)
                : html`<option value="">${t('noCamera')}</option>`}
            <//></div>
            <${Button} variant="secondary" onClick=${() => loadCameras(true)} title=${t('refreshCameras')}>↻<//>
          </div>
          <div className="text-xs text-slate-400 mt-1.5">${t('cameraHint')}</div>
        <//>
        <div id="qr-reader" className="rounded-xl overflow-hidden mb-3 ${scanning ? '' : 'hidden'}"></div>
        ${!scanning && html`<div className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 grid place-items-center h-56 mb-3 text-center px-4">
          <div><div className="text-5xl mb-2 animate-bounce">📷</div><div className="text-sm text-slate-500 dark:text-slate-400">${t('scanInstruction')}</div></div>
        </div>`}
        ${(status === 'starting' || status === 'scanning') && html`<div className="mb-3 flex items-center justify-center gap-2 text-sm font-medium text-emerald-600">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>${status === 'starting' ? t('startingCamera') : t('scanningNow')}
        </div>`}
        ${detected && html`<div className="mb-3 rounded-lg bg-slate-100 dark:bg-slate-800/70 px-3 py-2">
          <div className="text-[10px] uppercase tracking-wide text-emerald-600 mb-0.5">✓ ${t('qrDetected')}</div>
          <div className="font-mono text-xs break-all text-slate-700 dark:text-slate-200">${detected}</div>
        </div>`}
        <div className="flex gap-2">
          ${scanning ? html`<${Button} variant="danger" onClick=${stop} className="w-full">${t('stopScan')}<//>`
            : html`<${Button} onClick=${begin} className="w-full">📷 ${t('startScan')}<//>`}
        </div>
      <//>
      <${Card} title=${t('scanResult')}>
        ${result ? html`<div className=${`rounded-xl p-5 text-center ${result.allowed ? 'bg-emerald-50 dark:bg-emerald-900/30' : 'bg-red-50 dark:bg-red-900/30'}`}>
          <div className=${`text-3xl font-bold mb-2 ${result.allowed ? 'text-emerald-600' : 'text-red-600'}`}>
            ${result.allowed ? '✓ ' + t('allowed') : '✕ ' + t('denied')}</div>
          <div className="text-sm space-y-1 text-slate-600 dark:text-slate-300">
            <div>${t('message')}: ${result.message}</div>
            ${result.holderName && html`<div>${t('holder')}: <b>${result.holderName}</b></div>`}
            ${result.ticketType && html`<div>${t('type')}: ${result.ticketType}</div>`}
            ${result.visitDate && html`<div>${t('visitDate')}: ${result.visitDate}</div>`}
            ${result.gate && html`<div>${t('gate')}: ${result.gate}</div>`}
          </div>
          <div className="mt-4 no-print"><${Button} variant="secondary" onClick=${begin}>📷 ${t('scanAgain')}<//></div>
        </div>` : html`<p className="text-slate-400 text-center py-8">${t('noData')}</p>`}
      <//>
    </div>`;
  }

  window.Shared = { OrderForm, TicketResult, Scanner, extractTickets };
})();
