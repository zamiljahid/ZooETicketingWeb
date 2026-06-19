/* Root component: theme/lang application, navigation shell, role-based routing. */
(function () {
  const { useState, useEffect } = React;
  const html = window.html;
  const t = window.t;
  const { Toaster } = window.UI;

  // Normalise the API's role strings: admin | employee(=counter) | customer
  function roleOf(user) {
    const r = (user && user.role ? String(user.role) : '').toLowerCase();
    if (r === 'admin') return 'admin';
    if (r === 'employee' || r === 'counter' || r === 'staff') return 'counter';
    return 'customer';
  }

  function tabsFor(role) {
    if (role === 'admin') return window.Pages.AdminTabs;
    if (role === 'counter') return window.Pages.CounterTabs;
    return window.Pages.CustomerTabs;
  }

  function Navbar({ tabs, tab, setTab }) {
    const s = window.useStore();
    const user = s.user;
    return html`<header className="glass-nav sticky top-0 z-40 no-print">
      <div className="max-w-7xl mx-auto px-4 flex items-center gap-4 h-16">
        <div className="flex items-center gap-2 font-extrabold">
          <span className="text-2xl">🦁</span><span className="hidden sm:inline text-gradient text-lg">${t('appName')}</span></div>
        <nav className="flex-1 flex gap-1 overflow-x-auto">
          ${tabs.map((tb) => html`<button key=${tb} onClick=${() => setTab(tb)}
            className=${`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${tab === tb ? 'btn btn-primary' : 'text-slate-600 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/10'}`}>${t(tb)}</button>`)}
        </nav>
        <div className="flex items-center gap-2">
          <button onClick=${() => window.Store.toggleLang()} title=${t('language')}
            className="px-2 py-1 rounded-lg text-sm font-medium bg-white/50 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white/70">${s.lang === 'en' ? 'বাং' : 'EN'}</button>
          <button onClick=${() => window.Store.toggleTheme()} title=${t('theme')}
            className="w-9 h-9 grid place-items-center rounded-lg bg-white/50 dark:bg-white/10 hover:bg-white/70 transition">${s.theme === 'light' ? '🌙' : '☀️'}</button>
          <div className="hidden sm:flex flex-col items-end leading-tight">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-100">${user.name}</span>
            <span className="text-xs text-slate-400 capitalize">${t(roleOf(user) || 'customer')}</span></div>
          <button onClick=${() => window.Store.logout()}
            className="px-3 py-2 rounded-lg text-sm font-medium text-red-500 hover:bg-red-500/10">${t('logout')}</button>
        </div>
      </div>
    </header>`;
  }

  function Shell() {
    const s = window.useStore();
    const role = roleOf(s.user);
    const tabs = tabsFor(role);
    const [tab, setTab] = useState(tabs[0]);

    // reset to first tab if the role's tab set changes
    useEffect(() => { if (!tabs.includes(tab)) setTab(tabs[0]); }, [role]);

    let Page;
    if (role === 'admin') Page = window.Pages.Admin;
    else if (role === 'counter') Page = window.Pages.Counter;
    else Page = window.Pages.Customer;

    return html`<div className="min-h-screen">
      <${Navbar} tabs=${tabs} tab=${tab} setTab=${setTab} />
      <main className="max-w-7xl mx-auto px-4 py-6"><${Page} tab=${tab} /></main>
    </div>`;
  }

  function App() {
    const s = window.useStore();

    // apply theme + lang to <html>
    useEffect(() => {
      document.documentElement.classList.toggle('dark', s.theme === 'dark');
      document.documentElement.lang = s.lang;
    }, [s.theme, s.lang]);

    return html`<${React.Fragment}>
      ${s.user && s.token ? html`<${Shell} />` : html`<${window.Pages.Login} />`}
      <${Toaster} />
    </${React.Fragment}>`;
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  root.render(html`<${App} />`);
})();
