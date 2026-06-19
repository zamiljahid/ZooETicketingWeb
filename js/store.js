/* Tiny pub/sub store: auth, language, theme, and transient toasts. */
window.Store = (function () {
  const LS = window.localStorage;
  const read = (k, d) => { try { const v = LS.getItem(k); return v === null ? d : v; } catch { return d; } };
  const readJSON = (k) => { try { return JSON.parse(LS.getItem(k) || 'null'); } catch { return null; } };

  let state = {
    token: read('zt_token', null),
    user: readJSON('zt_user'),          // { userId, name, email, role }
    lang: read('zt_lang', 'en'),
    theme: read('zt_theme', 'light'),
    toasts: [],                         // { id, type, msg }
  };

  const subs = new Set();
  const emit = () => subs.forEach((fn) => fn(state));

  function persist() {
    try {
      if (state.token) LS.setItem('zt_token', state.token); else LS.removeItem('zt_token');
      if (state.user) LS.setItem('zt_user', JSON.stringify(state.user)); else LS.removeItem('zt_user');
      LS.setItem('zt_lang', state.lang);
      LS.setItem('zt_theme', state.theme);
    } catch { /* storage may be unavailable; non-fatal */ }
  }

  function set(patch) { state = { ...state, ...patch }; persist(); emit(); }

  return {
    get: () => state,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    setAuth(user, token) { set({ user, token }); },
    logout() { set({ user: null, token: null }); },
    setLang(lang) { set({ lang }); },
    toggleLang() { set({ lang: state.lang === 'en' ? 'bn' : 'en' }); },
    setTheme(theme) { set({ theme }); },
    toggleTheme() { set({ theme: state.theme === 'light' ? 'dark' : 'light' }); },
    toast(msg, type = 'info') {
      const id = Date.now() + Math.random();
      set({ toasts: [...state.toasts, { id, msg, type }] });
      setTimeout(() => set({ toasts: state.toasts.filter((x) => x.id !== id) }), 4000);
    },
    dismissToast(id) { set({ toasts: state.toasts.filter((x) => x.id !== id) }); },
  };
})();

/* React hook: re-render any component when the store changes. */
window.useStore = function () {
  const [s, setS] = React.useState(window.Store.get());
  React.useEffect(() => window.Store.subscribe(setS), []);
  return s;
};

window.notify = (msg, type) => window.Store.toast(msg, type);
