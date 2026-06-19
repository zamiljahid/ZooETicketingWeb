/* Login + customer self-registration. */
(function () {
  const { useState } = React;
  const html = window.html;
  const t = window.t;
  const { Button, Input, Field, errMsg } = window.UI;

  function Login() {
    const [mode, setMode] = useState('login');
    const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
    const [busy, setBusy] = useState(false);
    const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    async function submit(e) {
      e.preventDefault();
      setBusy(true);
      try {
        if (mode === 'login') {
          const r = await window.API.login({ Email: form.email, Password: form.password });
          window.Store.setAuth({ userId: r.userId, name: r.name, email: r.email, role: r.role }, r.token);
          window.notify(t('loginSuccess') + ', ' + r.name, 'success');
        } else {
          await window.API.register({ Name: form.name, Email: form.email, Password: form.password, Phone: form.phone || null });
          window.notify(t('register') + ' ✓', 'success');
          const r = await window.API.login({ Email: form.email, Password: form.password });
          window.Store.setAuth({ userId: r.userId, name: r.name, email: r.email, role: r.role }, r.token);
        }
      } catch (err) {
        window.notify(errMsg(err), 'error');
      } finally {
        setBusy(false);
      }
    }

    return html`<div className="min-h-screen grid place-items-center p-4">
      <div className="w-full max-w-md card-anim">
        <div className="text-center mb-6">
          <div className="text-6xl mb-2 inline-block" style=${{ animation: 'floatOrb 6s ease-in-out infinite' }}>🦁</div>
          <h1 className="text-4xl font-extrabold text-gradient">${t('appName')}</h1>
          <p className="text-slate-500 dark:text-slate-300">${t('tagline')}</p>
        </div>
        <form onSubmit=${submit} className="glass rounded-2xl p-6">
          <div className="flex gap-2 mb-5 p-1 bg-white/40 dark:bg-white/10 rounded-xl">
            ${['login', 'register'].map((m) => html`<button key=${m} type="button" onClick=${() => setMode(m)}
              className=${`flex-1 py-2 rounded-lg text-sm font-semibold transition ${mode === m ? 'btn btn-primary' : 'text-slate-500 dark:text-slate-300'}`}>${t(m)}</button>`)}
          </div>
          ${mode === 'register' && html`<${Field} label=${t('name')}><${Input} value=${form.name} onInput=${upd('name')} required=${true} /><//>`}
          <${Field} label=${t('email')}><${Input} type="email" value=${form.email} onInput=${upd('email')} required=${true} /><//>
          <${Field} label=${t('password')}><${Input} type="password" value=${form.password} onInput=${upd('password')} required=${true} /><//>
          ${mode === 'register' && html`<${Field} label=${t('phone')}><${Input} value=${form.phone} onInput=${upd('phone')} /><//>`}
          <${Button} type="submit" disabled=${busy} className="w-full mt-2">${busy ? '…' : t(mode)}<//>
        </form>
      </div>
    </div>`;
  }

  window.Pages = window.Pages || {};
  window.Pages.Login = Login;
})();
