// Vicina – interfaccia. Non importa nulla da npm: riceve "api" (server) e "native" (telefono) da main.js / demo.js.
import { TERMS_VERSION, TERMS_DATE, TERMS_KEY, TERMS_SECTIONS } from './terms.js';
import { createTools } from './tools.js';
import { createExtra } from './tools-extra.js';
import { createMore } from './tools-more.js';
import { createMore2 } from './tools-more2.js';
import { createMore3 } from './tools-more3.js';
import { createLock } from './lock.js';
import { createAppello } from './appello.js';
import { createCentrale } from './centrale.js';
import { createInterprete } from './interprete.js';
import { LANGS, setLang, current as curLang, locale } from './i18n.js';
import { createDisguise } from './disguise.js';
import { qrSvg, openScanner, inviteLink, parseInvite } from './qr.js';
export function boot(api, native) {
  /* ================= utilità ================= */
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const I = (n, c = '') => `<svg class="i ${c}"><use href="#i-${n}"/></svg>`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COL = ['#F4A261', '#9C8CFF', '#60A5FA', '#34D399', '#F472B6', '#FFB547', '#5EEAD4'];
  const INK = { '#F4A261': '#3A1E05', '#9C8CFF': '#1E1450', '#60A5FA': '#0B2440', '#34D399': '#052E1F', '#F472B6': '#3B0A24', '#FFB547': '#3A2400', '#5EEAD4': '#053330' };
  const col = n => COL[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % COL.length];
  const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  // avatar: la foto profilo se c'è (visibile a tutta la cerchia), altrimenti le iniziali. Se la foto non si carica restano le iniziali.
  const avUrl = uid => (uid && (st.av[uid] || (uid === st.uid ? st.p?.avatar : ''))) || '';
  const AV = (n, k, cls = '', uid = null) => k === 'g'
    ? `<div class="av ${cls}" style="background:linear-gradient(145deg,#9C8CFF,#5B4BD6)">${I('group')}</div>`
    : `<div class="av ${cls}${avUrl(uid) ? ' ph' : ''}" style="background:${col(n)};color:${INK[col(n)]}">${esc(initials(n))}${avUrl(uid) ? `<img src="${esc(avUrl(uid))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</div>`;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let tools = null, extra = null, lock = null, lockAfter = null, appello = null, centrale = null;   // strumenti (tools.js, tools-extra.js), creati più sotto
  const dz = createDisguise({ native, api });
  const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const hhmm = ms => ms ? new Date(ms).toLocaleTimeString(globalThis.vLoc || 'it-IT', { hour: '2-digit', minute: '2-digit' }) : '';
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'adesso' : m < 60 ? `${m} min fa` : `${Math.floor(m / 60)} h fa`; };
  const fsize = b => !b ? '' : b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
  // onda del vocale: sempre uguale per lo stesso messaggio
  const vnBars = id => { let h = 7; return Array.from({ length: 28 }, (_, i) => { h = (h * 31 + String(id).charCodeAt(i % String(id).length || 0) + i) % 997; return `<i style="height:${4 + h % 18}px"></i>`; }).join(''); };
  const when = ms => { if (!ms) return ''; const d = new Date(ms), n = new Date(); return d.toDateString() === n.toDateString() ? hhmm(ms) : d.toLocaleDateString(globalThis.vLoc || 'it-IT', { day: 'numeric', month: 'short' }); };

  let tt; const webToast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2800); };
  // con il Liquid Glass attivo i messaggi brevi li mostra iOS in una capsula di vetro (se non riesce, quelli della pagina)
  let glassUi = false;
  const toast = t => {
    if (!glassUi) return webToast(t);
    native.vx.glassToast(globalThis.vLang !== 'it' ? globalThis.vT(String(t)) : dz.on ? dz.conv(String(t)) : String(t)).then(ok => { if (!ok) webToast(t); });
  };
  const errMsg = e => {
    const c = e?.code || '';
    if (/unavailable|network/.test(c)) return 'Sei offline. Controlla la connessione.';
    if (/failed-precondition|unauthenticated|permission|not-found|invalid-argument|resource-exhausted/.test(c) && e.message) return e.message;
    return e?.message && !/internal/i.test(e.message) ? e.message : 'Qualcosa non ha funzionato. Riprova.';
  };
  const AE = { 'auth/invalid-credential': 'Email o password non corrette', 'auth/wrong-password': 'Email o password non corrette', 'auth/user-not-found': 'Email o password non corrette', 'auth/email-already-in-use': 'Esiste già un account con questa email: accedi', 'auth/weak-password': 'Password troppo debole (minimo 8 caratteri)', 'auth/invalid-email': 'Email non valida', 'auth/network-request-failed': 'Sei offline. Controlla la connessione.', 'auth/too-many-requests': 'Troppi tentativi, riprova tra qualche minuto', 'auth/email-not-confirmed': 'Conferma prima la tua email: controlla la posta (anche lo spam)', 'auth/otp-expired': 'Codice non valido o scaduto', 'auth/same-password': 'Scegli una password diversa da quella vecchia', 'auth/signup-disabled': 'Le registrazioni sono disattivate sul server (Supabase → Authentication → abilita "Allow new users to sign up")', 'auth/email-provider-disabled': 'Accesso con email disattivato sul server (Supabase → Authentication → Providers → Email)', 'auth/bad-key': 'Chiave Supabase non valida: controlla i secrets VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY su GitHub', 'auth/db-error': 'Errore del database durante la registrazione: riesegui installa.sql su Supabase' };
  async function busy(btn, fn) { if (btn) btn.classList.add('busy'); try { return await fn(); } finally { if (btn) btn.classList.remove('busy'); } }

  /* ================= stato ================= */
  const st = {
    uid: null, email: '', p: null, links: [], groups: [], muted: [], threads: {}, sosIn: [], sosMine: null, av: {},
    tab: 'home', open: null, setup: 1, authMode: 'up', dismissed: new Set(), shownIn: null
  };
  let unwatch = null, chatUn = {}, curSheet = null, linksLoaded = false;
  const seen = JSON.parse(ls.get('seenChats') || '{}');
  const prefs = Object.assign({ live: true, voice: true, typingPreview: true, diretta: true }, (() => { try { return JSON.parse(ls.get('prefs') || '{}'); } catch { return {}; } })());
  const savePrefs = () => ls.set('prefs', JSON.stringify(prefs));
  if (prefs.shareSosPos === undefined) prefs.shareSosPos = true;   // 3.3: chi ha un SOS attivo vede dove sei (attivo di serie)
  // versione dell'app (scritta da GitHub durante la compilazione) e stato degli aggiornamenti
  // (accessi scritti per esteso: Vite li sostituisce con i valori veri durante la compilazione)
  const ENV = (() => { try { return { v: import.meta.env.VITE_APP_VERSION, c: import.meta.env.VITE_APP_CODE, u: import.meta.env.VITE_UPDATE_URL }; } catch { return {}; } })();
  const BUILD = { version: ENV.v || api.version || 'sviluppo', code: Number(ENV.c) || 0 };
  const UPDATE_URL = ENV.u || api.updateUrl || '';
  const upd = { cur: null, last: null, checking: false, busy: false, pct: 0, err: '', done: false };
  // su iPhone conta la versione dell'IPA (può essere più vecchia dell'APK se l'ultima build era solo Android)
  const isIOS = () => native.platform === 'ios';
  const lastCode = () => isIOS() ? Number(upd.last?.ios?.ipa ? upd.last.ios.code || upd.last.code || 0 : 0) : Number(upd.last?.code || 0);
  const lastVersion = () => (isIOS() && upd.last?.ios?.version) || upd.last?.version || '';
  const updNewer = () => !!(upd.last && upd.cur && lastCode() > Number(upd.cur.code || 0));
  // Modalità leggera: sui telefoni Android più vecchi o con poca memoria niente sfocature, ombre pesanti e animazioni continue
  const lowEnd = (() => {
    const n = navigator, ua = n.userAgent || '', av = Number((ua.match(/Android (\d+)/) || [])[1] || 99);
    const cv = Number((ua.match(/Chrome\/(\d+)/) || [])[1] || 999);   // WebView mai aggiornato: motore vecchio e lento
    return (n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4) || av < 10 || cv < 90;
  })();
  if (prefs.lite === undefined) prefs.lite = lowEnd;
  document.documentElement.classList.toggle('lite', !!prefs.lite);
  // Se il telefono fa fatica davvero (meno di ~35 immagini al secondo a riposo) la modalità leggera si accende da sola,
  // a meno che la persona non l'abbia già scelta o spenta lei.
  const probeFps = () => {
    if (prefs.lite || prefs.liteUser || prefs.liteAuto || document.hidden) return;
    const ts = []; let last = 0;
    const step = now => {
      if (last) ts.push(now - last); last = now;
      if (ts.length < 90 && !document.hidden) return requestAnimationFrame(step);
      if (ts.length < 60) return;
      const med = ts.slice().sort((a, b) => a - b)[Math.floor(ts.length / 2)];
      if (med > 28) {
        prefs.lite = true; prefs.liteAuto = true; savePrefs();
        document.documentElement.classList.add('lite');
        toast('Ho attivato la modalità leggera: su questo telefono l\'app è più fluida. La trovi in Tu.');
      }
    };
    requestAnimationFrame(step);
  };
  setTimeout(probeFps, 9000);
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const GG = { f: { sola: 'sola', prot: 'protetta', amico: "un'amica", amicoS: 'Amica', pronta: 'pronta' }, m: { sola: 'solo', prot: 'protetto', amico: 'un amico', amicoS: 'Amico', pronta: 'pronto' } };
  const G = () => GG[st.p?.gender] || GG.f;

  const partner = () => { const l = st.links.find(l => l.kind === 'partner'); return l && { id: l.id, uid: l.other, name: l.otherName, k: 'p', sub: 'Partner' }; };
  const friends = () => st.links.filter(l => l.kind !== 'partner').map(l => ({ id: l.id, uid: l.other, name: l.otherName, k: 'f', sub: G().amicoS }));
  const groups = () => st.groups.map(g => ({ ...g, k: 'g', on: !st.muted.includes(g.id), sub: `${g.members.length}/8 persone` }));
  const convs = () => [...(partner() ? [partner()] : []), ...friends(), ...groups()];
  const recipients = () => {
    const s = new Set(); st.links.forEach(l => s.add(l.other));
    groups().forEach(g => g.on && g.members.forEach(m => m.uid !== st.uid && s.add(m.uid)));
    return s;
  };
  /* contatti senza app: avvisati via SMS. Restano salvati su questo telefono (servono anche senza internet). */
  const smsKey = () => 'smsContacts:' + st.uid;
  const smsList = () => { try { return JSON.parse(ls.get(smsKey()) || '[]'); } catch { return []; } };
  const smsSave = l => ls.set(smsKey(), JSON.stringify(l));
  const smsOn = () => smsList().filter(c => c.on && c.phone);
  const normPhone = v => { let x = String(v || '').replace(/[^\d+]/g, ''); if (x.startsWith('00')) x = '+' + x.slice(2); if (/^3\d{8,9}$/.test(x)) x = '+39' + x; return x; };
  const canSos = () => recipients().size > 0 || smsOn().length > 0;
  const mapsLink = p => `https://maps.google.com/?q=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
  function smsText(pos, links) {
    const me = `${st.p?.name || ''} ${st.p?.surname || ''}`.trim() || 'Una persona';
    const L = [prefs.disguise ? `Messaggio da ${me} (Vicina): ho bisogno di te, chiamami subito.` : `SOS da ${me}: ha bisogno di aiuto. Ti ha scelto come contatto di emergenza (app Vicina).`];
    L.push(pos ? `Posizione alle ${hhmm(Date.now())} (±${Math.max(5, Math.round(pos.acc || 0))} m): ${mapsLink(pos)}` : 'Posizione non disponibile.');
    if (links?.length) L.push('Foto: ' + links.join(' '));
    { const md = tools?.medicalLine(); if (md) L.push(md); }
    { const bl = extra?.batteryLine(); if (bl) L.push(bl); }
    if (st.p?.phone) L.push('Chiama: ' + st.p.phone);
    L.push('Se non risponde chiama il 112.');
    return L.join('\n');
  }
  const unread = id => (st.threads[id] || []).filter(m => m.from !== st.uid && m.at > (seen[id] || 0)).length;

  /* ================= intro animata a ogni avvio ================= */
  // Verticale (9:16) su telefono, orizzontale (16:9) su tablet/PC. Muta per discrezione.
  // Si salta toccando lo schermo, e da sola se arriva o è attivo un SOS: in emergenza non deve far perdere tempo.
  const intro = (() => {
    const box = $('#intro');
    let finished = false;
    const done = fast => {
      if (finished || !box) return; finished = true;
      native.hideSplash();
      box.classList.add(fast ? 'out-fast' : 'out');
      document.body.classList.add('entering');
      setTimeout(() => { box.remove(); document.body.classList.remove('entering'); }, 1300);
    };
    if (!box) { native.hideSplash(); return { done() {}, start() {}, lockedAtBoot: false }; }
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { box.remove(); native.hideSplash(); return { done() {}, start() {}, lockedAtBoot: false }; }
    // con il blocco dell'app attivo l'animazione parte solo DOPO il codice / Face ID (start() lo chiama lo sblocco)
    let started = false;
    const start = () => { if (started || finished) return; started = true; play(); };
    const lockedAtBoot = (() => { try { const c = JSON.parse(ls.get('appLock') || 'null'); return !!(prefs.lock && c && c.hash); } catch { return false; } })();
    function play() {   // animazione in CSS: parte subito, anche senza rete, e dura circa 3,7 secondi
      native.hideSplash();
      void box.offsetWidth;
      box.classList.add('play');
      box.addEventListener('click', () => done(true));
      setTimeout(() => done(false), 3700);
    }
    if (lockedAtBoot) native.hideSplash(); else start();
    return { done, start, lockedAtBoot };
  })();

  { const w = $('#wel-lang'); if (w) { const LG = LANGS.find(l => l.code === curLang()) || LANGS[0]; w.textContent = LG.flag + ' ' + LG.name; w.setAttribute('translate', 'no'); } }
  /* ================= navigazione ================= */
  const TABS = { home: 's-home', map: 's-map', tools: 's-tools', circle: 's-circle', me: 's-me', chat: 's-circle' };
  const TABS_BY_SCREEN = { 's-home': 'home', 's-map': 'map', 's-tools': 'tools', 's-circle': 'circle', 's-me': 'me' };
  // Transizioni: le schede scorrono di lato nell'ordine della barra, le schermate interne entrano da destra ed escono a sinistra.
  const ORDER = ['s-home', 's-map', 's-tools', 's-circle', 's-me'];
  let curScreen = 's-load';
  /* ---------- Liquid Glass nativo (iOS 26+) ----------
     La barra delle schede viene disegnata da iOS con UIGlassEffect (VicinaNative.swift), sopra la pagina.
     Si nasconde da sola quando si apre un foglio, uno strumento a schermo intero o una schermata senza barra. */
  const glass = { supported: false, os26: false, ios: '', last: '' };
  let glassT = null, glassObs = null;
  function syncGlass(now) {
    clearTimeout(glassT);
    glassT = setTimeout(() => {
      const on = !!(prefs.glass && glass.supported);
      glassUi = on;
      document.body.classList.toggle('native-glass', on);
      sysSwitches(on);
      if (!on) { if (glass.last !== 'off') { glass.last = 'off'; glass.iconsSent = false; native.vx.setGlassBar?.({ on: false }); } glassObs?.disconnect(); glassObs = null; return; }
      const nav = $('#nav'), busy = ['#scrim', '#ov-tool', '#ov-in', '#ov-send', '#lock', '#ov-chk', '#ov-chkin'].some(x => $(x)?.classList.contains('on'));
      // mai durante il caricamento, l'animazione d'apertura o la schermata del codice
      const ib = $('#intro'), introOn = !!ib && !ib.classList.contains('out') && !ib.classList.contains('out-fast');
      const visible = !!nav && !nav.hidden && !busy && !introOn && curScreen !== 's-load' && !$('#dlg-scrim')?.classList.contains('on');
      const tab = $('#nav button.on')?.dataset.tab || st.tab || 'home';
      const num = el => (el && !el.hidden ? parseInt(el.textContent, 10) || 1 : 0);
      const tint = (getComputedStyle(document.documentElement).getPropertyValue('--red') || '#E8192C').trim();
      const o = { on: true, visible, tab, badges: { circle: num($('#badge')), map: num($('#map-badge')) }, tint };
      if (!glass.icons) { glass.icons = 'wait'; glassIcons().then(ic => { glass.icons = ic; glass.last = ''; syncGlass(true); }); }
      const key = JSON.stringify(o) + (glass.icons && glass.icons !== 'wait' && !glass.iconsSent ? '+ic' : '');
      if (key === glass.last) return; glass.last = key;
      if (glass.icons && glass.icons !== 'wait' && !glass.iconsSent) { o.icons = glass.icons; o.titles = Object.fromEntries($$('#nav button[data-tab]').map(b => [b.dataset.tab, b.querySelector('span')?.textContent || ''])); glass.iconsSent = true; }
      native.vx.setGlassBar?.(o).then(r => { if (r && r.active === false) { glass.supported = false; glass.last = ''; document.body.classList.remove('native-glass'); } });
      if (!glassObs) {   // la barra segue da sola schermate, fogli e badge
        glassObs = new MutationObserver(ms => { if (ms.some(m => m.type === 'childList')) sysSwitches(true); syncGlass(); });
        glassObs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'], childList: true, characterData: true });
      }
    }, now ? 0 : 40);
  }
  // le stesse icone della barra dell'app, trasformate in immagini per la barra di iOS (iOS le colora da solo)
  async function glassIcons() {
    const out = {};
    for (const b of $$('#nav button[data-tab]')) {
      const id = b.querySelector('use')?.getAttribute('href'); const sym = id && document.querySelector(id);
      if (!sym) continue;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sym.getAttribute('viewBox') || '0 0 24 24'}" width="84" height="84" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${sym.innerHTML}</svg>`;
      try {
        const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
        const c = document.createElement('canvas'); c.width = c.height = 84; c.getContext('2d').drawImage(img, 0, 0, 84, 84);
        out[b.dataset.tab] = c.toDataURL('image/png').split(',')[1];
      } catch { /* resta l'icona di sistema */ }
    }
    return out;
  }
  // interruttori: con il Liquid Glass li disegna WebKit come veri interruttori di iOS (attributo «switch»)
  function sysSwitches(on) {
    $$('input.switch').forEach(i => { if (on) { if (!i.hasAttribute('switch')) i.setAttribute('switch', ''); } else if (i.hasAttribute('switch')) i.removeAttribute('switch'); });
  }
  // all'avvio, in sottofondo: versione di iOS. Da 26 in su (27, 28…) compare l'opzione nelle Impostazioni
  native.vx?.glassInfo?.().then(r => {
    const major = Number(r?.major) || parseInt(String(r?.ios || ''), 10) || 0;
    glass.os26 = major >= 26; glass.ios = r?.ios || String(major);
    glass.supported = !!r?.supported && glass.os26;
    if (glass.os26 && st.p) rMe();
    if (!glass.supported) return;
    native.vx.onGlassTab(t => { if (t && TABS[t]) { native.haptic('light'); tab(t); } });
    if (st.p) rMe();
    syncGlass(true);
  }).catch(() => {});
  function show(id, how) {
    const prev = curScreen; curScreen = id;
    if (prev === 's-thread' && id !== 's-thread') closeLive();
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    $('#nav').hidden = !$('#' + id).classList.contains('tabbed');
    $$('#nav button').forEach(b => b.classList.toggle('on', TABS[b.dataset.tab] === id || (id === 's-active' && b.dataset.tab === 'home')));
    navPill();
    if (reduceMotion || prev === id) return;
    const pa = ORDER.indexOf(prev === 's-active' ? 's-home' : prev), pb = ORDER.indexOf(id === 's-active' ? 's-home' : id);
    const cls = how || (pa >= 0 && pb >= 0 ? (pb > pa ? 'in-r' : pb < pa ? 'in-l' : 'in-f') : 'in-f');
    const el = $('#' + id); el.classList.remove('in-r', 'in-l', 'in-f', 'in-push', 'in-pop', 'in-up', 'stg');
    void el.offsetWidth; el.classList.add(cls);
    if (el.classList.contains('tabbed') && !prefs.lite) { el.classList.add('stg'); clearTimeout(el._stg); el._stg = setTimeout(() => el.classList.remove('stg'), 800); }   // i blocchi entrano uno dopo l'altro
  }
  // barra in basso: la «pillola» scorre con una molla fino alla scheda scelta
  function navPill() {
    const nav = $('#nav'); if (!nav || nav.hidden) return;
    let pill = nav.querySelector('.nav-pill'); if (!pill) { pill = document.createElement('span'); pill.className = 'nav-pill'; nav.prepend(pill); }
    const b = nav.querySelector('button.on'); if (!b) { pill.style.opacity = 0; return; }
    requestAnimationFrame(() => {
      const nb = nav.getBoundingClientRect(), r = b.getBoundingClientRect(); if (!r.width) return;
      const first = !pill.style.width; if (first) pill.style.transition = 'none';
      pill.style.width = r.width + 'px'; pill.style.height = r.height + 'px'; pill.style.borderRadius = getComputedStyle(b).borderRadius;
      pill.style.transform = `translate(${r.left - nb.left}px, ${r.top - nb.top}px)`; pill.style.opacity = 1;
      if (first) requestAnimationFrame(() => (pill.style.transition = ''));
    });
  }
  window.addEventListener('resize', () => navPill());
  function tab(t, how) {
    st.tab = t; st.open = null;
    if (t === 'home' && st.sosMine) { rActive(); return show('s-active', how); }
    show(TABS[t], how); render();
    if (t === 'tools') { const r = $('#tl-root'); if (!r.dataset.n || Number(r.dataset.n) !== tools.count()) r.dataset.n = tools.renderScreen(r); tools.syncPref('shake'); }
    if (t === 'map') openMapTab(); else closeMapTab();
    if (t === 'home') setTimeout(() => { homeApi?.resize(); fitLabels($('#h-tools')); }, 80);
  }
  const render = () => { rHome(); rChats(); rCircle(); rMe(); rBadge(); if (st.sosMine) rActive(); };

  /* ================= benvenuto & accesso ================= */
  function authMode(m) {
    st.authMode = m; const up = m === 'up';
    $$('#auth-seg button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    $('#auth-title').textContent = up ? 'Crea il tuo account' : 'Accedi a Vicina';
    $('#auth-sub').textContent = up ? 'Serve per collegarti alle persone della tua cerchia.' : 'Accedi con la tua email.';
    $('#auth-go').textContent = up ? 'Crea account' : 'Accedi';
    $('#auth-reset').hidden = up;
    $('#pwd').autocomplete = up ? 'new-password' : 'current-password';
    $('#pwd').placeholder = up ? 'Almeno 8 caratteri' : 'Password';
    rSocial();
  }
  // Google / Apple: i pulsanti compaiono solo se sono attivi sul server (Supabase → Authentication → Providers)
  let socP = null;
  function rSocial() {
    if (!api.providers) return;
    (socP = socP || api.providers().catch(() => ({}))).then(p => {
      $('[data-p=google]').hidden = !p.google; $('[data-p=apple]').hidden = !p.apple; $('#auth-soc').hidden = !p.google && !p.apple;
    });
  }
  const oauthMsg = e => /not enabled|unsupported provider|provider is not/i.test(e?.message || '') ? 'Questo accesso non è attivo sul server: attivalo in Supabase → Authentication → Providers'
    : /cancel|annull/i.test(e?.message || '') ? 'Accesso annullato' : AE[e?.code] || ('Accesso non riuscito: ' + (e?.message || 'errore sconosciuto'));
  async function oauthGo(btn) {
    const prov = btn.dataset.p, redirect = native.isNative ? 'vicina://auth' : location.origin + location.pathname;
    ls.set('seen', '1');
    await busy(btn, async () => {
      try { const url = await api.oauth(prov, redirect, { bridge: native.isNative }); if (url) await native.openAuth(url); }
      catch (e) { console.warn('oauth', e); toast(oauthMsg(e)); }
    });
  }
  $$('#auth-seg button').forEach(b => b.onclick = () => authMode(b.dataset.mode));
  $('#pwd').onkeydown = e => { if (e.key === 'Enter') $('#auth-go').click(); };

  async function doAuth(btn) {
    const em = $('#email').value.trim(), pw = $('#pwd').value;
    if (!/^\S+@\S+\.\S+$/.test(em)) return toast('Inserisci un\'email valida');
    if (st.authMode === 'up' && pw.length < 8) return toast('La password deve avere almeno 8 caratteri');
    if (!pw) return toast('Inserisci la password');
    await busy(btn, async () => {
      try {
        if (st.authMode === 'up') {
          const r = await api.signUp(em, pw);
          if (r?.needsConfirm) { authMode('in'); toast('Ti abbiamo inviato un\'email: conferma l\'indirizzo e poi accedi'); }
        } else await api.signIn(em, pw);
      }
      catch (e) { console.warn('auth', e); toast(AE[e.code] || ('Accesso non riuscito: ' + (e.message || e.code || 'errore sconosciuto'))); }
    });
  }

  /* ================= configurazione guidata ================= */
  let draft = { gender: null };
  function setup(n) {
    st.setup = n; show('s-setup');
    $('#setup-bar').style.width = (n / 3 * 100) + '%'; $('#setup-n').textContent = n + '/3';
    const B = $('#setup-body'), F = $('#setup-foot');
    if (n === 1) {
      B.innerHTML = `<h1 class="title">Come ti chiami?</h1><p class="sub">Le persone della tua cerchia ti riconosceranno così.</p>
        <div class="field2"><label class="field"><span>Nome</span><input id="pn" autocomplete="given-name" maxlength="40" value="${esc(draft.name)}"></label>
        <label class="field"><span>Cognome</span><input id="ps" autocomplete="family-name" maxlength="40" value="${esc(draft.surname)}"></label></div>
        <label class="field"><span>Data di nascita</span><input id="pd" type="date" max="${new Date().toISOString().slice(0, 10)}" value="${esc(draft.dob)}"></label>
        <div class="field"><span>Sesso</span><div class="choice" id="pg"><button data-g="f" class="${draft.gender === 'f' ? 'on' : ''}">Donna</button><button data-g="m" class="${draft.gender === 'm' ? 'on' : ''}">Uomo</button></div></div>
        <label class="field"><span>Telefono (facoltativo)</span><input id="pp" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="+39 333 123 4567" value="${esc(draft.phone)}"></label>
        <p class="note">Il numero lo vede solo chi riceve un tuo SOS, per poterti chiamare subito.</p>`;
      F.innerHTML = `<button class="btn" id="p-next" data-a="setup-profile" disabled>Continua</button>`;
      const chk = () => $('#p-next').disabled = !($('#pn').value.trim() && $('#ps').value.trim() && $('#pd').value && draft.gender);
      $$('#pg button').forEach(b => b.onclick = () => { draft.gender = b.dataset.g; $$('#pg button').forEach(x => x.classList.toggle('on', x === b)); chk(); });
      ['#pn', '#ps', '#pd'].forEach(s => $(s).addEventListener('input', chk)); chk();
    } else if (n === 2) {
      B.innerHTML = `<h1 class="title">Permessi, una volta sola</h1><p class="sub">Così durante un SOS non compare nessuna richiesta e parte tutto subito.</p>
        <div class="card" style="margin-top:24px">${permRows()}</div>
        <p class="note">Puoi cambiarli quando vuoi dalle impostazioni del telefono.</p>`;
      F.innerHTML = `<button class="btn" data-a="setup-perms">Consenti</button><button class="btn link" data-a="setup-skip-perms">Più tardi</button>`;
    } else {
      B.innerHTML = `<h1 class="title">Chi vuoi avvisare?</h1><p class="sub">Aggiungi almeno una persona: è a lei che arriverà il tuo SOS.</p>
        ${addOptions()}`;
      F.innerHTML = `<button class="btn ${recipients().size ? '' : 'ghost'}" data-a="setup-done">${recipients().size ? 'Tutto pronto' : 'Lo faccio dopo'}</button>`;
    }
  }
  let perm = { loc: 'prompt', cam: 'prompt', push: 'prompt', mic: 'prompt' };
  const permIcon = s => s === 'granted' ? `<span class="tag green">Attivo</span>` : s === 'denied' ? `<span class="tag red">Negato</span>` : `<span class="tag">Da attivare</span>`;
  const permRows = () => `
    <div class="row"><i class="ic-dot blue">${I('pin')}</i><div class="fl wrap"><b>Posizione</b><span>Solo mentre usi l'app</span></div>${permIcon(perm.loc)}</div>
    <div class="row"><i class="ic-dot violet">${I('camera')}</i><div class="fl wrap"><b>Fotocamera</b><span>Due foto durante l'SOS</span></div>${permIcon(perm.cam)}</div>
    <div class="row"><i class="ic-dot red">${I('bell')}</i><div class="fl wrap"><b>Notifiche</b><span>Per ricevere gli SOS degli altri</span></div>${permIcon(perm.push)}</div>
    <div class="row"><i class="ic-dot amber">${I('mic')}</i><div class="fl wrap"><b>Microfono</b><span>Facoltativo: messaggio vocale nell'SOS</span></div>${perm.mic === 'granted' ? permIcon(perm.mic) : `<button class="pill${perm.mic === 'denied' ? '' : ' ok'}" data-a="perm-mic">${perm.mic === 'denied' ? 'Sblocca' : 'Attiva'}</button>`}</div>
    ${Object.values(perm).includes('denied') ? `<div class="row perm-blocked"><i class="ic-dot gray">${I('lock')}</i><div class="fl wrap"><b>Qualcosa è bloccato</b><span>Se in passato hai scelto «Non consentire», il telefono non mostra più la richiesta: attivalo da Impostazioni › App › Vicina › Autorizzazioni.</span></div><button class="pill ok" data-a="x-settings">Apri</button></div>` : ''}`;
  async function refreshPerms() { try { perm = await native.permState(); } catch {} }
  // il telefono non mostra più il popup (l'utente aveva negato): spieghiamo e apriamo le impostazioni
  async function micBlocked() {
    const go = await dialog({ title: 'Microfono bloccato', text: native.platform === 'ios'
      ? 'Apri Impostazioni › Vicina e attiva «Microfono». Poi torna qui.'
      : 'Il telefono non mostra più la richiesta perché in passato è stata negata. Apri Impostazioni › Autorizzazioni › Microfono › «Consenti solo mentre l\'app è in uso». Poi torna qui.', ok: 'Apri impostazioni', cancel: 'Non ora' });
    if (go) native.vx?.openSettings?.();
  }

  /* ================= home ================= */
  function rHome() {
    if (!st.p) return;
    $('#h-name').textContent = 'Ciao, ' + st.p.name;
    const n = recipients().size + smsOn().length;
    { const e = $('#h-eye'); if (e) { let d; try { d = new Date().toLocaleDateString(curLang(), { weekday: 'long', day: 'numeric', month: 'long' }); } catch { d = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); } e.textContent = d.charAt(0).toUpperCase() + d.slice(1); e.setAttribute('translate', 'no'); } }
    { const b = $('#h-av'); b.innerHTML = AV(st.p.name + ' ' + st.p.surname, null, '', st.uid); b.classList.toggle('ok', !!n); b.setAttribute('aria-label', n ? `Il tuo profilo · ${G().prot}, ${n} ${n === 1 ? 'persona' : 'persone'} nella cerchia` : 'Il tuo profilo · aggiungi qualcuno alla cerchia'); }
    { const hs = $('#h-status'); if (hs) { hs.hidden = false; hs.classList.toggle('warn', !n); hs.innerHTML = n ? `<i></i>${G() === GG.m ? 'Protetto' : 'Protetta'} · ${n} ${n === 1 ? 'persona ti raggiunge' : 'persone ti raggiungono'}` : `<i></i>Nessuno da avvisare · tocca + nella Cerchia`; } }
    { const ss = $('#sos-sub'); if (ss) ss.textContent = n ? `Posizione live e foto a ${n} ${n === 1 ? 'persona' : 'persone'}` : 'Aggiungi qualcuno alla cerchia'; }
    { const bd = $('#h-bell-dot'); if (bd) bd.hidden = !(convs().some(c => unread(c.id)) || st.sosIn.some(x => !(x.acks || {})[st.uid])); }
    $('#sos-n').textContent = ''; $('#sos-n').hidden = true;
    $('#sos-wrap').classList.toggle('off', !n);
    $('#sos-hint').textContent = n ? 'Tieni premuto' : 'Aggiungi qualcuno';
    rHomeTools(); if (curScreen === 's-home') homeMap();
    tools?.rWalk(); appello?.refresh();
  }
  /* ---------- Home 4: la cerchia in fila e gli strumenti scelti ---------- */
  function rHomePeople() {
    const box = $('#h-people'); if (!box) return;
    const ppl = [...(partner() ? [partner()] : []), ...friends()].slice(0, 4);
    box.innerHTML = ppl.map(p => `<button class="h4-p" data-a="prof" data-uid="${esc(p.uid)}" data-id="${esc(p.id)}">${AV(p.name, null, '', p.uid)}<span translate="no">${esc(p.name.split(' ')[0])}</span></button>`).join('')
      + `<button class="h4-p add" data-a="add"><i>${I('plus')}</i><span>Aggiungi</span></button>`;
  }
  const HOME_TOOLS0 = ['call112', 'siren', 'walk', 'fake'];
  const homeToolIds = () => (Array.isArray(prefs.homeTools) && prefs.homeTools.length ? prefs.homeTools : HOME_TOOLS0).slice(0, 8);
  const toolCatalog = () => [['call112', 'phone', 'white', 'Chiama 112', 'Emergenza'], ...(tools?.catalog?.() || []).filter(t => t[0] !== 'ai')];
  const TILE_C = { white: '', red: 'red', amber: 'amber', violet: 'violet', green: 'green', blue: 'blue', gray: '' };
  // etichette lunghe (es. «Accompagnami»): rimpicciolisce il testo finché la parola entra intera
  function fitLabels(root) {
    if (!root || !root.offsetParent) return;
    root.querySelectorAll('.tile b,.ht-tile span').forEach(b => {
      b.style.fontSize = ''; let f = parseFloat(getComputedStyle(b).fontSize) || 12;
      while (b.scrollWidth > b.clientWidth + 1 && f > 9) { f -= 0.5; b.style.fontSize = f + 'px'; }
    });
  }
  addEventListener('resize', () => { fitLabels($('#h-tools')); fitLabels($('#ht-grid')); });
  // parole lunghe: possono andare a capo con il trattino (Accompa-gnami)
  const shy = t => curLang() !== 'it' ? t : t.replace(/[A-Za-zÀ-ÿ]{11,}/g, w => w.slice(0, Math.ceil(w.length / 2) + 1) + '\u00AD' + w.slice(Math.ceil(w.length / 2) + 1));
  function rHomeTools() {
    const box = $('#h-tools'); if (!box) return;
    const cat = toolCatalog(), list = homeToolIds().map(id => cat.find(t => t[0] === id)).filter(Boolean);
    box.innerHTML = list.map(([a, ic, c, t]) => a === 'call112'
      ? `<a class="tile white" href="tel:112"><i class="t-ic">${I('phone')}</i><b data-dz="Chiamata rapida">${esc(t)}</b></a>`
      : `<button class="tile" data-a="${esc(a)}"><i class="t-ic ${TILE_C[c] ?? ''}">${I(ic)}</i><b>${shy(esc(t))}</b></button>`).join('');
    requestAnimationFrame(() => fitLabels(box));
  }
  /* ================= Vicina Extra: l'app sorella ================= */
  // Le due app si aprono a vicenda con un link e si passano le informazioni (sul telefono, senza server).
  const EXTRA = { pkg: 'it.vicina.extra', scheme: 'vicinaextra://', apk: 'https://github.com/conaeduardo4-cmyk/vicina-extra/releases/latest/download/VicinaExtra.apk', ipa: 'https://github.com/conaeduardo4-cmyk/vicina-extra/releases/latest/download/VicinaExtra.ipa', web: 'https://vicina.netlify.app/extra' };
  const xPack = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const xUnpack = s => { try { return JSON.parse(decodeURIComponent(escape(atob(String(s).replace(/-/g, '+').replace(/_/g, '/'))))); } catch { return null; } };
  const fromExtra = () => { try { return JSON.parse(ls.get('extra:info') || 'null'); } catch { return null; } };
  // quello che mandiamo a Vicina Extra: se sei pronta per un'emergenza e quante persone hai nella cerchia
  const forExtra = () => { let ready = null, circle = null; try { ready = readyItems().filter(x => x[0]).length; } catch {} try { circle = recipients().size; } catch {} return { app: 'vicina', v: 1, ready, total: 5, circle, at: Date.now() }; };
  let xInstalled = false, xFrom = 's-home';
  async function openExtra(path) {
    const url = EXTRA.scheme + path + (path.includes('?') ? '&' : '?') + 'd=' + xPack(forExtra());
    if (await native.openApp?.(EXTRA.pkg, '', url)) return;
    openExtraScreen();
  }
  async function installExtra(btn) {
    if (!native.update?.autoInstall) { native.openUrl(EXTRA.web); return; }
    const lab = btn.innerHTML; btn.disabled = true;
    try {
      if (!(await native.update.canInstall())) { toast('Consenti a Vicina di installare app, poi tocca di nuovo «Installa»'); await native.update.openInstallSettings(); return; }
      await native.update.install(EXTRA.apk, p => { btn.textContent = `Scarico Vicina Extra… ${Math.round(p)}%`; }, 'vicina-extra.apk');
    } catch (e) { toast(e?.message || 'Download non riuscito, riprova'); }
    finally { btn.disabled = false; btn.innerHTML = lab; }
  }
  // tasto «Installa» dell'invito in chat: Android installa subito, iPhone scarica l'IPA, nel browser il sito
  async function appInvite(btn) {
    if (await native.openApp?.(EXTRA.pkg, '', EXTRA.scheme + 'vicina?d=' + xPack(forExtra()))) return;
    const plat = native.isNative ? (native.update?.autoInstall ? 'android' : 'ios') : 'web';
    if (plat === 'android') return installExtra(btn);
    if (plat === 'ios' && native.update?.saveIpa) {
      const lab = btn.innerHTML; btn.disabled = true;
      try { const f = await native.update.saveIpa(EXTRA.ipa, 'VicinaExtra.ipa', p => { btn.textContent = `Scarico… ${Math.round(p)}%`; }); toast('Scaricata in File › Vicina › Aggiornamenti'); await native.update.shareFile?.(f.uri, 'Vicina Extra'); }
      catch (e) { toast(e?.message || 'Download non riuscito'); native.openUrl(EXTRA.web); }
      finally { btn.disabled = false; btn.innerHTML = lab; }
      return;
    }
    native.openUrl(EXTRA.web);
  }
  const xShots = ['home', 'luoghi', 'aiuti', 'lettere'].map(n => `altra/extra-${n}.webp`);
  const xRow = (ic, c, t, s, a = '', u = '') => `<${a ? 'button' : 'div'} class="v4-row"${a ? ` data-a="${a}"` : ''}${u ? ` data-u="${u}"` : ''}><i class="sq ${c}">${I(ic)}</i><div class="fl"><b>${t}</b><span>${s}</span></div>${a ? I('chev', 'chev') : ''}</${a ? 'button' : 'div'}>`;
  async function rExtra() {
    xInstalled = !!(await native.appInstalled?.(EXTRA.pkg));
    if (!xAgg && st.uid) setTimeout(xLoadAgg, 0);
    const x = fromExtra(), go = xInstalled ? 'x-open' : '';
    $('#x-chip').textContent = xInstalled ? 'Installata' : native.update?.autoInstall ? 'Non installata' : 'App per Android';
    $('#x-chip').classList.toggle('ok', xInstalled);
    $('#x-body').innerHTML = `
      <div class="x-hero">
        <div class="fl"><p class="x-eye">L'APP SORELLA</p><h1 class="x-title">Vicina Extra</h1><p class="x-lead">Servizi sociali, aiuti e diritti vicino a te: consultori, centri antiviolenza, servizi del Comune, lavoro, casa, e come tutelarti.</p></div>
        <div class="x-phone" aria-hidden="true"><div class="x-scr">${xShots.map((u, i) => `<img src="${u}" alt="" style="--i:${i};--n:${xShots.length}" loading="lazy">`).join('')}</div><span class="x-notch"></span></div>
      </div>
      ${xInstalled ? `<button class="btn x-btn" data-a="x-open" data-u="home">${I('heart')}Apri Vicina Extra</button>` : `<button class="btn x-btn" data-a="x-install">${I('share')}${native.update?.autoInstall ? 'Installa Vicina Extra' : 'Scarica Vicina Extra'}</button>`}
      ${x ? `<div class="v4-card">${xRow('check', 'green', 'Collegata' + (x.got ? ' · ' + new Date(x.got).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : ''), (x.saved ? x.saved + ' luoghi salvati · ' : '') + (x.sit?.length ? 'guide scelte per te qui sotto' : 'le due app si sono scambiate le informazioni'))}
        ${(x.sit || []).map(([id, t]) => xRow('book', 'violet', esc(t), 'Apri la guida in Vicina Extra', go || 'open-extra', 'aiuto/' + esc(id))).join('')}</div>` : ''}
      <h2 class="x-h">Aggiornamenti tra le due app</h2>
      <div id="x-agg">${xAggHtml()}</div>
      <h2 class="x-h">Vai subito a</h2>
      <div class="v4-card">
        ${xRow('shield', 'violet', 'Centri antiviolenza', 'Il più vicino, con telefono e percorso', go || 'open-extra', 'luoghi/antiviolenza')}
        ${xRow('people', 'blue', 'Servizi sociali', 'Segretariato sociale e Comune', go || 'open-extra', 'luoghi/sociali')}
        ${xRow('heart', 'red', 'Consultori', 'Gratis, anche per i minorenni', go || 'open-extra', 'luoghi/consultori')}
        ${xRow('spark', 'amber', 'Cosa ti spetta', 'Poche domande, gli aiuti per te', go || 'open-extra', 'domande')}
      </div>
      <h2 class="x-h">Come funziona</h2>
      <div class="x-steps">${[
        ['pin', 'Trova i servizi vicino a te', 'Consultori, servizi sociali, patronati, centri giovani e anziani, mense: con telefono, orari e percorso.'],
        ['book', 'Scopri cosa ti spetta', 'Rispondi a poche domande: ti mostra gli aiuti adatti, a chi spettano, cosa serve e dove chiederli.'],
        ['shield', 'Sai come tutelarti', 'Truffe, violenza nella coppia, sfratto, debiti, bullismo: i segnali e chi chiamare.'],
        ['chat', 'Chiedi all’assistente', 'Una risposta semplice su servizi, aiuti e diritti, in ogni guida.']
      ].map(([ic, t, s], i) => `<div class="x-step" style="--d:${i}"><i class="x-ic x-ic${i}">${I(ic)}</i><div class="fl"><b>${i + 1}. ${t}</b><span>${s}</span></div></div>`).join('')}</div>
      <h2 class="x-h">Le due app insieme</h2>
      <div class="v4-card">
        ${xRow('alert', 'red', 'SOS anche da Vicina Extra', 'Lo strumento «SOS con Vicina» fa partire l’allarme qui.')}
        ${xRow('share', 'blue', 'Si passano le informazioni', 'Quando apri l’una dall’altra: se sei pronta per un’emergenza, le guide per te, i luoghi salvati.')}
        ${xRow('user', 'green', 'Stesso account', 'Nome, foto e banner sono gli stessi.')}
      </div>
      <p class="v4-note center">L'APK arriva dalle release ufficiali su GitHub.</p>`;
  }
  // aggiornamenti: SOS recenti (da qui) + cosa arriva da Vicina Extra, con l'assistente che fa da ponte
  let xAgg = null, xAi = (() => { try { return JSON.parse(ls.get('x:aggai') || 'null'); } catch { return null; } })();
  const xWhen = t => new Date(t).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const xDur = (a, b) => { const m = Math.round((new Date(b) - new Date(a)) / 60000); return m < 60 ? m + ' min' : Math.round(m / 60) + ' ore'; };
  function xEvents() {
    const ev = [], x = fromExtra();
    for (const s of xAgg?.mine || []) ev.push(['alert', 'red', s.active ? 'SOS in corso' : 'Hai mandato un SOS', xWhen(s.created_at) + (s.resolved_at ? ' · chiuso dopo ' + xDur(s.created_at, s.resolved_at) : '')]);
    for (const s of xAgg?.got || []) ev.push(['people', 'red', `${esc(s.from_name || 'Qualcuno')} ha chiesto aiuto`, xWhen(s.created_at) + (s.resolved_at ? ' · ora è al sicuro' : '')]);
    for (const [t, due] of x?.dead || []) { const d = Math.ceil((due - Date.now()) / 864e5); if (d >= 0) ev.push(['clock', 'amber', esc(t), d === 0 ? 'Scade oggi (da Vicina Extra)' : `Scade tra ${d} giorni (da Vicina Extra)`]); }
    for (const t of x?.docs || []) ev.push(['file', 'violet', esc(t), 'Documento creato in Vicina Extra']);
    return ev;
  }
  function xAggHtml() {
    const ev = xEvents();
    return `<div class="v4-card x-ai"><div class="v4-row"><i class="sq violet">${I('spark')}</i><div class="fl"><b>L’assistente fa da ponte</b><span>${xAi?.at ? 'Aggiornato il ' + new Date(xAi.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : 'Legge cosa è successo e ti suggerisce i prossimi passi, anche in Vicina Extra.'}</span></div></div>
      ${xAi?.text ? `<div class="x-ai-t">${esc(xAi.text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</div>` : ''}
      <button class="btn ghost x-ai-b" data-a="x-agg-ai">${I('spark')}${xAi?.text ? 'Aggiorna il consiglio' : 'Cosa posso fare adesso?'}</button></div>
      ${ev.length ? `<div class="v4-card">${ev.slice(0, 8).map(([ic, c, t, s]) => xRow(ic, c, t, s)).join('')}</div>` : `<p class="v4-note">Qui compaiono gli SOS degli ultimi 30 giorni e quello che arriva da Vicina Extra (scadenze, documenti).</p>`}`;
  }
  async function xLoadAgg() {
    try { xAgg = await api.recentSos?.(st.uid, 30) || null; } catch { xAgg = null; }
    const box = $('#x-agg'); if (box) box.innerHTML = xAggHtml();
  }
  async function xAggAI(btn) {
    btn.disabled = true; btn.textContent = 'L’assistente sta leggendo…';
    // ai fornitori dell'AI non mandiamo i nomi delle persone della cerchia: solo cosa è successo e quando
    const ev = xEvents().map(e => `- ${e[2].replace(/&#39;/g, "'").replace(/^.+ ha chiesto aiuto$/, 'Una persona della tua cerchia ha chiesto aiuto')}: ${e[3]}`);
    const ctx = ev.length ? 'Cosa è successo di recente (dal più recente):\n' + ev.join('\n') : 'Nessun SOS di recente. La persona vuole sapere come prepararsi e cosa offre Vicina Extra.';
    try {
      const base = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, ''), key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
      const r = await fetch(base + '/functions/v1/extra-assistente', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key }, body: JSON.stringify({ mode: 'update', context: ctx, device: 'vicina-' + (st.uid || '').slice(0, 8) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.reply) throw new Error(j.error || 'L’assistente non risponde, riprova');
      xAi = { text: j.reply, at: Date.now() }; ls.set('x:aggai', JSON.stringify(xAi));
    } catch (e) { toast(e.message); }
    const box = $('#x-agg'); if (box) box.innerHTML = xAggHtml();
  }
  function openExtraScreen() { if (curScreen !== 's-extra') { xFrom = curScreen; show('s-extra', 'in-push'); } rExtra(); }
  const xBack = () => { const k = TABS_BY_SCREEN[xFrom]; if (k) tab(k, 'in-pop'); else show(xFrom || 's-home', 'in-pop'); };
  // link vicina://extra?d=… da Vicina Extra: salviamo le sue informazioni e mostriamo la scheda
  function extraLink(url) {
    const m = /[?&]d=([^&#]+)/.exec(url), d = m ? xUnpack(m[1]) : null;
    if (d && d.app === 'extra') { ls.set('extra:info', JSON.stringify({ ...d, got: Date.now() })); toast('Collegata a Vicina Extra'); }
    return d;
  }

  /* ================= «Accedi con Vicina» (per Vicina Extra e Vicina Social) ================= */
  // L'altra app apre vicina://sso?app=…&ch=… ; qui chiedi conferma e le restituiamo un codice monouso.
  // Il codice funziona solo con la chiave segreta rimasta nell'altra app (PKCE): intercettarlo non serve.
  const SSO_APPS = { extra: ['Vicina Extra', 'vicinaextra://sso'], social: ['Vicina Social', 'vicinasocial://sso'] };
  async function ssoAsk(url) {
    const q = new URLSearchParams((url.split('?')[1] || '').split('#')[0]), app = q.get('app'), ch = q.get('ch') || '', A = SSO_APPS[app];
    if (!A || !/^[A-Za-z0-9_-]{43}$/.test(ch)) { toast('Richiesta di accesso non valida'); return; }
    const who = [st.p?.name, st.p?.surname].filter(Boolean).join(' ');
    const ok = await dialog({ title: `Accedere a ${A[0]}?`, text: `${A[0]} userà il tuo account Vicina${who ? ` (${who}, ${st.email})` : st.email ? ` (${st.email})` : ''}. Ritrovi nome, foto e profilo. Puoi uscire quando vuoi.`, ok: 'Continua', cancel: 'Annulla' });
    if (!ok) { native.openUrl(A[1] + '?error=annullato'); return; }
    try { const code = await api.ssoCode(ch, app); native.openUrl(A[1] + '?code=' + encodeURIComponent(code)); }
    catch (e) { toast(e.message || 'Accesso non riuscito, riprova'); }
  }

  /* ================= Vicina Social: la terza app della famiglia ================= */
  const SOCIAL = { pkg: 'it.vicina.social', scheme: 'vicinasocial://', apk: 'https://github.com/conaeduardo4-cmyk/Vicina-Social/releases/latest/download/VicinaSocial.apk', ipa: 'https://github.com/conaeduardo4-cmyk/Vicina-Social/releases/latest/download/VicinaSocial.ipa', web: 'https://vicina.netlify.app/social/' };
  const sShots = ['feed', 'eventi', 'storia', 'tu'].map(n => `altra/social-${n}.webp`);
  let sInstalled = false, sFrom = 's-home';
  async function rSocialApp() {
    sInstalled = !!(await native.appInstalled?.(SOCIAL.pkg));
    $('#so-chip').textContent = sInstalled ? 'Installata' : native.update?.autoInstall ? 'Non installata' : 'Android e iPhone';
    $('#so-chip').classList.toggle('ok', sInstalled);
    $('#so-body').innerHTML = `
      <div class="x-hero">
        <div class="fl"><p class="x-eye so">LA TERZA APP</p><h1 class="x-title">Vicina Social</h1><p class="x-lead">Post, storie con la musica ed eventi dal vivo con le persone vicine. Chi organizza un incontro ha verificato il volto.</p></div>
        <div class="x-phone so" aria-hidden="true"><div class="x-scr">${sShots.map((u, i) => `<img src="${u}" alt="" style="--i:${i};--n:${sShots.length}" loading="lazy">`).join('')}</div><span class="x-notch"></span></div>
      </div>
      ${sInstalled ? `<button class="btn x-btn so" data-a="so-open">${I('people')}Apri Vicina Social</button>` : `<button class="btn x-btn so" data-a="so-install">${I('share')}${native.update?.autoInstall ? 'Installa Vicina Social' : 'Scarica Vicina Social'}</button>`}
      <h2 class="x-h">Cosa trovi</h2>
      <div class="v4-card">
        ${xRow('camera', 'green', 'Post e storie', 'Filtri, testo, disegni e musica; le storie più belle restano in evidenza')}
        ${xRow('people', 'blue', 'Follower e amici', 'Se vi seguite a vicenda diventate amici')}
        ${xRow('clock', 'amber', 'Eventi dal vivo', 'Per crearli serve la verifica del volto, unirsi è libero')}
        ${xRow('pin', 'green', 'Amici sulla mappa', 'Solo se la accendi, solo agli amici, si spegne dopo 2 ore')}
      </div>
      <h2 class="x-h">Vicina e Vicina Social insieme</h2>
      <div class="v4-card">
        ${xRow('key', 'red', 'Accedi con Vicina', 'In Vicina Social tocca «Accedi con Vicina»: confermi qui e sei dentro, senza password')}
        ${xRow('user', 'violet', 'Stesso account', 'Nome, foto e data di nascita sono quelli di Vicina')}
        ${xRow('shield', 'green', 'Pensata per i ragazzi', 'Dai 14 anni: gli adulti scrivono ai minorenni solo con una richiesta')}
      </div>
      <p class="v4-note">Vicina Social non sostituisce Vicina: per un’emergenza usa l’SOS di Vicina o chiama il 112.</p>`;
  }
  function openSocialApp() { if (curScreen !== 's-social') { sFrom = curScreen; show('s-social', 'in-push'); } rSocialApp(); }
  const sBack = () => { const k = TABS_BY_SCREEN[sFrom]; if (k) tab(k, 'in-pop'); else show(sFrom || 's-home', 'in-pop'); };
  async function socialInstall(btn) {
    const plat = native.isNative ? (native.update?.autoInstall ? 'android' : 'ios') : 'web';
    const lab = btn.innerHTML; btn.disabled = true;
    try {
      if (plat === 'android') {
        if (!(await native.update.canInstall())) { toast('Consenti a Vicina di installare app, poi tocca di nuovo «Installa»'); await native.update.openInstallSettings(); return; }
        await native.update.install(SOCIAL.apk, p => { btn.textContent = `Scarico Vicina Social… ${Math.round(p)}%`; }, 'vicina-social.apk');
      } else if (plat === 'ios' && native.update?.saveIpa) {
        const f = await native.update.saveIpa(SOCIAL.ipa, 'VicinaSocial.ipa', p => { btn.textContent = `Scarico… ${Math.round(p)}%`; });
        toast('Scaricata in File › Vicina › Aggiornamenti'); await native.update.shareFile?.(f.uri, 'Vicina Social');
      } else native.openUrl(SOCIAL.web);
    } catch (e) { toast(e?.message || 'Download non riuscito, riprova'); native.openUrl(SOCIAL.web); }
    finally { btn.disabled = false; btn.innerHTML = lab; }
  }

  let htFrom = 's-home';
  function sheetHomeTools() {
    closeSheet();
    if (curScreen !== 's-htools') { htFrom = curScreen; show('s-htools', 'in-push'); }
    rHT();
  }
  function rHT() {
    const box = $('#ht-body'); if (!box) return;
    const cat = toolCatalog(), ids = homeToolIds(), chosen = ids.map(id => cat.find(t => t[0] === id)).filter(Boolean), rest = cat.filter(t => !ids.includes(t[0]));
    box.innerHTML = `<p class="ht-p">Scegli fino a 8 strumenti da avere a portata di mano. Tieni premuto e trascina per cambiare l'ordine.</p>
      <div class="ht-grid" id="ht-grid">${chosen.map(([a, ic, c, t]) => `<div class="ht-tile" data-k="${esc(a)}"><i class="sq ${c}">${I(ic)}</i><span>${esc(t)}</span><button class="ht-x" data-a="ht-del" data-k="${esc(a)}" aria-label="Togli ${esc(t)}">${I('x')}</button></div>`).join('') || '<p class="v4-note">Nessuno strumento: aggiungine almeno uno.</p>'}</div>
      <div class="v4-label">Altri strumenti</div>
      <div class="v4-card">${rest.map(([a, ic, c, t]) => `<div class="v4-row"><i class="sq ${c}">${I(ic)}</i><div class="fl"><b>${esc(t)}</b></div><button class="ht-add" data-a="ht-add" data-k="${esc(a)}" aria-label="Aggiungi ${esc(t)}"${ids.length >= 8 ? ' disabled' : ''}>${I('plus')}</button></div>`).join('')}</div>
      <button class="v4-btn ghost" data-a="ht-reset">Ripristina quelli predefiniti</button>`;
    htDrag($('#ht-grid')); requestAnimationFrame(() => fitLabels($('#ht-grid')));
  }
  // tieni premuto e trascina per riordinare
  function htDrag(grid) {
    if (!grid) return;
    let d = null, tm = 0, p0 = null;
    const end = () => {
      clearTimeout(tm); tm = 0; p0 = null; if (!d) return;
      const t = d.t; d = null; t.classList.remove('drag'); t.style.transform = '';
      prefs.homeTools = [...grid.querySelectorAll('.ht-tile')].map(x => x.dataset.k); savePrefs(); rHomeTools(); native.haptic('light');
    };
    grid.addEventListener('pointerdown', e => {
      const t = e.target.closest('.ht-tile'); if (!t || e.target.closest('.ht-x')) return;
      p0 = [e.clientX, e.clientY];
      tm = setTimeout(() => { const r = t.getBoundingClientRect(); d = { t, ox: p0[0] - r.left, oy: p0[1] - r.top }; t.classList.add('drag'); try { t.setPointerCapture(e.pointerId); } catch {} native.haptic('light'); }, 230);
    });
    grid.addEventListener('pointermove', e => {
      if (!d) { if (p0 && Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) > 8) { clearTimeout(tm); p0 = null; } return; }
      e.preventDefault();
      const t = d.t; t.style.visibility = 'hidden'; const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('.ht-tile'); t.style.visibility = '';
      if (under && under !== t && under.parentNode === grid) { const all = [...grid.children]; grid.insertBefore(t, all.indexOf(t) < all.indexOf(under) ? under.nextSibling : under); }
      t.style.transform = 'none'; const r = t.getBoundingClientRect();
      t.style.transform = `translate(${e.clientX - d.ox - r.left}px,${e.clientY - d.oy - r.top}px) scale(1.08)`;
    });
    ['pointerup', 'pointercancel'].forEach(v => grid.addEventListener(v, end));
    grid.addEventListener('contextmenu', e => e.preventDefault());
  }
  const htBack = () => { const k = TABS_BY_SCREEN[htFrom]; if (k) tab(k, 'in-pop'); else show(htFrom || 's-home', 'in-pop'); };
  function homeToolsEdit(op, k) {
    let ids = homeToolIds().slice();
    if (op === 'add' && !ids.includes(k) && ids.length < 8) ids.push(k);
    if (op === 'del') ids = ids.filter(x => x !== k);
    prefs.homeTools = op === 'reset' ? HOME_TOOLS0.slice() : ids; savePrefs(); native.haptic('light');
    rHomeTools(); rHT();
  }

  /* ================= SOS: pressione prolungata ================= */
  const HOLD = 1500; let raf, t0 = 0, holding = false, sending = false;
  const sos = $('#sos'), prog = $('#prog');
  const resetHold = () => { holding = false; cancelAnimationFrame(raf); sos.classList.remove('hold'); sos.style.setProperty('--p', 0); prog.style.transition = 'width .25s'; prog.style.width = '0%'; $('#sos-hint').textContent = canSos() ? 'Tieni premuto' : 'Aggiungi qualcuno'; };
  function holdLoop() {
    const p = Math.min((performance.now() - t0) / HOLD, 1); prog.style.width = (p * 100) + '%'; sos.style.setProperty('--p', p.toFixed(3));
    if (p > 0.05) $('#sos-hint').textContent = 'Continua…';
    if (p >= 1) { resetHold(); native.haptic('heavy'); sos.classList.remove('fire'); void sos.offsetWidth; sos.classList.add('fire'); setTimeout(() => sos.classList.remove('fire'), 800); trigger(); } else raf = requestAnimationFrame(holdLoop);
  }
  sos.addEventListener('pointerdown', e => {
    if (sending) return; e.preventDefault();
    if (!canSos()) { toast('Prima aggiungi qualcuno da avvisare'); return sheetAdd(); }
    holding = true; native.haptic('light'); sos.classList.add('hold'); prog.style.transition = 'none'; t0 = performance.now(); raf = requestAnimationFrame(holdLoop);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(v => sos.addEventListener(v, () => holding && resetHold()));
  sos.addEventListener('contextmenu', e => e.preventDefault());
  sos.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && canSos()) { e.preventDefault(); trigger(); } });

  // SOS al centro della barra: tieni premuto 1,5 s (il cerchio si riempie). Con un SOS già attivo apre la sua schermata.
  {
    const nb = $('#nav-sos');
    if (nb) {
      let nraf = 0, nt0 = 0, nhold = false;
      const ring = nb.querySelector('circle'), L = 2 * Math.PI * 29;
      if (ring) { ring.style.strokeDasharray = L; ring.style.strokeDashoffset = L; }
      const stop = () => { nhold = false; cancelAnimationFrame(nraf); nb.classList.remove('hold'); if (ring) { ring.style.transition = 'stroke-dashoffset .25s'; ring.style.strokeDashoffset = L; } };
      const loop = () => {
        const p = Math.min((performance.now() - nt0) / HOLD, 1); if (ring) ring.style.strokeDashoffset = L * (1 - p);
        if (p >= 1) { stop(); native.haptic('heavy'); trigger(); } else nraf = requestAnimationFrame(loop);
      };
      nb.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (st.sosMine) { tab('home'); return; }
        if (sending) return;
        if (!canSos()) { toast('Prima aggiungi qualcuno da avvisare'); return sheetAdd(); }
        nhold = true; nb.classList.add('hold'); native.haptic('light'); if (ring) ring.style.transition = 'none'; nt0 = performance.now(); nraf = requestAnimationFrame(loop);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(v => nb.addEventListener(v, () => { if (!nhold) return; const short = performance.now() - nt0 < 350; stop(); if (short) toast('Tieni premuto SOS per 1,5 secondi'); }));
      nb.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
  const STEPS = [1, 2, 3, 4, 5];
  // tempo stimato: secondi tipici di ogni passaggio, aggiornati con i tempi reali di questo telefono
  const EST0 = { 1: 4, 2: 2, 3: 3.5, 4: 3.5, 5: 2 };
  let est = { ...EST0 }; try { est = { ...EST0, ...JSON.parse(ls.get('sosEst') || '{}') }; } catch {}
  const sendT = { t0: 0, step: {}, timer: null, doneAt: 0 };
  const isEnd = c => /done|fail|wait/.test(c);
  function etaTick() {
    const vis = STEPS.filter(i => !$('#st' + i).hidden), now = Date.now();
    let left = 0;
    for (const i of vis) {
      const c = $('#st' + i).className;
      if (isEnd(c)) continue;
      left += /run/.test(c) ? Math.max(0.6, est[i] - (now - (sendT.step[i] || now)) / 1000) : est[i];
    }
    const spent = (now - sendT.t0) / 1000, el = $('#send-eta');
    $('#send-prog').style.width = Math.min(100, left <= 0 ? 100 : spent / (spent + left) * 100) + '%';
    if (!el) return;
    if (left <= 0) { if (!sendT.doneAt) sendT.doneAt = now; el.innerHTML = `${I('check')}Completato in ${((sendT.doneAt - sendT.t0) / 1000).toFixed(1).replace('.', ',')} s`; el.classList.add('ok'); return; }
    el.classList.remove('ok');
    const n = Math.ceil(left);
    el.innerHTML = `<i class="eta-dot"></i>${n <= 1 ? 'Ancora un attimo…' : `Tempo stimato: circa ${n} secondi`}`;
  }
  function etaStart(learn = true) {
    Object.assign(sendT, { t0: Date.now(), step: {}, doneAt: 0, learn });
    clearInterval(sendT.timer); sendT.timer = setInterval(etaTick, 250); etaTick();
  }
  function etaStop() { clearInterval(sendT.timer); sendT.timer = null; }
  const stp = (n, c) => {
    const prev = $('#st' + n).className;
    $('#st' + n).className = 'step ' + c;
    if (c === 'run') sendT.step[n] = Date.now();
    else if (sendT.learn && /done/.test(c) && /run/.test(prev) && sendT.step[n]) {   // impara quanto ci mette davvero questo telefono
      const d = (Date.now() - sendT.step[n]) / 1000; est[n] = Math.min(20, Math.max(0.5, est[n] * 0.6 + d * 0.4));
      try { ls.set('sosEst', JSON.stringify(est)); } catch {}
    }
    const vis = STEPS.filter(i => !$('#st' + i).hidden), sts = vis.map(i => $('#st' + i).className);
    if (sendT.timer) etaTick(); else $('#send-prog').style.width = (sts.filter(isEnd).length / vis.length * 100) + '%';
    const t = $('#send-title'), sub = $('#send-sub');
    if (sts.every(x => /done|fail|wait/.test(x))) { t.textContent = 'Fatto. Ti stanno cercando.'; sub.textContent = 'Chi ti aiuta ha posizione e foto.'; $('#ov-send').classList.add('ok'); }
    else if (/done/.test($('#st2').className) || /done/.test($('#st5').className)) { t.textContent = 'Allarme inviato'; sub.textContent = 'Aggiungo le foto per chi ti aiuta…'; }
    else { t.textContent = 'Invio l\'aiuto…'; sub.textContent = 'Tieni l\'app aperta, servono pochi secondi.'; $('#ov-send').classList.remove('ok'); }
  };
  const rid = () => (crypto.randomUUID?.() || Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')).replace(/-/g, '');
  // ultimo SOS: serve per «Rimanda SMS» e «Invia le foto»
  const lastSms = { pos: null, links: [], imgs: [], at: 0 };
  async function smsDeliver(text, { auto = true } = {}) {
    const nums = smsOn().map(c => c.phone); if (!nums.length) return 'none';
    if (auto && native.sms?.auto && (await native.sms.state()) === 'granted') {
      try { await native.sms.send(nums, text); return 'sent'; } catch (e) { console.warn('sms', e); }
    }
    await native.composeSms(nums, text); return 'compose';
  }
  // silent: SOS «di nascosto» (codice anti-costrizione): nessuna schermata, vibrazione o flash, si resta dove si è
  let silentSos = false;
  async function trigger(opt = {}) {
    if (sending) return;
    const silent = !!opt.silent; if (silent) silentSos = true;
    sending = true; let cancelled = false;
    const appN = recipients().size, sms = smsOn(), autoSms = !!native.sms?.auto && sms.length && (await native.sms.state()) === 'granted';
    const cancel = $('#send-cancel'); cancel.hidden = false; cancel.onclick = () => { cancelled = true; };
    $('#st2').hidden = !appN; $('#st5').hidden = !sms.length;
    $('#st5-sub').textContent = autoSms ? `A ${sms.length} ${sms.length === 1 ? 'contatto' : 'contatti'} senza app` : 'Si apre Messaggi: premi Invia';
    STEPS.forEach(n => stp(n, '')); if (!silent) { $('#ov-send').classList.add('on'); etaStart(); }
    const sosId = rid(), end = () => { sending = false; etaStop(); $('#ov-send').classList.remove('on'); };
    let res = null, srvErr = null; const imgs = [], links = [];
    try {
      stp(1, 'run'); const pos = await native.getPos({ precise: true }); if (cancelled) { end(); return toast('SOS annullato'); }
      stp(1, pos ? 'done' : 'fail'); cancel.hidden = true;
      Object.assign(lastSms, { pos, links: [], imgs: [], at: Date.now() });
      // Android: il primo SMS con la posizione parte subito, anche senza internet
      if (autoSms) { stp(5, 'run'); smsDeliver(smsText(pos)).then(r => stp(5, r === 'sent' ? 'done' : 'fail')); }
      if (appN) {
        stp(2, 'run');
        try {
          res = await api.call('sendSos', { sosId, lat: pos?.lat ?? null, lng: pos?.lng ?? null, acc: pos?.acc ?? null, live: true });
          if (res.liveUntil) startLive(sosId, res.liveUntil);
          stp(2, 'done'); if (!prefs.quiet && !silent) native.vibrate([80, 60, 80]);
        } catch (e) { stp(2, 'fail'); srvErr = e; if (!sms.length) throw e; }
      }
      for (const [n, facing, file] of [[3, 'environment', 'back'], [4, 'user', 'front']]) {
        stp(n, 'run'); const img = await native.snap(facing);
        if (img) {
          imgs.push(img); if (!prefs.quiet && !silent) $('#flash').classList.add('go');
          const path = `sos/${st.uid}/${sosId}/${file}.jpg`;
          try {
            await api.uploadPhoto(path, img);
            if (res) await api.call('attachSosPhotos', { sosId, paths: [path] });
            if (sms.length) { try { links.push(await api.photoUrl(path, 604800)); } catch (e) { console.warn('link foto', e); } }
            stp(n, 'done');
          } catch (e) { console.warn('foto', e); stp(n, sms.length ? 'done' : 'fail'); }
          await wait(300); $('#flash').classList.remove('go');
        } else stp(n, 'fail');
      }
      Object.assign(lastSms, { links, imgs });
      if (res && prefs.autoAudio && prefs.diretta === false) autoAudio(sosId);   // con la diretta l'audio lo registra già la Centrale
      if (sms.length) {
        if (autoSms) { if (links.length) { const r = await smsDeliver('Aggiornamento con le foto.\n' + smsText(pos, links)); stp(5, r === 'sent' ? 'done' : 'wait'); } else stp(5, 'done'); }
        else if (!silent) { stp(5, 'wait'); await wait(500); end(); await smsDeliver(smsText(pos, links), { auto: false }); }
      }
      await wait(400); end();
      if (silent) return;
      const tot = (res?.recipients || 0) + sms.length;
      if (srvErr) toast('Allarme in app non riuscito: avvisati solo i contatti SMS');
      else toast(autoSms || !sms.length ? `SOS inviato a ${tot} ${tot === 1 ? 'persona' : 'persone'}` : 'Premi Invia in Messaggi per avvisare i contatti');
      tab('home');
    } catch (e) {
      end(); console.warn(e);
      if (silent) return;
      dialog({ title: 'Invio non riuscito', text: errMsg(e) + ' Se sei in pericolo chiama subito il 112.', ok: 'Chiama 112', cancel: 'Chiudi' }).then(ok => ok && (location.href = 'tel:112'));
    }
  }

  // registra da solo 30 secondi di audio dopo l'SOS e lo allega come vocale (se attivato nelle impostazioni)
  async function autoAudio(sosId) {
    let rec; try { rec = await native.startRecording(); } catch { return; }
    toast('Registro 30 secondi di audio per la tua cerchia');
    await wait(30000);
    const out = await rec.stop().catch(() => null);
    if (!out?.blob?.size || voice.sentFor === sosId) return;
    const path = `sos/${st.uid}/${sosId}/voice.${out.ext}`;
    try { await api.uploadAudio(path, out.blob, out.mime); await api.call('attachSosAudio', { sosId, path }); voice.sentFor = sosId; if (st.sosMine) rActive(); toast('Audio inviato alla cerchia'); }
    catch (e) { console.warn('audio automatico', e); }
  }

  // prova dell'SOS: stessa animazione, ma non parte niente
  async function simulateSos() {
    if (sending) return;
    $('#st2').hidden = false; $('#st5').hidden = !smsOn().length; STEPS.forEach(n => stp(n, ''));
    const ov = $('#ov-send'); ov.classList.add('on', 'demo'); etaStart(false); $('#send-cancel').hidden = false; $('#send-cancel').onclick = () => { etaStop(); ov.classList.remove('on', 'demo'); };
    const seq = [1, 2, 3, 4].concat(smsOn().length ? [5] : []);
    for (const n of seq) { if (!ov.classList.contains('on')) return; stp(n, 'run'); await wait(700); stp(n, 'done'); await wait(250); }
    await wait(900); etaStop(); ov.classList.remove('on', 'demo');
    dialog({ title: 'Era solo una prova', text: 'Non è stato inviato niente a nessuno. Quando serve davvero tieni premuto il tasto SOS per 1,5 secondi, oppure usa il widget o la scorciatoia.', ok: 'Ho capito', cancel: 'Chiudi' });
  }

  /* ================= SOS attivo (mio) ================= */
  let activeTimer;
  const mmss = ms => { const t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const mm2 = ms => mmss(ms).padStart(5, '0');
  const uidName = uid => { const l = st.links.find(x => x.other === uid); if (l) return l.otherName; for (const g of st.groups) { const m = (g.members || []).find(x => x.uid === uid); if (m) return m.name; } return ''; };
  function rActive() {
    const s = st.sosMine; if (!s) return;
    const n = s.recipients.length + smsOn().length, ackNames = Object.entries(s.acks || {});
    const liveOn = live.sosId === s.id && live.until > Date.now();
    $('#a-title').innerHTML = ackNames.length ? `${ackNames.length === 1 ? 'Aiuto in arrivo.' : 'Stanno arrivando.'}<br>Resta dove sei.` : 'Avviso inviato.<br>Resta al sicuro.';
    const sub = () => [`${n} ${n === 1 ? (G() === GG.m ? 'persona avvisata' : 'persona avvisata') : 'persone avvisate'}`, ackNames.length ? `${ackNames.length} ${ackNames.length === 1 ? 'ha visto' : 'hanno visto'}` : '',
      liveOn ? 'posizione live attiva' : s.lat != null ? 'posizione inviata' : 'GPS in attesa'].filter(Boolean).join(' · ');
    $('#a-since').textContent = sub();
    $('#a-timer').textContent = mm2(Date.now() - s.at);
    const me = s.lat != null ? s : st.myPos, pos = uid => (st.circlePos || []).find(f => f.uid === uid);
    $('#a-resp').innerHTML = ackNames.map(([auid, nm]) => { const f = pos(auid), first = esc(String(nm).split(' ')[0]);
      return `<div class="act4-resp">${AV(nm, null, '', auid)}<div class="fl"><b>${first} sta arrivando</b><span>${f && me ? 'a ' + dist(km(me, f)) + ' · ' : ''}ha visto il tuo SOS</span></div><span class="act4-tag">In arrivo</span></div>`; }).join('');
    $('#a-live').innerHTML = '';
    $('#a-info').innerHTML = smsOn().length ? `<div class="v4-card"><div class="v4-row"><i class="sq green">${I('sms')}</i><div class="fl"><b>${smsOn().length} ${smsOn().length === 1 ? 'contatto' : 'contatti'} via SMS</b><span>Senza app · posizione e link alle foto</span></div></div>
        <div class="act4-smsb"><button class="v4-btn ghost sm" data-a="sms-resend">${I('sms')}Rimanda SMS</button>${lastSms.imgs.length ? `<button class="v4-btn ghost sm" data-a="sms-photos">${I('camera')}Invia le foto</button>` : ''}</div></div>` : '';
    rCirclePos();
    rVoice(s); centrale?.renderActive();
    clearInterval(activeTimer); activeTimer = setInterval(() => {
      if (!st.sosMine) return clearInterval(activeTimer);
      const tm = $('#a-timer'); if (tm) tm.textContent = mm2(Date.now() - st.sosMine.at);
    }, 1000);
  }
  /* ---------- 3.3: durante il mio SOS, dove sono le persone della cerchia ---------- */
  let circleTimer = null;
  async function pollCirclePos() {
    const s = st.sosMine; if (!s) { st.circlePos = []; clearInterval(circleTimer); circleTimer = null; return; }
    try { st.circlePos = await api.sosPositions?.(s.id) || []; } catch (e) { if (e?.code !== 'v33-setup') console.warn('posizioni cerchia', e); st.circlePos = []; }
    rCirclePos(); rMap();
  }
  function watchCirclePos() {
    if (st.sosMine && !circleTimer) { pollCirclePos(); circleTimer = setInterval(pollCirclePos, 15000); }
    if (!st.sosMine && circleTimer) { clearInterval(circleTimer); circleTimer = null; st.circlePos = []; }
  }
  function rCirclePos() {
    const box = $('#a-circle'); if (!box) return;
    const s = st.sosMine, list = (st.circlePos || []).slice(), me = s?.lat != null ? s : st.myPos;
    if (me) list.sort((a, b) => km(me, a) - km(me, b));
    box.hidden = !s;
    if (!s) return;
    const acked = s.acks || {};
    const waiting = (s.recipients || []).filter(u => !list.some(f => f.uid === u) && !acked[u]).map(u => ({ uid: u, name: uidName(u) })).filter(x => x.name);
    const rows = list.map(f => `<div class="v4-row">${AV(f.name, null, '', f.uid)}<div class="fl"><b>${esc(f.name)}</b><span>${me ? 'a ' + dist(km(me, f)) + ' · ' : ''}${ageTxt(f.at)}</span></div>
        <button class="act4-go" data-a="map-nav" data-id="f-${esc(f.uid)}">${I('locate')}Percorso</button></div>`)
      .concat(waiting.slice(0, 6).map(x => `<div class="v4-row">${AV(x.name, null, '', x.uid)}<div class="fl"><b>${esc(x.name)}</b><span>in attesa che apra Vicina</span></div></div>`));
    box.innerHTML = rows.length ? `<h2 class="v4-h2">La tua cerchia adesso</h2><div class="v4-card">${rows.join('')}</div>` : '';
  }
  // «Sono al sicuro»: tieni premuto 1 secondo (un tocco breve chiede conferma)
  (() => {
    const b = $('#a-safe'); if (!b) return;
    let t0 = 0, raf = 0, done = false;
    const fill = b.querySelector('.act4-fill');
    const stop = () => { cancelAnimationFrame(raf); raf = 0; b.classList.remove('hold'); fill.style.transform = 'scaleX(0)'; };
    b.addEventListener('pointerdown', e => {
      if (!st.sosMine) return; e.preventDefault(); done = false; t0 = performance.now(); b.classList.add('hold'); native.haptic('light');
      const step = () => { const k = Math.min(1, (performance.now() - t0) / 1000); fill.style.transform = `scaleX(${k})`;
        if (k >= 1) { done = true; stop(); native.haptic('medium'); markSafe(b, true); return; } raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(v => b.addEventListener(v, () => { if (!raf) return; const short = performance.now() - t0 < 300; stop(); if (short && !done && v === 'pointerup') markSafe(b); }));
    b.addEventListener('contextmenu', e => e.preventDefault());
  })();
  // chi RICEVE un SOS attivo manda la sua posizione (solo con l'app aperta e se l'opzione è attiva)
  let shareBusy = false, shareKey = '';
  async function shareMyPosForSos() {
    if (shareBusy || !st.uid || prefs.shareSosPos === false || !api.shareSosPos || document.hidden) return;
    const live = st.sosIn.filter(s => s.active !== false && s.from !== st.uid && Date.now() - s.at < 6 * 36e5);
    if (!live.length) return;
    shareBusy = true;
    try {
      const p = await refreshMyPos(true); if (!p) return;
      for (const s of live) await api.shareSosPos(s.id, p).catch(e => e?.code !== 'v33-setup' && console.warn('condivido posizione', e));
    } finally { shareBusy = false; }
  }
  setInterval(shareMyPosForSos, 20000);
  async function markSafe(btn, held) {
    if (!held && !(await dialog({ title: 'Sei al sicuro?', text: 'Avviseremo la tua cerchia che stai bene e chiuderemo l\'SOS.', ok: 'Sì, sto bene', cancel: 'Non ancora' }))) return;
    await busy(btn, async () => {
      try { await api.call('resolveSos', { sosId: st.sosMine.id }); if (voice.rec) { try { voice.rec.cancel(); } catch {} voice.rec = null; clearInterval(voice.timer); } stopLive(false); st.sosMine = null; watchCirclePos(); native.haptic('medium'); toast('Bene così. Abbiamo avvisato tutti.'); tab('home', 'in-f'); }
      catch (e) { toast(errMsg(e)); }
    });
  }

  /* ----- posizione live: resta attiva finché non tocchi "Sono al sicuro" ----- */
  const liveAge = s => { const t = live.lastOk || s?.locAt; if (!t) return 'in attesa del GPS'; const a = Math.max(0, Math.round((Date.now() - t) / 1000)); return 'aggiornata ' + (a < 60 ? a + ' s fa' : Math.round(a / 60) + ' min fa'); };
  const live = { sosId: null, until: 0, stop: null, last: 0, lastOk: 0, timer: null };
  async function startLive(sosId, until) {
    if (live.sosId === sosId && live.stop) return;
    stopLive(false);
    Object.assign(live, { sosId, until, last: 0 });
    try {
      live.stop = await native.watchLive(async pos => {
        if (live.sosId !== sosId) return;
        if (Date.now() - live.last < 10000) return;       // al massimo un aggiornamento ogni 10 secondi
        live.last = Date.now(); live.pending = pos;
        try {
          const r = await api.call('updateSosLocation', { sosId, lat: pos.lat, lng: pos.lng, acc: pos.acc });
          if (r && r.live === false) return stopLive(false);   // l'SOS è stato chiuso
          live.lastOk = Date.now(); live.pending = null;
        } catch (e) { console.warn('live (riprovo al prossimo punto)', e); live.last = 0; }
      });
    } catch (e) { console.warn('watchLive', e); }
    // se il GPS resta fermo (persona immobile) rimanda comunque la posizione ogni minuto: la cerchia vede che è ancora attiva
    clearInterval(live.timer); live.timer = setInterval(async () => {
      if (live.sosId !== sosId || Date.now() - live.lastOk < 55000) return;
      const pos = live.pending || await native.getPos({ precise: true }); if (!pos || live.sosId !== sosId) return;
      try { const r = await api.call('updateSosLocation', { sosId, lat: pos.lat, lng: pos.lng, acc: pos.acc }); if (r && r.live === false) return stopLive(false); live.lastOk = Date.now(); live.pending = null; } catch {}
    }, 30000);
    rActive();
  }
  function stopLive(tellServer) {
    const id = live.sosId;
    try { live.stop?.(); } catch {}
    clearInterval(live.timer);
    Object.assign(live, { sosId: null, until: 0, stop: null, timer: null, lastOk: 0, pending: null });
    if (tellServer && id) api.call('stopSosLive', { sosId: id }).catch(() => {});
    if (st.sosMine) rActive();
  }

  /* ----- messaggio vocale facoltativo dopo l'SOS: Registra → Invia (o Annulla). Lo sente tutta la cerchia. ----- */
  const voice = { rec: null, t0: 0, timer: null, sentFor: null, busy: false, up: false };
  function rVoice(s = st.sosMine) {
    const v = $('#a-voice'); if (!v || !s) return;
    const sent = s.audio || voice.sentFor === s.id;
    const state = sent ? 'sent' : voice.up ? 'up' : voice.rec ? 'rec' : 'idle';
    v.hidden = state === 'idle';
    const vt = $('#a-vtile'); if (vt) vt.classList.toggle('on', state === 'rec');
    if (v.hidden) { v.dataset.state = 'idle'; return; }
    if (v.dataset.state === state && state !== 'sent') return;
    if (state === 'sent' && v.dataset.state === 'sent' && v.dataset.p === (s.audio || '')) return;
    v.dataset.state = state; v.dataset.p = s.audio || '';
    v.className = 'vcard ' + state;
    v.innerHTML = state === 'idle'
      ? `<i class="ic-dot amber">${I('mic')}</i><div class="fl"><b>Vuoi lasciare un vocale?</b><span>Facoltativo · lo sente tutta la tua cerchia</span></div><div class="vacts"><button class="vbtn" data-a="voice-start">${I('mic')}Registra un vocale</button></div>`
      : state === 'rec'
      ? `<i class="rec-dot"></i><div class="fl"><b>Sto registrando…</b><span id="v-time">0:00 · massimo 1:00</span></div><div class="vacts"><button class="vbtn ghost" data-a="voice-cancel">Annulla</button><button class="vbtn" data-a="voice-send">${I('send')}Invia a tutti</button></div>`
      : state === 'up'
      ? `<i class="ic-dot amber">${I('mic')}</i><div class="fl"><b>Invio del vocale…</b><span>Non chiudere l'app</span></div>`
      : `<i class="ic-dot green">${I('check')}</i><div class="fl"><b>Vocale inviato a tutta la cerchia</b>${s.audio ? `<audio controls preload="none" data-p="${esc(s.audio)}"></audio>` : '<span>In caricamento…</span>'}</div>`;
    if (state === 'sent') hydrate(v);
  }
  async function voiceStart() {
    if (voice.rec || voice.busy || !st.sosMine) return;
    if (st.sosMine.audio || voice.sentFor === st.sosMine.id) return toast('Il messaggio vocale è già stato inviato');
    voice.busy = true;
    centrale?.suspend(true);
    try { voice.rec = await native.startRecording(); }
    catch (e) { voice.busy = false; centrale?.suspend(false); if (e?.code === 'mic-blocked') return micBlocked(); return toast('Serve il permesso del microfono per il vocale'); }
    voice.busy = false; voice.t0 = Date.now(); native.haptic('medium'); rVoice();
    clearInterval(voice.timer); voice.timer = setInterval(() => {
      const ms = Date.now() - voice.t0, el = $('#v-time');
      if (el) el.textContent = mmss(ms) + ' · massimo 1:00';
      if (ms >= 60000) voiceSend();
    }, 250);
  }
  function voiceCancel() {
    if (!voice.rec) return;
    try { voice.rec.cancel ? voice.rec.cancel() : voice.rec.stop(); } catch {}
    voice.rec = null; clearInterval(voice.timer); rVoice(); toast('Vocale annullato'); centrale?.suspend(false);
  }
  async function voiceSend() {
    if (!voice.rec) return;
    const rec = voice.rec, sosId = st.sosMine?.id; voice.rec = null; clearInterval(voice.timer);
    const out = await rec.stop(); centrale?.suspend(false);
    if (!out || out.ms < 900 || !out.blob.size) { rVoice(); return toast('Vocale troppo corto: riprova parlando un po\' di più'); }
    voice.up = true; rVoice();
    const path = `sos/${st.uid}/${sosId}/voice.${out.ext}`;
    try {
      await api.uploadAudio(path, out.blob, out.mime);
      await api.call('attachSosAudio', { sosId, path });
      voice.sentFor = sosId; native.haptic('light'); toast('Messaggio vocale inviato a tutta la cerchia');
    } catch (e) { console.warn('vocale', e); toast('Vocale non inviato: ' + errMsg(e)); }
    voice.up = false; rVoice();
  }

  /* ================= SOS in arrivo ================= */
  const photoCache = {};
  async function hydrate(root) {
    for (const au of root.querySelectorAll('audio[data-p]')) {
      const p = au.dataset.p;
      try { photoCache[p] = photoCache[p] || await api.photoUrl(p); au.src = photoCache[p]; au.removeAttribute('data-p'); } catch { au.replaceWith(Object.assign(document.createElement('p'), { className: 'note', textContent: 'Vocale non disponibile' })); }
    }
    for (const im of root.querySelectorAll('img[data-p]')) {
      const p = im.dataset.p;
      try { photoCache[p] = photoCache[p] || await api.photoUrl(p); im.src = photoCache[p]; im.removeAttribute('data-p'); }
      catch { im.parentElement.innerHTML = I('camera') + 'Non disponibile'; }
    }
  }
  const photoGrid = photos => `<div class="photos">${['back', 'front'].map(k => {
    const p = (photos || []).find(x => x.endsWith('/' + k + '.jpg'));
    return `<div class="ph">${p ? `<img alt="Foto ${k === 'back' ? 'posteriore' : 'frontale'}" data-p="${esc(p)}">` : I('camera') + (k === 'back' ? 'Posteriore…' : 'Frontale…')}</div>`;
  }).join('')}</div>`;
  function checkIncoming() {
    const s = st.sosIn.filter(x => !st.dismissed.has(x.id) && !(x.acks || {})[st.uid]).sort((a, b) => b.at - a.at)[0];
    if (!s) { if (st.shownIn && !st.sosIn.some(x => x.id === st.shownIn)) closeIncoming(); return; }
    showIncoming(s);
  }
  let inTimer;
  const liveInfo = s => {
    const on = s.liveUntil && s.liveUntil > Date.now() && s.active !== false;
    const age = s.locAt ? Math.max(0, Math.round((Date.now() - s.locAt) / 1000)) : null;
    return on ? `<span class="live-badge"><i class="dot"></i>LIVE</span> aggiornata ${age == null ? '' : age < 60 ? age + ' s fa' : Math.round(age / 60) + ' min fa'}`
      : s.acc ? 'Precisione ± ' + Math.round(s.acc) + ' m' : 'Ultima posizione inviata';
  };
  function showIncoming(s) {
    lock?.incoming(s.fromName);
    intro.done(true);
    const first = st.shownIn !== s.id; st.shownIn = s.id;
    const ov = $('#ov-in');
    if (first || !ov.classList.contains('on')) {
      ov.innerHTML = `<div class="topbar" style="justify-content:flex-end"><button class="iconbtn" data-a="in-close" aria-label="Chiudi">${I('x')}</button></div>
      <div class="sc">
        <div class="in-head"><div class="beacon${avUrl(s.from) ? ' ph' : ''}"><i></i><i></i>${avUrl(s.from) ? `<img src="${esc(avUrl(s.from))}" alt="" onerror="this.parentElement.classList.remove('ph');this.remove()">` : ''}${I('alert')}</div><h1>${esc(s.fromName)}<br>ha bisogno di aiuto</h1><p id="in-when"></p></div>
        <div class="in-body">
          <div id="in-map"></div>
          <div id="in-audio"></div>
          <div id="in-photos"></div>
          <div id="in-centrale" class="cx-in"></div>
        </div>
      </div>
      <div class="foot">
        ${s.fromPhone ? `<a class="btn red" href="tel:${esc(s.fromPhone.replace(/[^\d+]/g, ''))}">${I('phone')}Chiama ${esc(s.fromName.split(' ')[0])}</a>` : ''}
        <button class="btn" data-a="in-ack" data-id="${s.id}">Ho visto, me ne occupo</button>
        <div class="row2"><a class="btn ghost" href="tel:112">${I('phone')}112</a><button class="btn ghost" data-a="in-chat" data-id="${s.id}">${I('chat')}Chat</button></div>
      </div>`;
      ov.classList.add('on');
      centrale?.openRx(s);
      if (first) native.vibrate([400, 200, 400, 200, 400]);
    }
    updIncoming(s);
    clearInterval(inTimer); inTimer = setInterval(() => { const x = st.sosIn.find(y => y.id === st.shownIn); if (x && $('#ov-in').classList.contains('on')) updIncoming(x); else clearInterval(inTimer); }, 5000);
  }
  function updIncoming(s) {
    $('#in-when') && ($('#in-when').textContent = `SOS inviato ${ago(s.at)} · ${hhmm(s.at)}`);
    const map = $('#in-map'); if (!map) return;
    map.innerHTML = s.lat != null
      ? `<button class="maplink" data-a="map-focus" data-id="${s.id}">${I('pin')}<div class="fl"><b>Vedi sulla mappa</b><span>${liveInfo(s)}</span></div>${I('chev', 'chev')}</button>
         <button class="btn ghost navbtn" data-a="map-nav" data-id="${s.id}">${I('send')}Raggiungi con ${native.platform === 'ios' ? 'Apple Mappe' : 'Google Maps'}</button>`
      : `<div class="maplink off">${I('pin')}<div class="fl"><b>Posizione non disponibile</b><span>Prova a chiamare</span></div></div>`;
    const au = $('#in-audio');
    if (s.audio && au.dataset.p !== s.audio) {
      au.dataset.p = s.audio;
      au.innerHTML = `<div class="voice-in">${I('mic')}<div class="fl"><b>Messaggio vocale</b><audio controls preload="auto" data-p="${esc(s.audio)}"></audio></div></div>`;
      native.vibrate(200);
    }
    const ph = $('#in-photos'), key = (s.photos || []).join('|');
    if (ph.dataset.k !== key) { ph.dataset.k = key; ph.innerHTML = photoGrid(s.photos); }
    hydrate($('#ov-in'));
  }
  // striscia in Home: SOS ricevuti ancora aperti (per tornare alla Centrale dopo aver chiuso la schermata)
  async function sheetMyProofs() {
    openSheet(`<h2>Prove dei miei SOS</h2><p class="sub">Gli SOS degli ultimi 7 giorni. Per ognuno puoi verificare la catena delle prove e creare il PDF per la denuncia.</p><div id="mp-list" class="card"><div class="row"><div class="fl"><span>Carico…</span></div></div></div>`, 'my-proofs');
    try {
      const l = await api.mySos();
      const el = $('#mp-list'); if (!el) return;
      el.innerHTML = l.length ? l.map(s => `<button class="row" data-a="cx-proof" data-id="${esc(s.id)}"><i class="ic-dot ${s.active ? 'red' : 'gray'}">${I('shield')}</i><div class="fl"><b>SOS del ${esc(new Date(s.at).toLocaleDateString(globalThis.vLoc || 'it-IT', { day: 'numeric', month: 'long' }))} alle ${hhmm(s.at)}</b><span>${s.active ? 'In corso' : 'Chiuso'} · ${s.recipients.length} ${s.recipients.length === 1 ? 'persona avvisata' : 'persone avvisate'}</span></div>${I('chev', 'chev')}</button>`).join('')
        : `<div class="row"><div class="fl"><b>Nessun SOS</b><span>Qui compariranno gli SOS che invii</span></div></div>`;
    } catch (e) { const el = $('#mp-list'); if (el) el.innerHTML = `<div class="row"><div class="fl"><span>${esc(errMsg(e))}</span></div></div>`; }
  }
  function rSosBar() {
    const el = $('#sosin-bar'); if (!el) return;
    const l = st.sosIn.filter(s => s.active !== false && s.id !== st.shownIn).sort((a, b) => b.at - a.at);
    el.hidden = !l.length;
    el.innerHTML = l.map(s => { const h = s.helpers?.[st.uid]; return `<button class="sosin-strip" data-a="cx-open" data-id="${s.id}">${AV(s.fromName, null, 'sm', s.from)}<div class="fl"><b>${esc(s.fromName.split(' ')[0])} ha chiesto aiuto</b><span>${h?.role === 'coming' ? 'Stai arrivando · ' : ''}SOS ${ago(s.at)} · apri la Centrale</span></div><span class="pill">Apri</span></button>`; }).join('');
  }
  function closeIncoming() { $('#ov-in').classList.remove('on'); st.shownIn = null; clearInterval(inTimer); centrale?.closeRx(false); rSosBar(); setTimeout(() => appello?.checkIncoming(), 400); }

  /* ================= mappa (posizione live di chi chiede aiuto) ================= */
  let mapApi = null, mapLoading = null, mapFailed = false, mapTimer = null, myPosAt = 0;
  const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lng - a.lng);
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const dist = k => k < 1 ? Math.round(k * 1000 / 10) * 10 + ' m' : k.toFixed(k < 10 ? 1 : 0).replace('.', ',') + ' km';
  const ageTxt = t => { if (!t) return ''; const a = Math.max(0, Math.round((Date.now() - t) / 1000)); return a < 60 ? a + ' s fa' : a < 3600 ? Math.round(a / 60) + ' min fa' : Math.floor(a / 3600) + ' h fa'; };
  function mapPeople() {
    const out = st.sosIn.filter(s => s.lat != null && s.lng != null).map(s => ({
      id: s.id, name: s.fromName, ini: initials(s.fromName), lat: s.lat, lng: s.lng, acc: s.acc, track: s.track || [], audio: s.audio, phone: s.fromPhone,
      locAt: s.locAt || s.at, at: s.at, live: s.active !== false, stale: Date.now() - (s.locAt || s.at) > 3 * 60e3, label: s.fromName.split(' ')[0], chats: s.chats, src: s, img: avUrl(s.from)
    }));
    const m = st.sosMine;
    if (centrale) out.push(...centrale.helperPins());
    // 3.3: durante il MIO SOS vedo dove sono le persone della cerchia (solo finché l'SOS è attivo)
    if (m) for (const f of st.circlePos || []) out.push({ id: 'f-' + f.uid, uid: f.uid, name: f.name, ini: initials(f.name), lat: f.lat, lng: f.lng, acc: f.acc, track: [], locAt: f.at, at: f.at, live: true, friend: true, cls: 'friend', stale: Date.now() - f.at > 3 * 60e3, label: f.name.split(' ')[0], img: avUrl(f.uid) });
    if (m && m.lat != null) out.push({ id: m.id, name: 'Tu', ini: 'TU', lat: m.lat, lng: m.lng, acc: m.acc, track: m.track || [], audio: m.audio, locAt: m.locAt || m.at, at: m.at, live: true, mine: true, label: 'Il tuo SOS', img: avUrl(st.uid) });
    out.forEach(p => { if (p.friend) { p.bg = col(p.name); p.ink = INK[p.bg]; } });
    if (st.myPos) out.forEach(p => { if (!p.mine && p.label && p.lat != null) p.label += ' · ' + dist(km(st.myPos, p)); });
    return out;
  }
  async function refreshMyPos(force) {
    if (!force && Date.now() - myPosAt < 30000) return st.myPos;
    myPosAt = Date.now();
    const p = await native.getPos().catch(() => null);
    if (p) { st.myPos = p; ls.set('lastPos', JSON.stringify({ lat: p.lat, lng: p.lng })); rMap(); if (curScreen === 's-home') homeMap(); if (homeApi) { homeApi.setData({ me: p, people: mapPeople() }); homeApi.center(p.lat, p.lng); } }
    return p;
  }
  async function openMapTab() {
    rMap();
    refreshMyPos();
    clearInterval(mapTimer); mapTimer = setInterval(() => { if (curScreen !== 's-map') return clearInterval(mapTimer); rMapList(); refreshMyPos(); }, 10000);
    if (mapApi) { setTimeout(() => mapApi.resize(), 60); mapSafe(); return; }
    if (mapLoading || mapFailed) return;
    const msg = $('#map-msg'); msg.hidden = false; msg.innerHTML = '<span class="typing"><i></i><i></i><i></i></span> Carico la mappa…';
    mapLoading = import('./map.js').then(m => m.createMap($('#map'), { onPick: id => { const c = document.querySelector(`.map-card[data-id="${id}"]`); c?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); c?.classList.add('hl'); setTimeout(() => c?.classList.remove('hl'), 1200); } }))
      .then(api_ => { mapApi = api_; msg.hidden = true; rMap(); if (pendingFocus) { mapApi.focus(...pendingFocus); pendingFocus = null; } mapSafe(safeFly); safeFly = false; })
      .catch(e => { console.warn('mappa', e); mapFailed = true; msg.hidden = false; msg.innerHTML = `${esc(e?.message || 'Mappa non disponibile.')} Puoi comunque usare «Raggiungi» qui sotto. <button class="chip" data-a="map-retry">Riprova</button>`; })
      .finally(() => { mapLoading = null; });
  }
  function closeMapTab() { clearInterval(mapTimer); }
  // luoghi sicuri come punti sulla mappa (si accendono col pulsante con lo scudo o da «Luoghi sicuri»)
  let safeBusy = false, safeFly = false;
  // acceso di serie: si spegne col pulsante con lo scudo
  const safeOn = () => prefs.mapSafe !== false;
  async function mapSafe(fly) {
    const b = $('#map-safe-btn'); if (b) { b.classList.toggle('on', safeOn()); b.setAttribute('aria-pressed', safeOn()); }
    if (!mapApi) return;
    if (!safeOn()) { mapApi.setSafe([]); return; }
    if (safeBusy) return; safeBusy = true;
    try {
      // la mia posizione; se il GPS non risponde, il centro della mappa (così i luoghi compaiono comunque)
      const me = st.myPos || await refreshMyPos(true), at = me || mapApi.getCenter();
      if (fly) { if (me) mapApi.zoomTo(me.lat, me.lng, 14.6); toast('Cerco i luoghi sicuri intorno…'); }
      const items = await extra.safeForMap(at);
      if (!safeOn()) return;
      const q = ($('#map-q')?.value || '').trim().toLowerCase();
      const all = items.map(x => ({ ...x, dist: me ? dist(km(me, x)) : '' })), hit = q ? all.filter(x => mapMatch(x, q)) : all;
      mapApi.setSafe(hit);
      if (q) { if (hit.length) { const n = me ? hit.slice().sort((a, b) => km(me, a) - km(me, b))[0] : hit[0]; mapApi.zoomTo(n.lat, n.lng, 15.5); toast(`${hit.length} ${hit.length === 1 ? 'risultato' : 'risultati'} per «${q}»`); } else toast(`Niente per «${q}» entro 3 km`); return; }
      if (fly) toast(items.length ? `${items.length} luoghi sicuri entro 3 km: tocca un'icona per le indicazioni` : 'Nessun luogo sicuro trovato entro 3 km');
    } catch (e) { console.warn('luoghi sulla mappa', e); toast(extra.safeErr(e) + ' Riprova tra poco.'); }
    finally { safeBusy = false; }
  }
  const MAP_KW = { police: ['polizia', 'carabinieri', 'questura', 'police', 'commissariato'], hospital: ['ospedale', 'pronto soccorso', 'hospital', 'emergenza'], pharmacy: ['farmacia', 'pharmacy', 'farmaci'], defib: ['defibrillatore', 'dae', 'aed'], open: ['aperto', '24'] };
  const mapMatch = (x, q) => (x.name || '').toLowerCase().includes(q) || (MAP_KW[x.cat] || []).some(k => k.startsWith(q) || q.startsWith(k));
  setTimeout(() => {
    const q = $('#map-q'); if (!q) return;
    let tm = 0;
    q.addEventListener('input', () => { $('.m4-clear').hidden = !q.value; clearTimeout(tm); tm = setTimeout(() => { if (q.value.trim().length >= 3 || !q.value) { if (q.value && !safeOn()) { prefs.mapSafe = true; savePrefs(); } mapSafe(false); } }, 500); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(tm); if (!safeOn()) { prefs.mapSafe = true; savePrefs(); } mapSafe(false); q.blur(); } });
  });
  // mini mappa nella Home (widget): stessa mappa, ferma, solo da guardare
  let homeApi = null, homeLoading = false, homeFailAt = 0;
  const savedPos = () => { try { const p = JSON.parse(ls.get('lastPos') || 'null'); return p && isFinite(p.lat) && isFinite(p.lng) ? p : null; } catch { return null; } };
  async function homeMap() {
    const people = mapPeople(), liveN = st.sosIn.filter(s => s.lat != null).length;
    const ms = $('#mw-state'); if (ms) { ms.hidden = !liveN; ms.textContent = `${liveN} SOS in corso`; ms.classList.toggle('red', !!liveN); }
    const empty = $('#mw-empty'), et = $('#mw-empty-t'); if (!empty) return;
    const where = () => { empty.hidden = !!(st.myPos || people.length); et.textContent = 'Attiva la posizione per vederti qui'; };
    if (!st.myPos) refreshMyPos();
    if (homeApi) { homeApi.setData({ me: st.myPos || null, people }); homeApi.resize(); where(); return; }
    if (homeLoading || Date.now() - homeFailAt < 15000 || curScreen !== 's-home') return;
    homeLoading = true; empty.hidden = false; et.textContent = 'Carico la mappa…';
    try {
      const m = await import('./map.js');
      homeApi = await m.createMap($('#home-map'), { interactive: false, center: st.myPos || savedPos() });
      homeApi.setData({ me: st.myPos || null, people: mapPeople() });
      setTimeout(() => homeApi?.resize(), 300);
      where();
    } catch (e) { console.warn('mini mappa', e); homeFailAt = Date.now(); et.textContent = 'Mappa non disponibile, riprovo…'; }
    homeLoading = false;
  }
  let pendingFocus = null;
  function mapFocus(id, lat, lng) {
    const p = mapPeople().find(x => x.id === id);
    const la = p ? p.lat : lat, lo = p ? p.lng : lng;
    if (la == null || isNaN(la)) return;
    if (mapApi) mapApi.focus(p ? id : null, la, lo); else pendingFocus = [p ? id : null, la, lo];
  }
  function rMap() {
    const n = st.sosIn.filter(s => s.lat != null).length, b = $('#map-badge');
    if (b) { b.hidden = !n; b.textContent = n; }
    if (curScreen !== 's-map') return;
    if (mapApi) mapApi.setData({ me: st.myPos || null, people: mapPeople() });
    rMapList();
  }
  function rMapList() {
    const people = mapPeople(), el = $('#map-list'); if (!el) return;
    const navName = native.platform === 'ios' ? 'Apple Mappe' : 'Google Maps';
    if (!people.length) {
      el.dataset.k = '';
      el.innerHTML = `<div class="m4-card m4-empty"><div class="m4-grab"></div><div class="m4-ch"><i class="sq green">${I('shield')}</i><div class="fl"><b>Nessun SOS in corso</b><span>Se qualcuno della tua cerchia chiede aiuto, qui vedi dov'è e il percorso per raggiungerlo.</span></div></div></div>`;
      return;
    }
    const status = p => {
      const d = st.myPos && !p.mine ? 'a ' + dist(km(st.myPos, p)) + ' · ' : '';
      return p.mine ? `<span class="live-badge"><i class="dot"></i>LIVE</span> la tua cerchia vede dove sei`
        : p.stale ? `${d}ultima posizione ${ageTxt(p.locAt)}` : `<span class="live-badge"><i class="dot"></i>LIVE</span> ${d}aggiornata ${ageTxt(p.locAt)}`;
    };
    // se le persone non cambiano aggiorna solo i testi (non interrompe un vocale in ascolto)
    const key = people.map(p => [p.id, p.audio, p.phone, p.mine].join('|')).join(';');
    if (el.dataset.k === key) { people.forEach(p => { const x = el.querySelector(`.map-card[data-id="${p.id}"] .st`); if (x) x.innerHTML = status(p); }); return; }
    el.dataset.k = key;
    el.innerHTML = `<div class="m4-card"><div class="m4-grab"></div>` + people.map(p => {
      const c = p.friend ? convs().find(x => x.uid === p.uid) : null;
      const acts = p.mine ? '' : p.friend
        ? `<div class="m4-acts"><button class="m4-b red" data-a="map-nav" data-id="${p.id}">Percorso</button>${c ? `<button class="m4-b" data-a="open" data-id="${c.id}">Chat</button>` : ''}</div>`
        : `<div class="m4-acts"><button class="m4-b red" data-a="map-nav" data-id="${p.id}">Percorso</button>${p.phone ? `<a class="m4-b" href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">Chiama</a>` : ''}<button class="m4-b" data-a="in-chat" data-id="${p.id}">Chat</button></div>`;
      return `<div class="map-card${p.mine ? ' mine' : ''}" data-id="${p.id}">
        <button class="m4-ch" data-a="map-focus" data-id="${p.id}">${p.mine ? `<div class="av" style="background:var(--red)">TU</div>` : AV(p.name, null, '', p.src?.from || p.uid)}<div class="fl"><b>${p.mine ? 'Il tuo SOS' : esc(p.name)}</b><span class="st">${status(p)}</span></div></button>
        ${p.audio ? `<div class="voice-in sm">${I('mic')}<audio controls preload="none" data-p="${esc(p.audio)}"></audio></div>` : ''}${acts}</div>`;
    }).join('') + `</div>`;
    hydrate(el);
  }

  /* ================= chat ================= */
  function rBadge() {
    const n = convs().reduce((a, c) => a + unread(c.id), 0) + st.sosIn.filter(s => !(s.acks || {})[st.uid]).length;
    const b = $('#badge'); b.hidden = !n; b.textContent = n > 9 ? '9+' : n; if (glass.supported) syncGlass();
    const hb = $('#h-badge'); if (hb) { hb.hidden = !n; hb.textContent = n > 9 ? '9+' : n; }
  }
  const preview = m => !m ? '' : m.type === 'image' ? `${m.from === st.uid ? 'Tu: ' : ''}📷 Foto` : m.type === 'file' && /^app:/.test(m.file || '') ? '📲 Invito a Vicina Extra' : m.type === 'file' ? `📎 <span translate="no">${esc(m.fileName || 'File')}</span>` : m.type === 'voice' ? `🎤 Messaggio vocale · ${mmss((m.dur || 0) * 1000)}` : m.type === 'loc' ? '📍 Posizione' : m.type === 'sos' ? `<span class="tag red">SOS</span> ${m.from === st.uid ? 'Inviato da te' : esc(m.fromName)}` : m.type === 'safe' ? `<span class="tag green">OK</span> ${esc(m.fromName)} è al sicuro` : `<span class="raw" translate="no">${esc(m.text)}</span>`;
  // «Avvisi» non è più una scheda: conversazioni e SOS in arrivo stanno nella Cerchia
  function rChats() { if (curScreen === 's-circle') rCircle(); }
  const nameIn = (cid, uid) => st.groups.find(g => g.id === cid)?.members.find(m => m.uid === uid)?.name || '';
  // spunte: una = inviato, due verdi = letto
  const TICK1 = '<svg viewBox="0 0 16 12"><path d="M1.5 6.5l3.2 3.2L11 3"/></svg>', TICK2 = '<svg viewBox="0 0 20 12"><path d="M1.5 6.5l3.2 3.2L11 3"/><path d="M8 9.2l.5.5L15 3"/></svg>';
  const readers = (cid, at) => Object.entries(cl.reads).filter(([u, t]) => u !== st.uid && t >= at).length;
  const others = cid => { const g = st.groups.find(x => x.id === cid); return g ? Math.max(1, g.members.filter(m => m.uid !== st.uid).length) : 1; };
  const isRead = (cid, m) => readers(cid, m.at) >= others(cid);
  function msgHtml(cid, m, cls = '') {
    const mine = m.from === st.uid;
    const tick = mine && m.type !== 'sos' && m.type !== 'safe' ? `<span class="tick ${isRead(cid, m) ? 'r' : ''}" data-at="${m.at}">${isRead(cid, m) ? TICK2 : TICK1}</span>` : '';
    const t = `<div class="t">${hhmm(m.at)}${tick}</div>`;
    if (m.type === 'sos') {
      const sosLive = st.sosIn.find(s => s.id === m.sosId) || (st.sosMine?.id === m.sosId ? st.sosMine : null);
      const photos = sosLive?.photos || m.photos, audio = sosLive?.audio || m.audio;
      return `<div class="msg sos ${mine ? 'mine' : ''} ${cls}"><div class="sosh">${I('alert')}SOS ${mine ? 'inviato da te' : 'da ' + esc(m.fromName)}</div>Ho bisogno di aiuto e non riesco a scrivere. Ecco dove sono e cosa ho intorno. Chiamami o raggiungimi.${audio ? `<div class="voice-in sm">${I('mic')}<audio controls preload="none" data-p="${esc(audio)}"></audio></div>` : ''}${photoGrid(photos)}${m.lat != null ? `<button class="maplink" data-a="map-focus" data-id="${m.sosId}" data-lat="${m.lat}" data-lng="${m.lng}">${I('pin')}<div class="fl"><b>Vedi sulla mappa</b></div></button>` : `<p class="note">Posizione non disponibile</p>`}${t}</div>`;
    }
    if (m.type === 'safe') return `<div class="msg safe ${cls}">${I('check')} <b>${mine ? 'Hai' : esc(m.fromName) + ' ha'}</b> chiuso l'SOS: ${mine ? 'sei' : 'è'} al sicuro. ${hhmm(m.at)}</div>`;
    const who = !mine && cid && st.groups.some(g => g.id === cid) ? `<span class="who">${esc(nameIn(cid, m.from) || 'Ex membro')}</span>` : '';
    const tk = mine ? `<span class="tick ${isRead(cid, m) ? 'r' : ''}" data-at="${m.at}">${isRead(cid, m) ? TICK2 : TICK1}</span>` : '';
    const tt = `<div class="t">${hhmm(m.at)}${tk}</div>`;
    const cap = m.text ? `<span class="raw cap" translate="no">${esc(m.text)}</span>` : '';
    if (m.type === 'image') return `<div class="msg media ${mine ? '' : 'in'} ${cls}">${who}<button class="mimg" data-a="img-open" data-f="${esc(m.file)}" aria-label="Apri la foto"><img data-f="${esc(m.file)}" alt=""></button>${cap}${tt}</div>`;
    // invito a un'app (mandato da Vicina Extra): card con il tasto Installa
    if (m.type === 'file' && /^app:/.test(m.file || '')) {
      return `<div class="msg ${mine ? '' : 'in'} ${cls}">${who}<div class="mapp"><i class="ma-ic">${I('heart')}</i><span class="fl"><b>Vicina Extra</b><span>Servizi sociali, aiuti e diritti</span></span></div>${cap}${mine ? '' : `<button class="btn ma-go" data-a="app-install">${I('share')}Installa</button>`}${tt}</div>`;
    }
    if (m.type === 'file') {
      const ext = (String(m.fileName).match(/\.([a-z0-9]{1,5})$/i)?.[1] || 'file').toUpperCase().slice(0, 4);
      return `<div class="msg ${mine ? '' : 'in'} ${cls}">${who}<button class="mfile" data-a="file-open" data-f="${esc(m.file)}" data-n="${esc(m.fileName)}"><i class="mf-ic">${esc(ext)}</i><span class="fl"><b translate="no">${esc(m.fileName || 'File')}</b><span>${fsize(m.fileSize)}</span></span></button>${cap}${tt}</div>`;
    }
    if (m.type === 'voice') return `<div class="msg ${mine ? '' : 'in'} ${cls}">${who}<div class="vn" data-f="${esc(m.file)}" data-d="${m.dur || 0}"><button class="vn-play" data-a="vn-play" aria-label="Riproduci il messaggio vocale">${I('play')}</button><span class="vn-bars">${vnBars(m.id)}</span><span class="vn-t">${mmss((m.dur || 0) * 1000)}</span></div>${tt}</div>`;
    if (m.type === 'loc') return `<div class="msg ${mine ? '' : 'in'} ${cls}">${who}<button class="mloc" data-a="loc-open" data-lat="${m.lat}" data-lng="${m.lng}"><i class="ml-pin">${I('pin')}</i><span class="fl"><b>Posizione</b><span>${Number(m.lat).toFixed(4)}, ${Number(m.lng).toFixed(4)}</span></span>${I('chev', 'chev')}</button>${tt}</div>`;
    return `<div class="msg ${mine ? '' : 'in'} ${cls}">${who}<span class="raw" translate="no">${esc(m.text)}</span>${t}</div>`;
  }
  /* chat dal vivo: chi scrive (con anteprima), chi è online, letture */
  const cl = { h: null, id: null, typing: {}, reads: {}, online: [], sentAt: 0, readSent: 0, count: 0, tmr: null };
  function closeLive() {
    try { cl.h?.typing(''); cl.h?.close(); } catch {}
    clearInterval(cl.tmr); Object.assign(cl, { h: null, id: null, typing: {}, online: [], count: 0 });
  }
  function openLive(id) {
    closeLive();
    cl.id = id;
    try { cl.reads = JSON.parse(ls.get('reads:' + id) || '{}'); } catch { cl.reads = {}; }
    api.getReads?.(id).then(r => { if (cl.id !== id) return; for (const u in r) cl.reads[u] = Math.max(cl.reads[u] || 0, r[u]); saveReads(); updTicks(); }).catch(() => {});
    if (!api.chatLive) return;
    cl.h = api.chatLive(id, { uid: st.uid, name: st.p?.name || '' }, {
      typing: p => { if (cl.id !== id) return; if (p.text) cl.typing[p.uid] = { name: p.name, text: p.text.trim(), at: Date.now() }; else delete cl.typing[p.uid]; rTyping(); rTSub(); },
      read: p => { if (cl.id !== id) return; cl.reads[p.uid] = Math.max(cl.reads[p.uid] || 0, p.at || Date.now()); saveReads(); updTicks(); },
      presence: l => { if (cl.id !== id) return; cl.online = l; rTSub(); }
    });
    cl.tmr = setInterval(() => {   // chi ha smesso di scrivere da 6 s sparisce
      let ch = false; for (const u in cl.typing) if (Date.now() - cl.typing[u].at > 6000) { delete cl.typing[u]; ch = true; }
      if (ch) { rTyping(); rTSub(); }
    }, 1500);
  }
  const saveReads = () => { if (cl.id) ls.set('reads:' + cl.id, JSON.stringify(cl.reads)); };
  function updTicks() {
    const box = $('#msgs'); if (!box) return;
    box.querySelectorAll('.tick').forEach(e => { const r = isRead(cl.id, { at: Number(e.dataset.at) }); if (r !== e.classList.contains('r')) { e.classList.toggle('r', r); e.innerHTML = r ? TICK2 : TICK1; e.classList.add('pop'); } });
    rSeen();
  }
  function rSeen() {   // «Letto alle 09:31» sotto il tuo ultimo messaggio
    const box = $('#msgs'); if (!box) return; box.querySelector('.seen')?.remove();
    const l = st.threads[cl.id] || [], last = l[l.length - 1];
    if (!last || last.from !== st.uid || ['sos', 'safe'].includes(last.type)) return;
    const g = st.groups.find(x => x.id === cl.id), n = readers(cl.id, last.at);
    const txt = g ? (n ? `Letto da ${n} su ${others(cl.id)}` : 'Inviato') : (n ? `Letto alle ${hhmm(Math.max(...Object.entries(cl.reads).filter(([u]) => u !== st.uid).map(([, t]) => t)))}` : 'Inviato');
    const e = document.createElement('div'); e.className = 'seen' + (n ? ' r' : ''); e.textContent = txt;
    const ty = box.querySelector('#typing-b'); ty ? box.insertBefore(e, ty) : box.appendChild(e);
  }
  function rTyping() {
    const box = $('#msgs'); if (!box) return;
    const ws = Object.values(cl.typing);
    let b = box.querySelector('#typing-b');
    if (!ws.length) { if (b) { b.classList.add('out'); setTimeout(() => b.remove(), 180); } return; }
    const w = ws[ws.length - 1], g = st.groups.some(x => x.id === cl.id);
    const near = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    if (!b || b.classList.contains('out')) { b?.remove(); b = document.createElement('div'); b.id = 'typing-b'; b.className = 'msg in typing'; b.innerHTML = `<span class="who"></span><span class="tp"><span class="tp-t raw"></span><i class="caret"></i></span><span class="dots"><i></i><i></i><i></i></span>`; box.appendChild(b); }
    b.querySelector('.who').textContent = g || ws.length > 1 ? (ws.length > 1 ? ws.map(x => x.name).join(', ') : w.name) : '';
    b.querySelector('.who').hidden = !(g || ws.length > 1);
    b.querySelector('.tp-t').textContent = w.text;
    b.classList.toggle('has-t', !!w.text);
    if (near) box.scrollTop = 1e9;
  }
  function rTSub() {
    const c = convs().find(x => x.id === cl.id), el = $('#t-sub'); if (!c || !el) return;
    const ws = Object.values(cl.typing);
    el.classList.toggle('live', !!ws.length || !!cl.online.length);
    el.textContent = ws.length ? (st.groups.some(x => x.id === cl.id) ? ws.map(x => x.name).join(', ') + ' sta scrivendo…' : 'sta scrivendo…')
      : cl.online.length ? (c.k === 'g' ? cl.online.length + ' online' : 'online')
      : c.k === 'g' ? c.members.map(m => m.name.split(' ')[0]).join(', ') : c.sub;
  }
  function openThread(id) {
    const c = convs().find(x => x.id === id); if (!c) return;
    st.open = id; show('s-thread', 'in-push');
    $('#t-name').textContent = c.name;
    $('#t-av').innerHTML = AV(c.name, c.k, 'sm', c.uid);
    $('#att-menu').hidden = true; composeSync();
    const call = $('#t-call'); call.hidden = true;
    if (c.uid && api.circleProfile) api.circleProfile(c.uid).then(p => { if (st.open !== id || !p?.phone) return; call.href = 'tel:' + p.phone.replace(/[^+\d]/g, ''); call.hidden = false; }).catch(() => {});
    openLive(id); rTSub(); rThread();
  }
  /* ---------- chat: allegati, vocali e posizione (3.1) ---------- */
  const fileCache = {};
  const fileUrl = async p => (fileCache[p] = fileCache[p] || await api.fileUrl(p));
  async function hydrateFiles(root) {
    for (const im of root.querySelectorAll('img[data-f]')) {
      const p = im.dataset.f; im.removeAttribute('data-f');
      try { im.src = await fileUrl(p); } catch { im.closest('.mimg')?.classList.add('broken'); }
    }
  }
  const v31Msg = e => e?.code === 'v31-setup' ? 'Il server non è ancora aggiornato: esegui aggiornamento-3.1.sql su Supabase' : errMsg(e);
  function composeSync() { const has = !!$('#txt').value.trim(); $('#t-send').hidden = !has; $('#t-mic').hidden = has; }
  $('#txt').addEventListener('input', composeSync);
  // foto ridimensionate (lato lungo 1600 px) per non pesare sulla rete
  const shrinkImage = file => new Promise((ok, ko) => {
    const u = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : ko(new Error('Immagine non leggibile')), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(u); ko(new Error('Immagine non leggibile')); };
    img.src = u;
  });
  async function sendAttachment(file, kind) {
    const id = st.open; if (!id || !file) return;
    if (file.size > 15 * 1048576) return toast('File troppo grande (massimo 15 MB)');
    toast('Invio in corso…');
    try {
      if (kind === 'image' && /^image\//.test(file.type) && !/gif|svg/.test(file.type)) {
        const blob = await shrinkImage(file);
        await api.sendFile(id, st.uid, { type: 'image', blob, name: (file.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', size: blob.size });
      } else await api.sendFile(id, st.uid, { type: 'file', blob: file, name: file.name || 'file', mime: file.type || 'application/octet-stream', size: file.size });
      native.haptic('light');
    } catch (e) { console.warn('allegato', e); toast(v31Msg(e)); }
  }
  function pickFile(accept, kind, capture) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; if (capture) inp.setAttribute('capture', 'environment');
    inp.onchange = () => { const f = inp.files?.[0]; if (f) sendAttachment(f, kind === 'auto' ? (/^image\//.test(f.type) ? 'image' : 'file') : kind); };
    inp.click();
  }
  async function attach(k) {
    $('#att-menu').hidden = true;
    if (k === 'photo') return pickFile('image/*,video/*', 'auto');
    if (k === 'camera') return pickFile('image/*', 'image', true);
    if (k === 'file') return pickFile('*/*', 'file');
    if (k === 'walk') return tools.handle('walk', $('#att-menu'));
    if (k === 'loc') {
      try { const p = await native.getPos(); await api.sendLoc(st.open, st.uid, p.lat, p.lng); native.haptic('light'); }
      catch (e) { toast(e?.code ? v31Msg(e) : 'Posizione non disponibile: controlla il GPS'); }
    }
  }
  // vocale: tieni premuto il microfono, rilascia per inviare, trascina a sinistra per annullare
  const vn = { rec: null, t0: 0, x0: 0, timer: null, cancel: false };
  const micBtn = $('#t-mic');
  micBtn.addEventListener('pointerdown', async e => {
    if (vn.rec || !st.open) return; e.preventDefault(); vn.x0 = e.clientX; vn.cancel = false;
    try { micBtn.setPointerCapture?.(e.pointerId); } catch {}
    try { vn.rec = await native.startRecording(); } catch (x) { if (x?.code === 'mic-blocked') return micBlocked(); return toast('Serve il permesso del microfono per il vocale'); }
    vn.t0 = Date.now(); native.haptic('medium'); $('#rec-bar').hidden = false; micBtn.classList.add('rec');
    vn.timer = setInterval(() => { $('#rec-t').textContent = mmss(Date.now() - vn.t0); if (Date.now() - vn.t0 > 300000) vnEnd(); }, 200);
  });
  micBtn.addEventListener('pointermove', e => { if (!vn.rec) return; const dx = e.clientX - vn.x0; vn.cancel = dx < -80; $('#rec-bar').classList.toggle('cancel', vn.cancel); });
  const vnEnd = async () => {
    if (!vn.rec) return;
    const rec = vn.rec, cancel = vn.cancel, id = st.open; vn.rec = null; clearInterval(vn.timer);
    $('#rec-bar').hidden = true; $('#rec-bar').classList.remove('cancel'); micBtn.classList.remove('rec');
    if (cancel) { try { rec.cancel(); } catch {} return toast('Vocale annullato'); }
    const out = await rec.stop();
    if (!out || out.ms < 800 || !out.blob.size) return toast('Tieni premuto il microfono mentre parli');
    try { await api.sendFile(id, st.uid, { type: 'voice', blob: out.blob, name: 'vocale.' + out.ext, mime: out.mime, size: out.blob.size, dur: Math.round(out.ms / 1000) }); native.haptic('light'); }
    catch (e) { console.warn('vocale chat', e); toast(v31Msg(e)); }
  };
  micBtn.addEventListener('pointerup', vnEnd); micBtn.addEventListener('pointercancel', () => { vn.cancel = true; vnEnd(); });
  // lettore dei vocali: un solo audio alla volta, l'onda si colora mentre suona
  let vnAudio = null, vnEl = null;
  async function vnPlay(box) {
    if (vnEl === box && vnAudio) { if (vnAudio.paused) vnAudio.play(); else vnAudio.pause(); return; }
    vnAudio?.pause(); vnEl?.classList.remove('on');
    vnEl = box; box.classList.add('on');
    try { vnAudio = new Audio(await fileUrl(box.dataset.f)); } catch { box.classList.remove('on'); return toast('Vocale non disponibile'); }
    const bars = [...box.querySelectorAll('.vn-bars i')], t = box.querySelector('.vn-t'), pl = box.querySelector('.vn-play');
    vnAudio.ontimeupdate = () => { const d = vnAudio.duration || Number(box.dataset.d) || 1, k = vnAudio.currentTime / d; bars.forEach((b, i) => b.classList.toggle('p', i / bars.length <= k)); t.textContent = mmss(vnAudio.currentTime * 1000); };
    vnAudio.onplay = () => (pl.innerHTML = I('pause')); vnAudio.onpause = () => (pl.innerHTML = I('play'));
    vnAudio.onended = () => { pl.innerHTML = I('play'); bars.forEach(b => b.classList.remove('p')); t.textContent = mmss(Number(box.dataset.d) * 1000); box.classList.remove('on'); vnEl = null; };
    vnAudio.play().catch(() => toast('Vocale non disponibile'));
  }
  async function openFile(p, name) {
    try { const u = await fileUrl(p); native.openUrl ? native.openUrl(u) : window.open(u, '_blank'); } catch { toast('File non disponibile'); }
  }
  function openImage(p) {
    fileUrl(p).then(u => openSheet(`<div class="img-view"><img src="${esc(u)}" alt=""></div><button class="btn ghost" data-a="file-open" data-f="${esc(p)}">${I('share')}Apri o salva</button>`, 'img')).catch(() => toast('Foto non disponibile'));
  }
  const mapsUrl = (lat, lng) => isIOS() ? `https://maps.apple.com/?q=${lat},${lng}` : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  function rThread() {
    const id = st.open; if (!id) return;
    const l = st.threads[id] || [], box = $('#msgs'), prevN = cl.id === id ? cl.count : l.length;
    const fresh = l.length - prevN;
    box.innerHTML = l.length ? l.map((m, i) => msgHtml(id, m, fresh > 0 && i >= l.length - fresh ? 'pop' : '')).join('') : `<div class="empty"><b>Ancora nessun messaggio</b>Qui arriveranno anche gli SOS.</div>`;
    cl.count = l.length;
    // se è arrivato un messaggio di chi stava scrivendo, il suo «sta scrivendo» sparisce
    if (fresh > 0) l.slice(-fresh).forEach(m => delete cl.typing[m.from]);
    rSeen(); rTyping(); rTSub();
    box.scrollTop = 1e9; hydrate(box); hydrateFiles(box);
    if (l.length) {
      seen[id] = l[l.length - 1].at; ls.set('seenChats', JSON.stringify(seen)); rBadge();
      const lastIn = [...l].reverse().find(m => m.from !== st.uid);
      if (lastIn && lastIn.at > cl.readSent && document.visibilityState === 'visible' && curScreen === 's-thread') {
        cl.readSent = Date.now(); api.markRead?.(id); cl.h?.read(Date.now());
      }
    }
  }
  async function sendText() {
    const v = $('#txt').value.trim(); if (!v || !st.open) return; $('#txt').value = ''; composeSync();
    cl.h?.typing(''); cl.sentAt = 0;
    try { await api.sendText(st.open, st.uid, v); } catch (e) { $('#txt').value = v; composeSync(); toast(errMsg(e)); }
  }
  $('#txt').onkeydown = e => { if (e.key === 'Enter') sendText(); };
  // mentre scrivi: gli altri vedono «sta scrivendo» e (se vuoi) l'anteprima del testo
  let typT = null;
  $('#txt').addEventListener('input', () => {
    if (!cl.h) return;
    const v = $('#txt').value, send = () => { cl.sentAt = Date.now(); cl.h?.typing(prefs.typingPreview === false ? (v.trim() ? ' ' : '') : v); };
    clearTimeout(typT);
    if (!v.trim()) { cl.h.typing(''); cl.sentAt = 0; return; }
    if (Date.now() - cl.sentAt > 220) send(); else typT = setTimeout(send, 220);
  });
  $('#txt').addEventListener('blur', () => { if (cl.h && !$('#txt').value.trim()) cl.h.typing(''); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && curScreen === 's-thread') rThread(); });
  // «Codice rosso» ricevuto da qualcuno della cerchia: avviso a tutto schermo con vibrazione
  function redCodeCheck(cid, msgs) {
    const m = [...msgs].reverse().find(x => x.from !== st.uid && x.type === 'text' && /^🔴 CODICE ROSSO/.test(x.text || '') && Date.now() - x.at < 15 * 60000);
    if (!m || ls.get('rc:' + m.id)) return;
    ls.set('rc:' + m.id, '1');
    const who = m.fromName || convs().find(c => c.id === cid)?.name || 'Qualcuno';
    native.vibrate([500, 200, 500, 200, 800]);
    dialog({ title: `🔴 Codice rosso da ${who}`, text: 'Ti chiede di chiamarlo subito: non può parlare liberamente. Chiama e fai finta di niente, oppure se non risponde chiama il 112.', ok: 'Apri la chat', cancel: 'Chiudi' })
      .then(ok => ok && (closeSheet(), openThread(cid)));
  }
  function syncChats() {
    const ids = new Set(convs().map(c => c.id));
    for (const id of ids) if (!chatUn[id]) chatUn[id] = api.watchChat(id, msgs => {
      st.threads[id] = msgs; if (st.open === id) rThread(); rChats(); rBadge();
      redCodeCheck(id, msgs);
    });
    for (const id in chatUn) if (!ids.has(id)) { chatUn[id](); delete chatUn[id]; delete st.threads[id]; }
  }

  /* ================= cerchia ================= */
  function rCircle() {
    const p = partner(), f = friends(), g = groups(), appN = recipients().size, sl = smsList(), smsN = smsOn().length, n = appN + smsN;
    { const el = $('#c-count'); if (el) el.textContent = 'Cerchia'; }
    const ini = n => esc(initials(n));
    const cf = st.cf || 'all';
    const last = id => (st.threads[id] || []).slice(-1)[0];
    const status = n
      ? `<div class="c4-status"><i></i>${n} ${n === 1 ? 'persona riceve' : 'persone ricevono'} il tuo SOS${smsN ? ` · ${smsN} via SMS` : ''}</div>`
      : `<div class="c4-status warn"><i></i>Nessuno da avvisare · aggiungi una persona</div>`;
    const live = st.sosIn.filter(s => Date.now() - s.at < 12 * 36e5);
    const alerts = live.map(s => `<button class="sos-alert" data-a="in-open" data-id="${s.id}"><span class="deco"></span><span class="hero-av">${ini(s.fromName)}</span><span class="fl"><small>SOS IN CORSO</small><b>${esc(s.fromName)}</b><span>Ha chiesto aiuto ${ago(s.at)}${s.audio ? ' · vocale' : ''}</span></span>${I('chev', 'chev')}</button>`).join('');
    const tabK = cf === 'sms' ? 'friends' : cf;
    const search = `<label class="v4-search">${I('search')}<input id="c-q" type="search" placeholder="Cerca persone e chat" value="${esc(st.cq || '')}" autocomplete="off"></label>`;
    const chips = search + `<div class="v4-seg" role="tablist">${[['all', 'Chat'], ['friends', 'Persone'], ['groups', 'Gruppi']].map(([k, t]) => `<button class="${tabK === k ? 'on' : ''}" role="tab" aria-selected="${tabK === k}" data-a="cf" data-k="${k}">${t}</button>`).join('')}</div>`;
    const tm = l => l ? `<span class="c4-time">${when(l.at)}</span>` : '';
    const ub = u => u ? `<b class="c4-badge">${u > 9 ? '9+' : u}</b>` : '';
    const conv = c => { const l = last(c.id), u = unread(c.id);
      return `<button class="c4-row conv" data-a="open" data-id="${c.id}">${c.k === 'g' ? `<span class="c4-gav">${ini(c.name)}</span>` : AV(c.name, c.k, '', c.uid)}<span class="fl"><b>${esc(c.name)}</b><span>${l ? preview(l) : esc(c.sub)}</span></span><span class="c4-meta">${tm(l)}${ub(u)}</span></button>`; };
    const hero = p
      ? (() => { const l = last(p.id), u = unread(p.id);
        return `<button class="c4-partner hero-card" data-a="open" data-id="${p.id}"><span class="c4-pav">${AV(p.name, 'p', '', p.uid)}</span><span class="fl"><span class="c4-pn"><b>${esc(p.name)}</b><em>PARTNER</em></span><span class="c4-pl">${l ? preview(l) : 'Riceve sempre i tuoi SOS'}</span></span><span class="c4-meta">${tm(l)}${ub(u)}</span></button>`; })()
      : `<button class="c4-partner empty hero-card" data-a="invite" data-k="partner"><span class="c4-pav"><span class="c4-heart">${I('heart')}</span></span><span class="fl"><span class="c4-pn"><b>Aggiungi il partner</b><em>PARTNER</em></span><span class="c4-pl">Riceve sempre i tuoi SOS</span></span>${I('plus', 'chev')}</button>`;
    const grpCard = x => {
      const ms = (x.members || []).filter(m => m.uid !== st.uid).slice(0, 3);
      return `<button class="grp-card" data-a="grp" data-id="${x.id}">
        <span class="grp-top"><span class="grp-stack">${ms.map(m => `<i style="background:${col(m.name)}">${ini(m.name)}${avUrl(m.uid) ? `<img src="${esc(avUrl(m.uid))}" alt="" onerror="this.remove()">` : ''}</i>`).join('')}</span><span class="grp-st ${x.on ? 'on' : ''}">${x.on ? '● Attivo' : 'In pausa'}</span></span>
        <span class="grp-name">${esc(x.name)}</span><span class="grp-sub">${x.members.length} di 8 persone${x.admin && x.req.length ? ` · <b>${x.req.length} richieste</b>` : ''}</span></button>`;
    };
    const smsRow = c => `<div class="v4-row sms-row"><button class="sms-who" data-a="sms-edit" data-id="${c.id}">${AV(c.name)}<div class="fl"><b>${esc(c.name)}</b><span>${esc(c.phone)}</span></div></button><input type="checkbox" class="switch" data-sms="${c.id}" ${c.on ? 'checked' : ''} aria-label="Avvisa ${esc(c.name)} ad SOS"></div>`;
    const smsBlock = `<div class="v4-label">Senza app · via SMS</div><div class="v4-card">${sl.map(smsRow).join('')}<button class="v4-row" data-a="sms-add"><i class="sq green">${I('sms')}</i><div class="fl"><b>Aggiungi contatto</b><span>Basta il numero: riceve posizione e foto via SMS</span></div>${I('plus', 'chev')}</button></div>`;
    const person = x => `<button class="v4-row" data-a="prof" data-uid="${x.uid}" data-id="${x.id}">${AV(x.name, null, '', x.uid)}<div class="fl"><b>${esc(x.name)}</b><span>${esc(x.sub)}</span></div>${I('chev', 'chev')}</button>`;
    let body = '';
    if (tabK === 'all') {
      const others = [...f, ...g].map(c => ({ ...c, l: last(c.id) })).sort((a, b) => (b.l?.at || 0) - (a.l?.at || 0));
      body = hero + (others.length ? `<div class="v4-label">Conversazioni</div><div class="c4-list">${others.map(conv).join('')}</div>`
        : !p ? `<div class="v4-empty"><i class="sq violet">${I('people')}</i><b>Nessuno con l'app</b><span>Aggiungi il partner, ${G().amico} o crea un gruppo.</span><button class="v4-btn" data-a="add">Aggiungi persona</button></div>` : '');
    } else if (tabK === 'friends') {
      body = status + `<div class="v4-label">Con l'app</div><div class="v4-card">${[...(p ? [p] : []), ...f].map(person).join('')}<button class="v4-row" data-a="invite" data-k="friend"><i class="sq violet">${I('plus')}</i><div class="fl"><b>Invita ${G().amico}</b><span>Con il codice o il QR</span></div>${I('chev', 'chev')}</button></div>`
        + smsBlock
        + `<div class="c4-qr"><button class="v4-btn white" data-a="invite" data-k="friend">${I('qr')}Il mio QR</button><button class="v4-btn ghost" data-a="qr-scan">${I('camera')}Scansiona QR</button></div>
        <p class="v4-note">L'SOS arriva a tutte le persone della cerchia, ai gruppi attivi e ai contatti SMS con la spunta.</p>`;
    } else {
      body = `<div class="grp-grid">${g.map(grpCard).join('')}<button class="grp-card add" data-a="newgroup"><span class="grp-plus">${I('plus')}</span><span class="grp-name">Nuovo gruppo</span><span class="grp-sub">Fino a 8 persone</span></button></div>`;
    }
    const hadQ = document.activeElement?.id === 'c-q', qPos = hadQ ? document.activeElement.selectionStart : 0;
    $('#p-list').innerHTML = alerts + chips + body;
    const qi = $('#c-q');
    if (qi) { qi.oninput = () => { st.cq = qi.value; circleFilter(); }; circleFilter(); if (hadQ) { qi.focus(); try { qi.setSelectionRange(qPos, qPos); } catch {} } }
  }
  function circleFilter() {
    const q = (st.cq || '').trim().toLowerCase(), box = $('#p-list'); if (!box) return;
    box.querySelectorAll('.conv,.hero-card,.grp-card:not(.add),.sms-row,.v4-row[data-a=prof]').forEach(e => { e.hidden = !!q && !e.textContent.toLowerCase().includes(q); });
  }
  // contatto senza app: aggiungi / modifica
  const sheetSms = id => {
    const c = smsList().find(x => x.id === id) || { name: '', phone: '', on: true };
    const ios = native.platform === 'ios';
    openSheet(`<h2>${id ? 'Contatto senza app' : 'Aggiungi contatto'}</h2><p class="sub">Non serve che abbia Vicina: all'SOS riceve un SMS con la tua posizione, il link alle 2 foto e il messaggio di soccorso.</p>
      <label class="field"><span>Nome</span><input id="sm-name" maxlength="40" autocomplete="off" placeholder="Es. Mamma" value="${esc(c.name)}"></label>
      <label class="field"><span>Numero di telefono</span><input id="sm-phone" type="tel" inputmode="tel" maxlength="20" placeholder="+39 333 123 4567" value="${esc(c.phone)}"></label>
      <label class="row toggle-row"><i class="ic-dot red">${I('alert')}</i><div class="fl wrap"><b>Avvisa ad SOS</b><span>${ios ? 'Su iPhone si apre Messaggi già compilato: premi solo Invia' : 'Su Android l\'SMS parte da solo'}</span></div><input type="checkbox" class="switch" id="sm-on" ${c.on ? 'checked' : ''}></label>
      <button class="btn" data-a="sms-save" data-id="${esc(id || '')}">Salva</button>
      ${id ? `<button class="btn ghost danger" data-a="sms-del" data-id="${esc(id)}">${I('trash')}Rimuovi</button>` : ''}
      <p class="note">I contatti SMS restano salvati su questo telefono. Gli SMS costano come un normale messaggio del tuo piano.</p>`, 'sms');
  };
  async function smsPermCheck() {
    if (!native.sms?.auto) return;
    let s = await native.sms.state();
    if (s === 'prompt') s = await native.sms.request();
    if (s === 'denied') toast('Permesso SMS negato: all\'SOS si aprirà Messaggi da confermare');
  }
  $('#p-list').addEventListener('change', e => {
    const id = e.target.dataset.sms; if (!id) return;
    const l = smsList(), c = l.find(x => x.id === id); if (!c) return;
    c.on = e.target.checked; smsSave(l); native.haptic('light'); rHome(); rCircle();
    toast(c.on ? `${c.name} riceverà i tuoi SOS via SMS` : `${c.name} non riceverà più SMS`);
    if (c.on) smsPermCheck();
  });
  const addOptions = () => `
    <button class="opt opt-qr" data-a="qr-scan"><i class="ic-dot red">${I('qr')}</i><div class="fl"><b>Scansiona un QR</b><span>Apri la fotocamera e inquadra il QR dell'altra persona</span></div>${I('chev', 'chev')}</button>
    <button class="opt" data-a="invite" data-k="partner"><i class="ic-dot red">${I('heart')}</i><div class="fl"><b>Invita il partner</b><span>Genera un codice da condividere</span></div>${I('chev', 'chev')}</button>
    <button class="opt" data-a="invite" data-k="friend"><i class="ic-dot violet">${I('user')}</i><div class="fl"><b>Mostra il mio QR</b><span>Per farti aggiungere da ${G().amico}: QR o codice da condividere</span></div>${I('chev', 'chev')}</button>
    <button class="opt" data-a="newgroup"><i class="ic-dot blue">${I('group')}</i><div class="fl"><b>Crea un gruppo</b><span>Fino a 8 persone, approvi tu chi entra</span></div>${I('chev', 'chev')}</button>
    <button class="opt" data-a="sms-add"><i class="ic-dot green">${I('sms')}</i><div class="fl"><b>Contatto senza app</b><span>Riceve l'SOS via SMS, basta il numero</span></div>${I('chev', 'chev')}</button>
    <button class="opt" data-a="code"><i class="ic-dot gray">${I('key')}</i><div class="fl"><b>Ho ricevuto un codice</b><span>Collegati a una persona o a un gruppo</span></div>${I('chev', 'chev')}</button>`;

  /* ================= impostazioni ================= */
  const permCount = () => ['loc', 'cam', 'push', 'mic'].filter(k => perm[k] === 'granted').length;
  const toggleRow = (key, icon, color, title, sub) => `<label class="row"><i class="ic-dot ${color}">${I(icon)}</i><div class="fl wrap"><b>${title}</b><span>${sub}</span></div><input type="checkbox" class="switch" data-pref="${key}" ${prefs[key] ? 'checked' : ''}></label>`;
  /* ---------- foto profilo ---------- */
  function sheetAvatar() {
    const full = st.p.name + ' ' + st.p.surname, has = !!avUrl(st.uid);
    openSheet(`<h2>Foto profilo</h2><p class="sub">La vede tutta la tua cerchia: partner, amici e gruppi, nelle chat, sulla mappa e quando invii un SOS.</p>
      <div class="av-big">${AV(full, null, 'xl', st.uid)}</div>
      <button class="btn" data-a="avatar-pick">${I('camera')}${has ? 'Cambia foto' : 'Scegli una foto'}</button>
      ${has ? `<button class="btn ghost" data-a="avatar-del">${I('trash')}Rimuovi la foto</button>` : ''}
      <p class="note">Puoi scattarla ora o sceglierla dalla galleria. Viene ritagliata quadrata e ridotta (pochi KB).</p>`, 'avatar');
  }
  // ritaglio quadrato al centro, 512×512 JPEG: leggero da caricare e da scaricare per tutta la cerchia
  const squareJpeg = file => new Promise((ok, ko) => {
    const u = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight), out = Math.min(512, side), c = document.createElement('canvas');
      c.width = c.height = out;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
      URL.revokeObjectURL(u);
      let q = 0.86, d = c.toDataURL('image/jpeg', q);
      while (d.length > 480000 && q > 0.4) { q -= 0.12; d = c.toDataURL('image/jpeg', q); }
      ok(d);
    };
    img.onerror = () => { URL.revokeObjectURL(u); ko(new Error('Immagine non leggibile')); };
    img.src = u;
  });
  function pickAvatar() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return;
      const btn = $('[data-a="avatar-pick"]');
      try {
        await busy(btn, async () => {
          const d = await squareJpeg(f);
          const url = await api.setAvatar(st.uid, d);
          st.p = { ...st.p, avatar: url }; st.av = { ...st.av, [st.uid]: url };
        });
        render(); rMap(); if (curSheet === 'avatar') sheetAvatar();
        toast('Foto profilo aggiornata: la vede la tua cerchia');
      } catch (e) {
        console.warn('foto profilo', e);
        toast(e?.code === 'avatar-setup' ? 'Il server non è ancora pronto per le foto profilo: esegui aggiornamento-foto-profilo.sql su Supabase' : e?.message === 'Immagine non leggibile' ? 'Questa immagine non si può usare: prova con un\'altra' : errMsg(e));
      }
    };
    inp.click();
  }
  // banner del profilo: immagine o sfumatura col colore della persona
  const bannerBg = (url, name) => url ? `background-image:url('${esc(url)}')` : `--bc:var(--${col(name)}, #3a3a44)`;
  function meCard(p, full) {
    return `<div class="card pcard"><div class="pc-banner${p.banner ? ' img' : ''}" style="${bannerBg(p.banner, full)}"></div>
      <div class="pc-main"><button class="pc-av" data-a="my-prof" aria-label="Vedi il tuo profilo">${AV(full, null, 'lg', st.uid)}</button>
        <button class="btn ghost sm pc-edit" data-a="ed-open">${I('pen')}Modifica</button></div>
      <button class="pc-txt" data-a="my-prof"><b>${esc(full)}</b><span>${esc(p.bio || (p.city ? p.city : st.email || ''))}</span></button></div>`;
  }
  function readyItems() {
    let med = false; try { const m = JSON.parse(ls.get('medical:' + st.uid) || 'null'); med = !!(m && ((m.blood && m.blood !== 'Non so') || m.allergies || m.meds || m.conditions || m.notes)); } catch {}
    return [
      [recipients().size + smsOn().length > 0, 'Qualcuno nella cerchia', 'add', 'people'],
      [!!st.p?.phone, 'Il tuo numero di telefono', 'ed-open', 'phone'],
      [med, 'Scheda medica', 'med', 'heart'],
      [permCount() >= 3, 'Permessi attivi', 'perm-sheet', 'lock'],
      [!!avUrl(st.uid), 'Foto profilo', 'ed-open', 'camera']
    ];
  }
  function readyCard() {
    const it = readyItems(), n = it.filter(x => x[0]).length, todo = it.filter(x => !x[0]);
    return `<div class="card ready${n === 5 ? ' full' : ''}"><div class="rd-head"><div class="fl"><b>${G() === GG.m ? 'Pronto' : 'Pronta'} per un'emergenza</b><span>${n === 5 ? 'Hai fatto tutto: ottimo lavoro' : 'Completa questi passi: chi ti aiuta arriva prima'}</span></div><span class="rd-n">${n}/5</span></div>
      <div class="rd-bar">${it.map(x => `<i class="${x[0] ? 'on' : ''}"></i>`).join('')}</div>
      ${todo.map(x => `<button class="row rd-row" data-a="${x[2]}"><i class="ic-dot gray">${I(x[3])}</i><div class="fl"><b>${esc(x[1])}</b></div><span class="pill ok">Fai ora</span></button>`).join('')}</div>`;
  }
  /* ---------- profilo di una persona (3.1) ---------- */
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const bdayTxt = b => { const m = /^(\d\d)-(\d\d)$/.exec(b || ''); return m ? `${Number(m[2])} ${MESI[Number(m[1]) - 1]}` : ''; };
  const sinceTxt = ms => { if (!ms) return ''; const d = new Date(ms); return `${MESI[d.getMonth()]} ${d.getFullYear()}`; };
  let profFrom = null, profUid = null;
  async function openProfile(uid) {
    if (!uid) return;
    profFrom = curScreen; profUid = uid; const self = uid === st.uid;
    const c = convs().find(x => x.uid === uid);
    const nm = self ? st.p.name + ' ' + st.p.surname : (c?.name || '');
    $('#pf-body').innerHTML = profHtml(self ? { ...st.p, uid, phone: st.p.phone, bday: st.p.dob ? st.p.dob.slice(5, 10) : '', kind: 'me', since: 0 } : { uid, name: nm, kind: c?.k === 'p' ? 'partner' : '' }, true);
    show('s-prof', 'in-push');
    if (self) return;
    try { const d = await api.circleProfile(uid); if (profUid !== uid) return; $('#pf-body').innerHTML = profHtml(d); }
    catch (e) { if (profUid !== uid) return; if (e?.code === 'v31-setup') $('#pf-body').querySelector('.pf-info')?.insertAdjacentHTML('beforebegin', `<p class="note">${esc(v31Msg(e))}</p>`); else toast(errMsg(e)); }
  }
  function profHtml(d, loading) {
    const self = d.uid === st.uid, full = self ? st.p.name + ' ' + st.p.surname : (d.surname ? d.name + ' ' + d.surname : d.name || '');
    const c = convs().find(x => x.uid === d.uid), banner = self ? st.p.banner : d.banner, phone = d.phone || '', bd = bdayTxt(d.bday);
    if (!self && d.avatar && !st.av[d.uid]) st.av = { ...st.av, [d.uid]: d.avatar };
    const info = [
      phone ? `<div class="row"><i class="ic-dot green">${I('phone')}</i><div class="fl"><span>Telefono</span><b translate="no">${esc(phone)}</b></div><button class="iconbtn round sm" data-a="pf-copy" data-v="${esc(phone)}" aria-label="Copia il numero">${I('copy')}</button></div>` : '',
      d.city ? `<div class="row"><i class="ic-dot blue">${I('pin')}</i><div class="fl"><span>Città</span><b translate="no">${esc(d.city)}</b></div></div>` : '',
      bd ? `<div class="row"><i class="ic-dot amber">${I('spark')}</i><div class="fl"><span>Compleanno</span><b>${esc(bd)}</b></div></div>` : '',
      d.since ? `<div class="row"><i class="ic-dot violet">${I('people')}</i><div class="fl"><span>Nella tua cerchia da</span><b>${esc(sinceTxt(d.since))}</b></div></div>` : ''
    ].join('');
    const tag = d.kind === 'partner' ? '<span class="tag pf-tag">PARTNER</span>' : d.kind === 'group' ? '<span class="tag pf-tag">GRUPPO</span>' : self ? '<span class="tag pf-tag">TU</span>' : '';
    return `<div class="pf-banner${banner ? ' img' : ''}" style="${bannerBg(banner, full)}"><button class="iconbtn round pf-back" data-a="pf-back" aria-label="Indietro">${I('back')}</button></div>
      <div class="pf-head"><button class="pf-av" data-a="av-zoom" data-uid="${esc(d.uid)}" aria-label="Ingrandisci la foto">${AV(full, c?.k, 'xl', d.uid)}</button>
        <h1 translate="no">${esc(full)}</h1>${tag}
        ${d.bio ? `<p class="pf-bio" translate="no">${esc(d.bio)}</p>` : loading && !self ? '<p class="pf-bio dim">Carico il profilo…</p>' : ''}</div>
      <div class="pf-acts">${self ? `<button class="pf-act" data-a="ed-open">${I('pen')}<span>Modifica</span></button>`
        : `${c ? `<button class="pf-act" data-a="open" data-id="${esc(c.id)}">${I('chat')}<span>Messaggio</span></button>` : ''}
           ${phone ? `<a class="pf-act" href="tel:${esc(phone.replace(/[^+\d]/g, ''))}">${I('phone')}<span>Chiama</span></a>` : `<button class="pf-act off" disabled>${I('phone')}<span>Chiama</span></button>`}
           ${c ? `<button class="pf-act" data-a="pf-loc" data-uid="${esc(d.uid)}" data-id="${esc(c.id)}">${I('pin')}<span>Posizione</span></button>` : ''}`}</div>
      ${info ? `<div class="card pf-info">${info}</div>` : ''}
      ${!self && c && c.k !== 'g' ? `<button class="btn ghost pf-more" data-a="person" data-id="${esc(c.id)}">Opzioni della cerchia</button>` : ''}`;
  }
  // foto profilo a schermo intero: pizzica per ingrandire, doppio tocco per zoom, tocca fuori o × per chiudere
  function zoomAvatar(uid) {
    const url = avUrl(uid); if (!url) return toast('Nessuna foto profilo');
    let ov = $('#zoom');
    if (!ov) { ov = document.createElement('div'); ov.id = 'zoom'; ov.className = 'zoom'; document.body.appendChild(ov); }
    ov.innerHTML = `<button class="iconbtn round zoom-x" aria-label="Chiudi">${I('x') || '×'}</button><img src="${esc(url)}" alt="" draggable="false">`;
    const img = ov.querySelector('img'), pts = new Map();
    let sc = 1, tx = 0, ty = 0, d0 = 0, s0 = 1, lastTap = 0, moved = false;
    const apply = () => { img.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`; };
    const close = () => { ov.classList.remove('on'); setTimeout(() => { ov.innerHTML = ''; }, 200); };
    ov.querySelector('.zoom-x').onclick = close;
    ov.onpointerdown = e => { ov.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false; if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); s0 = sc; } };
    ov.onpointermove = e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; sc = Math.min(5, Math.max(1, s0 * Math.hypot(a.x - b.x, a.y - b.y) / (d0 || 1))); }
      else if (sc > 1) { tx += dx; ty += dy; }
      if (sc === 1) { tx = 0; ty = 0; }
      apply();
    };
    ov.onpointerup = ov.onpointercancel = e => {
      pts.delete(e.pointerId);
      if (moved || e.target.closest('.zoom-x')) return;
      const now = Date.now();
      if (now - lastTap < 300) { sc = sc > 1 ? 1 : 2.5; tx = ty = 0; img.style.transition = 'transform .2s'; apply(); setTimeout(() => (img.style.transition = ''), 220); lastTap = 0; }
      else { lastTap = now; if (e.target !== img && sc === 1) setTimeout(() => lastTap === now && close(), 300); }
    };
    requestAnimationFrame(() => ov.classList.add('on'));
  }
  async function profLoc(uid, chatId) {
    const s = st.sosIn.find(x => x.from === uid && x.lat != null);
    if (s) { tab('map'); return mapFocus(s.id, s.lat, s.lng); }
    if (await dialog({ title: 'Mandare la tua posizione?', text: 'La posizione delle persone la vedi solo durante un loro SOS. Puoi però mandare la tua in chat, adesso.', ok: 'Manda la mia posizione', cancel: 'Annulla' })) {
      try { const p = await native.getPos(); await api.sendLoc(chatId, st.uid, p.lat, p.lng); toast('Posizione inviata'); openThread(chatId); }
      catch (e) { toast(e?.code ? v31Msg(e) : 'Posizione non disponibile: controlla il GPS'); }
    }
  }

  /* ---------- crea / modifica il mio profilo (3.1) ---------- */
  let ed = null, edFrom = null;
  // banner largo 3:1, 1200×400 JPEG
  const wideJpeg = file => new Promise((ok, ko) => {
    const u = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const W = img.naturalWidth, H = img.naturalHeight, r = 3; let sw = W, sh = W / r; if (sh > H) { sh = H; sw = H * r; }
      const ow = Math.min(1200, Math.round(sw)), c = document.createElement('canvas'); c.width = ow; c.height = Math.round(ow / r);
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); let q = 0.84, d = c.toDataURL('image/jpeg', q); while (d.length > 600000 && q > 0.4) { q -= 0.12; d = c.toDataURL('image/jpeg', q); } ok(d);
    };
    img.onerror = () => { URL.revokeObjectURL(u); ko(new Error('Immagine non leggibile')); };
    img.src = u;
  });
  function openEdit() {
    const p = st.p; edFrom = curScreen === 's-edit' ? edFrom : curScreen;
    ed = { banner: null, avatar: null, delBanner: false };
    show('s-edit', 'in-push'); rEdit({ name: p.name, surname: p.surname, bio: p.bio || '', phone: p.phone || '', city: p.city || '', showBday: !!p.showBday });
  }
  function rEdit(v) {
    const full = st.p.name + ' ' + st.p.surname, bn = ed.banner || (ed.delBanner ? '' : st.p.banner), av = ed.avatar || avUrl(st.uid);
    $('#ed-body').innerHTML = `<button class="ed-banner${bn ? ' img' : ''}" data-a="ed-banner" style="${bannerBg(bn, full)}" aria-label="Cambia il banner"><span>${I('camera')}${bn ? 'Cambia banner' : 'Aggiungi un banner'}</span></button>
      <button class="ed-av" data-a="ed-avatar" aria-label="Cambia la foto profilo">${av ? `<span class="av xl img" style="background-image:url('${esc(av)}')"></span>` : AV(full, null, 'xl', '')}<i>${I('camera')}</i></button>
      ${bn ? `<button class="ed-link" data-a="ed-banner-del">Togli il banner</button>` : ''}
      <div class="card ed-form">
        <label class="field"><span>Nome</span><input id="ed-name" maxlength="40" autocomplete="given-name" value="${esc(v.name)}"></label>
        <label class="field"><span>Cognome</span><input id="ed-surname" maxlength="40" autocomplete="family-name" value="${esc(v.surname)}"></label>
        <label class="field"><span>Bio <em id="ed-bio-n">${v.bio.length}/150</em></span><textarea id="ed-bio" maxlength="150" rows="3" placeholder="Due parole su di te">${esc(v.bio)}</textarea></label>
      </div>
      <div class="label">Info visibili alla tua cerchia</div>
      <div class="card ed-form">
        <label class="field"><span>Telefono</span><input id="ed-phone" type="tel" inputmode="tel" maxlength="20" placeholder="+39 333 123 4567" value="${esc(v.phone)}"></label>
        <label class="field"><span>Città</span><input id="ed-city" maxlength="40" autocomplete="address-level2" placeholder="Es. Roma" value="${esc(v.city)}"></label>
        <label class="row tg"><div class="fl wrap"><b>Mostra il compleanno</b><span>${st.p.dob ? esc(bdayTxt(st.p.dob.slice(5, 10))) + ' · senza l\'anno' : 'Senza l\'anno di nascita'}</span></div><input type="checkbox" class="sw" id="ed-bday"${v.showBday ? ' checked' : ''}></label>
      </div>
      <p class="note">Il profilo e il numero li vede solo chi è nella tua cerchia o nei tuoi gruppi.</p>`;
    $('#ed-bio').oninput = e => ($('#ed-bio-n').textContent = e.target.value.length + '/150');
  }
  const edVals = () => ({ name: $('#ed-name').value.trim(), surname: $('#ed-surname').value.trim(), bio: $('#ed-bio').value.trim().slice(0, 150), phone: $('#ed-phone').value.trim(), city: $('#ed-city').value.trim().slice(0, 40), showBday: $('#ed-bday').checked });
  function edPick(kind) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return; const v = edVals();
      try { if (kind === 'banner') { ed.banner = await wideJpeg(f); ed.delBanner = false; } else ed.avatar = await squareJpeg(f); rEdit(v); }
      catch { toast('Questa immagine non si può usare: prova con un\'altra'); }
    };
    inp.click();
  }
  async function edSave(btn) {
    const v = edVals();
    if (!v.name || !v.surname) return toast('Scrivi nome e cognome');
    if (v.phone && !/^\+?[\d\s().-]{6,20}$/.test(v.phone)) return toast('Controlla il numero di telefono');
    await busy(btn, async () => {
      const warn = [];
      if (v.phone !== (st.p.phone || '')) { await api.updateProfile(st.uid, { phone: v.phone }); st.p = { ...st.p, phone: v.phone }; }
      try { await api.setProfile(v); st.p = { ...st.p, name: v.name, surname: v.surname, bio: v.bio, city: v.city, showBday: v.showBday }; }
      catch (e) { if (e?.code === 'v31-setup') warn.push(v31Msg(e)); else throw e; }
      if (ed.avatar) { try { const url = await api.setAvatar(st.uid, ed.avatar); st.p = { ...st.p, avatar: url }; st.av = { ...st.av, [st.uid]: url }; } catch (e) { warn.push(e?.code === 'avatar-setup' ? 'Foto profilo non salvata: esegui aggiornamento-foto-profilo.sql' : errMsg(e)); } }
      if (ed.banner) { try { const url = await api.setBanner(st.uid, ed.banner); st.p = { ...st.p, banner: url }; } catch (e) { warn.push(v31Msg(e)); } }
      else if (ed.delBanner && st.p.banner) { try { await api.removeBanner(st.uid); st.p = { ...st.p, banner: '' }; } catch (e) { warn.push(v31Msg(e)); } }
      try { ls.set('me:' + st.uid, JSON.stringify(st.p)); } catch {}
      ed = null; render(); rMap?.();
      show(edFrom && edFrom !== 's-edit' && $('#' + edFrom) ? edFrom : 's-me', 'in-pop'); if (edFrom === 's-prof') openProfile(st.uid);
      toast(warn[0] || 'Profilo salvato');
    });
  }
  const medDone = () => { try { const m = JSON.parse(ls.get('medical:' + st.uid) || 'null'); return !!(m && ((m.blood && m.blood !== 'Non so') || m.allergies || m.meds || m.conditions || m.notes)); } catch { return false; } };
  const meRow = (a, ic, c, t, v = '', extra = '') => `<button class="v4-row" data-a="${a}"${extra}><i class="sq ${c}">${I(ic)}</i><div class="fl"><b>${t}</b></div>${v ? `<span class="v4-val">${v}</span>` : ''}${I('chev', 'chev')}</button>`;
  function rMe() {
    if (!st.p) return;
    const p = st.p, full = p.name + ' ' + p.surname, pc = permCount();
    const LG = LANGS.find(l => l.code === curLang()) || LANGS[0];
    const it = readyItems(), nOk = it.filter(x => x[0]).length, todo = it.filter(x => !x[0]);
    const pr = G() === GG.m ? 'Pronto' : 'Pronta';
    const vers = esc((upd.cur || BUILD).version);
    $('#m-body').innerHTML = `
      ${meCard(p, full)}
      <button class="me4-ready${nOk === 5 ? ' full' : ''}" data-a="ready-sheet"><div class="me4-rh"><div class="fl"><b>${pr} per un'emergenza</b><span>${nOk === 5 ? 'Hai fatto tutto: ottimo lavoro' : todo.length === 1 ? 'Manca: ' + esc(todo[0][1].toLowerCase()) : 'Mancano ' + todo.length + ' passi · tocca per completarli'}</span></div><b class="me4-n">${nOk}/5</b></div>
        <div class="me4-bars">${it.map(x => `<i class="${x[0] ? 'on' : ''}"></i>`).join('')}</div></button>
      <div class="v4-card">
        ${meRow('sos-set', 'shield', 'red', 'Impostazioni SOS')}
        ${meRow('home-tools', 'grid', 'violet', 'Strumenti in Home', homeToolIds().length + ' scelti')}
        ${meRow('med', 'heart', 'red', 'Scheda medica', medDone() ? 'Compilata' : 'Da compilare')}
        ${meRow('priv-set', 'eye', 'blue', 'Privacy e anonimato')}
        ${meRow('lang-sheet', 'globe', 'green', 'Lingua', `<span translate="no">${esc(LG.name)}</span>`)}
        ${meRow('lite-set', 'spark', 'amber', 'Modalità leggera', prefs.lite ? 'Attiva' : 'Spenta')}
      </div>
      <div class="v4-card">
        ${meRow('perm-sheet', 'lock', pc >= 3 ? 'green' : 'red', 'Permessi', pc + ' di 4')}
        ${meRow('lock-sheet', 'key', 'gray', 'Blocco dell\'app', esc(lock?.enabled() ? 'Attivo' : 'Spento'))}
        ${meRow('upd-open', 'share', updNewer() ? 'red' : 'blue', 'Aggiornamenti', updNewer() ? '<span class="tag red">Nuova</span>' : vers)}
      </div>
      <div class="v4-card">
        ${meRow('open-extra', 'heart', 'violet', 'Vicina Extra', 'App sorella')}
        ${meRow('open-social', 'people', 'green', 'Vicina Social', 'Post, storie ed eventi')}
        ${meRow('guide', 'book', 'violet', 'Guida rapida')}
        ${meRow('ai', 'ai', 'red', 'Assistente')}
        ${meRow('terms-read', 'alert', 'amber', 'Termini d\'uso e limiti')}
      </div>
      <div class="v4-card">
        <button class="v4-row" data-a="logout"><i class="sq gray">${I('out')}</i><div class="fl"><b>Esci</b></div></button>
        <button class="v4-row danger" data-a="delete"><i class="sq red">${I('trash')}</i><div class="fl"><b>Elimina account</b></div></button>
      </div>
      <p class="v4-note center">Vicina ${vers} · Non sostituisce il 112</p>`;
  }
  const sheetReady = () => { const it = readyItems(), todo = it.filter(x => !x[0]);
    openSheet(`<h2>${G() === GG.m ? 'Pronto' : 'Pronta'} per un'emergenza</h2><p class="sub">${todo.length ? 'Completa questi passi: chi ti aiuta arriva prima.' : 'Hai fatto tutto: ottimo lavoro.'}</p>
      <div class="v4-card">${it.map(x => `<button class="v4-row" data-a="${x[2]}"><i class="sq ${x[0] ? 'green' : 'gray'}">${I(x[0] ? 'check' : x[3])}</i><div class="fl"><b>${esc(x[1])}</b></div>${x[0] ? '<span class="v4-val">Fatto</span>' : '<span class="pill ok">Fai ora</span>'}</button>`).join('')}</div>`, 'ready'); };
  const sheetSosSet = () => openSheet(`<h2>Impostazioni SOS</h2><p class="sub">Cosa succede quando chiedi aiuto.</p><div class="v4-card">
        <div class="row"><i class="ic-dot blue">${I('live')}</i><div class="fl wrap"><b>Posizione live</b><span>Sempre attiva dopo l'SOS, finché non dici di essere al sicuro</span></div></div>
        ${toggleRow('diretta', 'camera', 'red', 'Diretta durante l\'SOS', 'Chi ti aiuta sente l\'audio e vede la fotocamera dal vivo; tutto viene salvato come prova')}
        ${toggleRow('voice', 'mic', 'amber', 'Messaggio vocale', 'Dopo l\'SOS puoi registrarne uno (facoltativo)')}
        ${toggleRow('shake', 'alert', 'violet', 'Scuoti per SOS', 'Scuoti forte il telefono: dopo 5 secondi parte l\'SOS (con l\'app aperta)')}
        ${toggleRow('quiet', 'eye', 'gray', 'SOS discreto', 'Niente vibrazioni e flash mentre l\'SOS parte')}
        ${toggleRow('shareSosPos', 'pin', 'blue', 'Posizione a chi ha un SOS attivo', 'Se qualcuno della tua cerchia chiede aiuto, vede dove sei per raggiungerti. Solo finché il suo SOS è attivo e Vicina è aperta')}
        ${prefs.diretta === false ? toggleRow('autoAudio', 'mic', 'red', 'Registra audio dopo l\'SOS', 'Dopo le foto registra 30 secondi di quello che succede intorno e lo manda alla cerchia') : ''}
        <button class="row" data-a="my-proofs"><i class="ic-dot violet">${I('shield')}</i><div class="fl wrap"><b>Prove dei miei SOS</b><span>Audio, foto e posizioni certificate · PDF per la denuncia</span></div>${I('chev', 'chev')}</button></div>`, 'sos-set');
  const sheetPrivSet = () => openSheet(`<h2>Privacy e anonimato</h2><p class="sub">Chi vede cosa, e come appare l'app.</p><div class="v4-card">
        ${toggleRow('disguise', 'eye', 'blue', prefs.disguise ? 'Tema celeste' : 'Anonimizza l\'app', prefs.disguise ? 'Attivo: icona e colori celesti. Spegnilo per tornare al tema normale' : 'Icona celeste, colori blu e nessuna parola «SOS»: se qualcuno guarda il telefono non capisce a cosa serve')}
        ${toggleRow('typingPreview', 'chat', 'green', 'Anteprima mentre scrivi', 'Chi è in chat con te vede cosa stai scrivendo prima che lo invii')}
        ${glass.os26 ? toggleRow('glass', 'spark', 'blue', 'Liquid Glass', glass.supported ? `La barra in basso usa il vetro nativo di iOS (hai iOS ${esc(glass.ios)})` : `Hai iOS ${esc(glass.ios)}: serve la prossima versione di Vicina, compilata con Xcode 26`) : ''}</div>`, 'priv-set');
  const sheetLiteSet = () => openSheet(`<h2>Modalità leggera</h2><p class="sub">${lowEnd ? 'Consigliata su questo telefono.' : 'Utile sui telefoni lenti.'}</p><div class="v4-card">
        ${toggleRow('lite', 'spark', 'amber', 'Modalità leggera', 'Niente sfocature, ombre e animazioni continue: tutto più fluido')}</div>`, 'lite-set');
  const onPref = e => {
    const k = e.target.dataset.pref; if (!k) return;
    if (k === 'lite') { prefs.lite = e.target.checked; prefs.liteUser = true; savePrefs(); native.haptic('light'); document.documentElement.classList.toggle('lite', !!prefs.lite); toast(prefs.lite ? 'Modalità leggera attiva: l\'app è più fluida' : 'Effetti grafici completi riattivati'); rMe(); return; }
    prefs[k] = e.target.checked; savePrefs(); native.haptic('light');
    if (k === 'voice') toast(prefs.voice ? 'Messaggio vocale attivo' : 'Messaggio vocale disattivato');
    else if (k === 'autoAudio') toast(prefs.autoAudio ? 'Dopo l\'SOS registrerò 30 secondi di audio' : 'Audio automatico spento');
    else if (k === 'quiet') toast(prefs.quiet ? 'SOS discreto attivo' : 'SOS discreto disattivato');
    else if (k === 'disguise') setDisguise(prefs[k], e.target);
    else if (k === 'typingPreview') toast(prefs.typingPreview ? 'Gli altri vedono l\'anteprima mentre scrivi' : 'Gli altri vedono solo «sta scrivendo…»');
    else if (k === 'glass') {
      if (prefs.glass && !glass.supported) { prefs.glass = false; savePrefs(); e.target.checked = false; toast('Questa installazione di Vicina è stata compilata senza Xcode 26: aggiorna l\'app per usare il Liquid Glass'); return; }
      syncGlass(true); toast(prefs.glass ? 'Liquid Glass attivo' : 'Liquid Glass disattivato');
    }
    else tools.prefChanged(k, prefs[k], e.target);
    rMe();
  };
  $('#m-body').addEventListener('change', onPref);
  const sheetPerms = () => openSheet(`<h2>Permessi</h2><p class="sub">Servono perché l'SOS parta subito, senza richieste.</p><div class="card" style="margin-top:14px">${permRows()}</div>
    <button class="btn" data-a="perms">Attiva quelli mancanti</button>`, 'perms');

  /* ================= guida rapida interattiva ================= */
  const GUIDE = [
    { t: 'Tieni premuto per 1,5 secondi', d: 'Provalo qui: è solo una prova, non parte nessun allarme. Puoi far partire l\'SOS anche dal widget sulla Home, dall\'icona o scuotendo il telefono.', demo: 'hold' },
    { t: 'Cosa ricevono', d: 'La tua cerchia vede subito chi sei, dove sei (anche in tempo reale) e le due foto. Se vuoi, l\'app registra da sola 30 secondi di audio.', demo: 'recv' },
    { t: 'Chi avvisi', d: 'Partner, amici e gruppi con l\'app. Ma puoi aggiungere anche chi non ce l\'ha: riceve tutto via SMS. Ci si collega con un codice di 6 caratteri, solo se siete d\'accordo entrambi.', demo: 'circle' },
    { t: 'Gli strumenti', d: 'Oltre all\'SOS ci sono 40 strumenti: Accompagnami, Portami a casa, Luoghi sicuri, Sirena, Finta chiamata, Primo soccorso e molto altro. Quasi tutti funzionano anche senza internet.', demo: 'tools' },
    { t: 'Se qualcuno guarda il telefono', d: 'Nelle impostazioni puoi anonimizzare l\'app: icona e colori celesti, nessuna scritta «SOS». Sembra un\'app qualsiasi, ma funziona tutto uguale.', demo: 'anon' },
    { t: 'Quando è finita', d: 'Tocca "Sono al sicuro": tutti ricevono la notizia e l\'SOS si chiude.', demo: 'safe' }
  ];
  let gi = 0;
  function openGuide() {
    gi = 0; show('s-guide', 'in-up');
    $('#g-track').innerHTML = GUIDE.map((g, i) => `<div class="g-card"><div class="g-demo" data-demo="${g.demo}">${guideDemo(g.demo)}</div><p class="g-n">${i + 1} di ${GUIDE.length}</p><h2>${g.t}</h2><p class="sub">${g.d}</p></div>`).join('');
    guideGo(0);
  }
  function guideDemo(k) {
    if (k === 'hold') return `<div class="g-hold"><svg class="ring" viewBox="0 0 260 260"><circle cx="130" cy="130" r="122" class="ring-bg"/><circle id="g-prog" cx="130" cy="130" r="122" class="ring-fg"/></svg><button id="g-sos" aria-label="Prova il pulsante SOS"><span>SOS</span><small id="g-sos-t">prova</small></button></div>`;
    if (k === 'recv') return `<div class="g-recv"><div class="g-alert"><div class="g-alert-h">${I('alert')}<b>Giulia ha bisogno di aiuto</b></div><div class="g-li"><span class="live-badge"><i class="dot"></i>LIVE</span>Via Roma 12 · aggiornata 5 s fa</div><div class="g-li">${I('mic')}Messaggio vocale · 0:08</div><div class="g-ph"><i></i><i></i></div></div></div>`;
    if (k === 'opts') return `<div class="card g-opts"><div class="row"><i class="ic-dot blue">${I('live')}</i><div class="fl wrap"><b>Posizione live</b><span>Fino a «Sono al sicuro»</span></div></div>${toggleRow('voice', 'mic', 'amber', 'Messaggio vocale', 'Facoltativo')}</div>`;
    if (k === 'circle') return `<div class="g-circle"><div class="code"><b>K7P2QX</b><span>Codice di esempio · vale 10 minuti</span></div><button class="btn" data-a="add">${I('plus')}Aggiungi qualcuno ora</button></div>`;
    if (k === 'tools') return `<div class="g-tools"><span>${I('shield')}Accompagnami</span><span>${I('pin')}Portami a casa</span><span>${I('bell')}Sirena</span><span>${I('phone')}Finta chiamata</span><span>${I('heart')}Primo soccorso</span><span>${I('spark')}Torcia</span></div>`;
    if (k === 'anon') return `<div class="g-anon"><div class="g-anon-ic">${I('eye')}</div><div class="g-anon-tiles"><i></i><i></i><i></i><i></i></div><p>Tocca «Anonimizza l'app» in Impostazioni</p></div>`;
    return `<div class="g-safe"><button class="btn green" id="g-safe-btn">${I('check')}Sono al sicuro</button><p class="sub" id="g-safe-t">Prova a toccarlo</p></div>`;
  }
  function guideGo(i) {
    gi = Math.max(0, Math.min(GUIDE.length - 1, i));
    $('#g-track').style.transform = `translateX(-${gi * 100}%)`;
    $('#g-bar').style.width = ((gi + 1) / GUIDE.length * 100) + '%';
    $('#g-prev').style.visibility = gi ? 'visible' : 'hidden';
    $('#g-next').textContent = gi === GUIDE.length - 1 ? 'Ho capito' : 'Avanti';
    $$('#g-track .g-card').forEach((c, k) => c.classList.toggle('cur', k === gi));
  }
  function closeGuide() { ls.set('guideSeen', '1'); tab(st.tab || 'home', 'in-f'); }
  // demo "tieni premuto"
  let gRaf, gT0 = 0;
  $('#g-track').addEventListener('pointerdown', e => {
    const b = e.target.closest('#g-sos'); if (!b) return; e.preventDefault();
    const pr = $('#g-prog'); b.classList.add('hold'); pr.style.transition = 'none'; gT0 = performance.now(); native.haptic('light');
    const loop = () => { const k = Math.min((performance.now() - gT0) / HOLD, 1); pr.style.strokeDashoffset = C * (1 - k);
      if (k >= 1) { b.classList.remove('hold'); b.classList.add('ok'); $('#g-sos-t').textContent = 'perfetto!'; native.haptic('heavy'); toast('Esatto! In un vero SOS ora partirebbe l\'allarme.'); }
      else gRaf = requestAnimationFrame(loop); };
    gRaf = requestAnimationFrame(loop);
  });
  const gUp = () => { const b = $('#g-sos'); if (!b || !b.classList.contains('hold')) return; cancelAnimationFrame(gRaf); b.classList.remove('hold'); const pr = $('#g-prog'); pr.style.transition = 'stroke-dashoffset .25s'; pr.style.strokeDashoffset = C; $('#g-sos-t').textContent = 'tieni di più'; };
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(v => $('#g-track').addEventListener(v, gUp, true));
  $('#g-track').addEventListener('click', e => { if (e.target.closest('#g-safe-btn')) { native.haptic('medium'); $('#g-safe-t').textContent = 'Fatto: la tua cerchia sa che stai bene.'; e.target.closest('#g-safe-btn').classList.add('done'); } });
  $('#g-track').addEventListener('change', e => { const k = e.target.dataset.pref; if (k) { prefs[k] = e.target.checked; savePrefs(); native.haptic('light'); } });
  // scorrimento con il dito
  let gx = null;
  $('#g-view').addEventListener('touchstart', e => { if (!e.target.closest('#g-sos')) gx = e.touches[0].clientX; }, { passive: true });
  $('#g-view').addEventListener('touchend', e => { if (gx == null) return; const d = e.changedTouches[0].clientX - gx; gx = null; if (Math.abs(d) > 50) guideGo(gi + (d < 0 ? 1 : -1)); });

  /* ================= sheet e dialoghi ================= */
  // fogli e finestre si chiudono con un'animazione: tolgo subito «on» (lo stato) e tengo «closing» solo per la grafica
  const fadeOut = el => { if (!el || !el.classList.contains('on')) return; el.classList.remove('on'); if (reduceMotion) return; el.classList.add('closing'); clearTimeout(el._ct); el._ct = setTimeout(() => el.classList.remove('closing'), 240); };
  let lastTool = null;
  const TOOL_GRAD = { red: 'red', amber: 'amber', violet: 'violet', green: 'green', blue: 'blue', white: 'red', gray: 'gray' };
  const openSheet = (h, key) => {
    curSheet = key || null; const sc = $('#scrim'); clearTimeout(sc._ct); sc.classList.remove('closing'); $('#sheet').style.transform = '';
    // fogli degli strumenti: in alto l'icona dello strumento, come nella pagina Strumenti
    const tl = lastTool && Date.now() - lastTool.at < 1500 && /^\s*<h2>/.test(h) ? lastTool.tl : null;
    $('#sheet').classList.toggle('tsheet', !!tl); if (tl) lastTool = null;
    $('#sheet').innerHTML = '<div class="grab"></div>' + (tl ? `<div class="ts-hero"><i class="ts-ic ${TOOL_GRAD[tl[2]] || 'red'}">${I(tl[1])}</i></div>` : '') + h;
    sc.classList.add('on');
  };
  const closeSheet = () => { fadeOut($('#scrim')); curSheet = null; clearInterval(inviteTimer); };
  // trascina il foglio verso il basso per chiuderlo
  (() => {
    const sh = $('#sheet'); let y0 = null, dy = 0, drag = false, t0 = 0;
    sh.addEventListener('pointerdown', e => {
      if (e.target.closest('input,textarea,select,button,a,[data-a],.map,canvas') && !e.target.closest('.grab')) return;
      if (sh.scrollTop > 0) return;
      y0 = e.clientY; dy = 0; drag = false; t0 = performance.now();
    });
    sh.addEventListener('pointermove', e => {
      if (y0 == null) return; dy = e.clientY - y0;
      if (!drag && dy > 10) { drag = true; sh.classList.add('dragging'); try { sh.setPointerCapture(e.pointerId); } catch {} }
      if (drag) sh.style.transform = `translateY(${Math.max(0, dy)}px)`;
    });
    const end = () => {
      if (y0 == null) return; const fast = dy / Math.max(1, performance.now() - t0) > 0.6; y0 = null;
      sh.classList.remove('dragging');
      if (!drag) return; drag = false;
      if (dy > 110 || (fast && dy > 40)) { closeSheet(); setTimeout(() => (sh.style.transform = ''), 260); }
      else sh.style.transform = '';
    };
    sh.addEventListener('pointerup', end); sh.addEventListener('pointercancel', end);
  })();
  $('#scrim').addEventListener('click', e => { if (e.target.id === 'scrim') closeSheet(); });
  let dlgResolve;
  function dialog({ title, text, ok = 'OK', cancel = 'Annulla', danger = false }) {
    if (glassUi) {   // Liquid Glass: avviso di sistema di iOS
      const c = v => globalThis.vLang !== 'it' ? globalThis.vT(String(v ?? '')) : dz.on ? dz.conv(String(v ?? '')) : String(v ?? '');
      return native.vx.glassAlert({ title: c(title), text: c(text), ok: c(ok), cancel: c(cancel), danger }).then(r => r === null ? webDialog({ title, text, ok, cancel, danger }) : r);
    }
    return webDialog({ title, text, ok, cancel, danger });
  }
  function webDialog({ title, text, ok, cancel, danger }) {
    $('#dlg').innerHTML = `<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row2"><button class="btn ghost" data-dlg="0">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : ''}" data-dlg="1">${esc(ok)}</button></div>`;
    { const d = $('#dlg-scrim'); clearTimeout(d._ct); d.classList.remove('closing'); d.classList.add('on'); }
    return new Promise(r => { dlgResolve = r; });
  }
  $('#dlg-scrim').addEventListener('click', e => {
    const b = e.target.closest('[data-dlg]'); if (!b && e.target.id !== 'dlg-scrim') return;
    fadeOut($('#dlg-scrim')); dlgResolve?.(b?.dataset.dlg === '1'); dlgResolve = null;
  });

  const sheetAdd = () => openSheet(`<h2>Aggiungi alla cerchia</h2><p class="sub">Ogni collegamento richiede il consenso di entrambi.</p>${addOptions()}`, 'add');
  let inviteTimer;
  async function sheetInvite(kind) {
    if (kind === 'partner' && partner()) return toast('Hai già un partner collegato');
    openSheet(`<h2>${kind === 'partner' ? 'Invita il partner' : 'Invita ' + G().amico}</h2><p class="sub">Fai scansionare questo QR con Vicina (Cerchia → Scansiona QR) o con la fotocamera del telefono. Oppure condividi il codice.</p>
      <div class="qr-box" id="inv-qr"><div class="qr-ph"></div></div>
      <div class="code"><b id="inv-code">······</b><span id="inv-exp">Genero il codice…</span></div>
      <div class="row2"><button class="btn ghost" data-a="inv-copy">${I('copy')}Copia</button><button class="btn" data-a="inv-share">${I('share')}Condividi</button></div>
      <div class="or">oppure inserisci il suo</div>
      <label class="field"><input id="code-in" class="codein" maxlength="6" placeholder="ABC123" autocapitalize="characters" autocomplete="off"></label>
      <button class="btn ghost" data-a="redeem">Collega</button>`, 'invite');
    try {
      const r = await api.call('createInvite', { kind });
      if (curSheet !== 'invite') return;
      $('#inv-code').textContent = r.code; const exp = r.expiresAt || Date.now() + 6e5;
      qrSvg(inviteLink(r.code)).then(svg => { const b = $('#inv-qr'); if (b && curSheet === 'invite') { b.innerHTML = svg; b.classList.add('ready'); } }).catch(e => console.warn('qr', e));
      const tick = () => { const s = Math.max(0, Math.round((exp - Date.now()) / 1000)); const e = $('#inv-exp'); if (!e) return clearInterval(inviteTimer);
        e.textContent = s ? `Valido ancora ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Scaduto: chiudi e riapri per un nuovo codice'; if (!s) clearInterval(inviteTimer); };
      clearInterval(inviteTimer); tick(); inviteTimer = setInterval(tick, 1000);
    } catch (e) { $('#inv-exp') && ($('#inv-exp').textContent = errMsg(e)); }
  }
  /* ---------- collegarsi con un codice o un QR ---------- */
  let justRedeemed = 0;
  async function redeemCode(c) {
    justRedeemed = Date.now();
    try {
      const r = await api.call('redeemInvite', { code: c }); closeSheet(); native.haptic('medium');
      if (st.setup === 3 && $('#s-setup').classList.contains('on')) setup(3);
      if (r.kind === 'group') toast(`Richiesta inviata a "${r.name}": attendi l'approvazione`);
      else dialog({ title: `Collegat${st.p?.gender === 'm' ? 'o' : 'a'} con ${r.name}`, text: `Ora ${r.name} è nella tua cerchia e riceve i tuoi SOS (e tu i suoi). Le abbiamo mandato una conferma.`, ok: 'Perfetto', cancel: 'Chiudi' });
    } catch (e) { justRedeemed = 0; toast(errMsg(e)); }
  }
  function scanQr() {
    openScanner({ onCode: code => redeemCode(code), onManual: () => { sheetCode(); setTimeout(() => $('#code-in')?.focus(), 300); } });
  }
  const sheetCode = () => openSheet(`<h2>Inserisci un codice</h2><p class="sub">Funziona sia per le persone sia per i gruppi. Per i gruppi l'admin dovrà approvarti.</p>
    <label class="field"><input id="code-in" class="codein" maxlength="6" placeholder="ABC123" autocapitalize="characters" autocomplete="off"></label>
    <button class="btn" data-a="redeem">Collega</button>`, 'code');
  const sheetNewGroup = () => openSheet(`<h2>Nuovo gruppo</h2><p class="sub">Famiglia, coinquilini, amiche del calcetto… Fino a 8 persone. Entrano solo se le approvi tu.</p>
    <label class="field"><span>Nome del gruppo</span><input id="g-name" maxlength="30" placeholder="Es. Famiglia"></label>
    <button class="btn" data-a="mkgroup">Crea gruppo</button>`, 'newgroup');
  function sheetPerson(id) {
    const x = [partner(), ...friends()].find(p => p && p.id === id); if (!x) return;
    openSheet(`<div style="display:flex;align-items:center;gap:14px">${AV(x.name, null, '', x.uid)}<div class="fl"><h2>${esc(x.name)}</h2><span class="sub" style="margin:0">${esc(x.sub)} · riceve i tuoi SOS</span></div></div>
      <button class="btn" data-a="open" data-id="${id}" style="margin-top:22px">${I('chat')}Apri la chat</button>
      <button class="btn danger" data-a="unlink" data-id="${id}">Rimuovi dalla cerchia</button>`, 'person:' + id);
  }
  function sheetGroup(id) {
    const g = groups().find(x => x.id === id); if (!g) return closeSheet();
    openSheet(`<div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><h2>${esc(g.name)}</h2><span class="tag">${g.members.length}/8</span></div>
      ${g.admin ? `<div class="code sm"><b>${esc(g.code)}</b><span>Codice del gruppo · chi lo usa entra solo se approvi</span></div>
        <button class="btn ghost" data-a="grp-share" data-id="${id}">${I('share')}Condividi codice</button>` : ''}
      ${g.admin && g.req.length ? `<div class="label">Richieste di ingresso</div><div class="card">${g.req.map(m => `<div class="row">${AV(m.name, null, '', m.uid)}<div class="fl"><b>${esc(m.name)}</b></div><button class="pill" data-a="decide" data-ok="0" data-id="${id}" data-uid="${m.uid}">Rifiuta</button><button class="pill ok" data-a="decide" data-ok="1" data-id="${id}" data-uid="${m.uid}">Accetta</button></div>`).join('')}</div>` : ''}
      <div class="label">Membri</div><div class="card">${g.members.map(m => `<div class="row">${AV(m.name, null, '', m.uid)}<div class="fl"><b>${esc(m.name)}${m.uid === st.uid ? ' (tu)' : ''}</b></div>${m.uid === g.adminUid ? '<span class="tag">Admin</span>' : g.admin ? `<button class="iconbtn sm" data-a="kick" data-id="${id}" data-uid="${m.uid}" aria-label="Rimuovi">${I('x')}</button>` : ''}</div>`).join('')}</div>
      <div class="card" style="margin-top:14px"><label class="row"><div class="fl"><b>Includi negli SOS</b><span>${g.on ? 'Il gruppo riceve i tuoi SOS' : 'Il gruppo non riceve i tuoi SOS'}</span></div><input type="checkbox" class="switch" data-mute="${id}" ${g.on ? 'checked' : ''}></label></div>
      <button class="btn ghost" data-a="open" data-id="${id}">${I('chat')}Chat del gruppo</button>
      ${g.admin ? `<button class="btn danger" data-a="delgroup" data-id="${id}">Elimina gruppo</button>` : `<button class="btn danger" data-a="leave" data-id="${id}">Esci dal gruppo</button>`}`, 'group:' + id);
  }
  $('#sheet').addEventListener('change', async e => {
    if (e.target.dataset.pref) { onPref(e); if (curSheet === 'sos-set') { const y = $('#sheet').scrollTop; sheetSosSet(); $('#sheet').scrollTop = y; } return; }
    const id = e.target.dataset.mute; if (!id) return;
    try { await api.setMuted(st.uid, id, !e.target.checked); } catch (x) { toast(errMsg(x)); e.target.checked = !e.target.checked; }
  });
  const sheetReset = em => openSheet(`<h2>Nuova password</h2><p class="sub">Ti abbiamo inviato un codice a <b>${esc(em)}</b>. Inseriscilo qui insieme alla nuova password.</p>
    <label class="field"><span>Codice ricevuto</span><input id="rs-code" class="codein" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="123456"></label>
    <label class="field"><span>Nuova password</span><input id="rs-pwd" type="password" autocomplete="new-password" placeholder="Almeno 8 caratteri"></label>
    <button class="btn" data-a="reset-confirm" data-email="${esc(em)}">Salva password</button>`, 'reset');
  const sheetPhone = () => openSheet(`<h2>Il tuo telefono</h2><p class="sub">Compare solo a chi riceve un tuo SOS, per chiamarti subito.</p>
    <label class="field"><input id="ph-in" type="tel" inputmode="tel" maxlength="20" placeholder="+39 333 123 4567" value="${esc(st.p.phone || '')}"></label>
    <button class="btn" data-a="phone-save">Salva</button>`, 'phone');
  const inviteText = c => `Ti aggiungo alla mia cerchia su Vicina, l'app SOS. Inserisci questo codice nell'app: ${c}`;

  /* ================= assistente (IA gratuita con riserve) ================= */
  // Più conversazioni, salvate sull'account (tabelle ai_chats / ai_messages). Se il server non è aggiornato restano su questo telefono.
  // L'assistente non vede posizione, foto o chat.
  const AI_KEY = () => 'ai:' + (st.uid || 'anon');          // vecchia conversazione unica (≤ 3.0)
  const AIL_KEY = () => 'aichats:' + (st.uid || 'anon');    // riserva locale
  let aiMsgs = [], aiBusy = false, aiLeft = null;
  const ai = { chats: null, cur: null, title: '', local: false, q: '' };
  const aiLocalDb = () => { try { return JSON.parse(ls.get(AIL_KEY()) || '[]'); } catch { return []; } };
  const aiLocalSave = l => ls.set(AIL_KEY(), JSON.stringify(l.slice(0, 50)));
  const aiStore = {
    async list() {
      if (!ai.local) { try { return await api.aiChats(); } catch (e) { console.warn('chat ia', e); ai.local = true; } }
      return aiLocalDb().map(c => ({ id: c.id, title: c.title, at: c.at })).sort((a, b) => b.at - a.at);
    },
    async msgs(id) {
      if (!ai.local && !String(id).startsWith('l_')) return api.aiMessages(id);
      return (aiLocalDb().find(c => c.id === id)?.msgs) || [];
    },
    async create(title) {
      if (!ai.local) { try { return await api.aiNew(title); } catch (e) { console.warn('nuova chat ia', e); ai.local = true; } }
      const id = 'l_' + Date.now().toString(36), l = aiLocalDb(); l.unshift({ id, title, at: Date.now(), msgs: [] }); aiLocalSave(l); return id;
    },
    async add(id, role, text) {
      if (!String(id).startsWith('l_')) return api.aiAdd(id, role, text).catch(e => console.warn('salva ia', e));
      const l = aiLocalDb(), c = l.find(x => x.id === id); if (!c) return;
      c.msgs.push({ role, text, at: Date.now() }); c.msgs = c.msgs.slice(-200); c.at = Date.now(); aiLocalSave(l);
    },
    async del(id) {
      if (!String(id).startsWith('l_')) return api.aiDelete(id);
      aiLocalSave(aiLocalDb().filter(c => c.id !== id));
    }
  };
  // la conversazione unica delle versioni precedenti diventa la prima chat salvata
  async function aiMigrate() {
    let old; try { old = JSON.parse(ls.get(AI_KEY()) || '[]').filter(m => m.role === 'user' || m.role === 'model'); } catch { old = []; }
    if (!old.length) return;
    ls.del ? ls.del(AI_KEY()) : ls.set(AI_KEY(), '[]');
    try { const id = await aiStore.create((old.find(m => m.role === 'user')?.text || 'Conversazione').slice(0, 60)); for (const m of old) await aiStore.add(id, m.role, m.text); } catch (e) { console.warn('migra ia', e); }
  }
  const dayLabel = ms => {
    const d = new Date(ms), t = new Date(); t.setHours(0, 0, 0, 0); const k = Math.floor((t - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
    return k <= 0 ? 'Oggi' : k === 1 ? 'Ieri' : k < 7 ? 'Questa settimana' : k < 31 ? 'Questo mese' : d.toLocaleDateString(curLang(), { month: 'long', year: 'numeric' });
  };
  async function openAIList(how = 'in-push') {
    show('s-ailist', how); rAIList();
    await aiMigrate();
    ai.chats = await aiStore.list().catch(() => []); rAIList();
  }
  function rAIList() {
    const box = $('#ail-body'); if (!box) return;
    const q = ai.q.trim().toLowerCase(), list = (ai.chats || []).filter(c => !q || (c.title || '').toLowerCase().includes(q));
    let html = `<label class="v4-search">${I('search')}<input id="ail-q" type="search" placeholder="Cerca nelle chat" value="${esc(ai.q)}"></label>`;
    if (ai.chats == null) html += `<p class="note">Carico le tue chat…</p>`;
    else if (!list.length) html += `<p class="note">${q ? 'Nessuna chat trovata' : 'Non hai ancora chat con l\'assistente.'}</p>`;
    else {
      let last = '';
      for (const c of list) {
        const g = dayLabel(c.at); if (g !== last) { html += `<div class="label">${esc(g)}</div>`; last = g; }
        html += `<div class="ail-item" data-id="${esc(c.id)}"><button class="ail-del" data-a="ai-del" data-id="${esc(c.id)}" aria-label="Elimina la chat">${I('trash')}<span>Elimina</span></button>
          <button class="ail-row" data-a="ai-open" data-id="${esc(c.id)}"><i class="ic-dot gray">${I('chat')}</i><div class="fl"><b translate="no">${esc(c.title || 'Nuova chat')}</b><span>${esc(when(c.at))}</span></div>${I('chev', 'chev')}</button></div>`;
      }
    }
    if (ai.local) html += `<p class="note">Le chat sono salvate solo su questo telefono: per salvarle sull'account esegui aggiornamento-3.1.sql su Supabase.</p>`;
    box.innerHTML = html;
    const qi = $('#ail-q'); qi.oninput = () => { ai.q = qi.value; const pos = qi.selectionStart; rAIList(); const n = $('#ail-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch {} };
    box.querySelectorAll('.ail-item').forEach(swipeRow);
  }
  // scorri a sinistra per mostrare «Elimina»
  function swipeRow(item) {
    const row = item.querySelector('.ail-row'); let x0 = null, y0 = 0, dx = 0, drag = false;
    row.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; dx = 0; drag = false; row.style.transition = 'none'; });
    row.addEventListener('pointermove', e => {
      if (x0 == null) return; const mx = e.clientX - x0;
      if (!drag && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(e.clientY - y0)) { drag = true; item.classList.add('sw'); try { row.setPointerCapture(e.pointerId); } catch {} }
      if (!drag) return; const base = item.classList.contains('open') ? -96 : 0; dx = Math.max(-140, Math.min(0, base + mx)); row.style.transform = `translateX(${dx}px)`;
    });
    const end = () => {
      if (x0 == null) return; x0 = null; row.style.transition = ''; row.style.transform = ''; setTimeout(() => item.classList.remove('sw'), 300);
      if (drag) { document.querySelectorAll('.ail-item.open').forEach(o => o !== item && o.classList.remove('open')); item.classList.toggle('open', dx < -48); row.dataset.swiped = '1'; setTimeout(() => delete row.dataset.swiped, 50); }
    };
    row.addEventListener('pointerup', end); row.addEventListener('pointercancel', end);
  }
  async function openAIChat(id) {
    ai.cur = id || null; aiMsgs = []; aiLeft = null;
    const c = (ai.chats || []).find(x => x.id === id); ai.title = c?.title || '';
    $('#ai-title').textContent = ai.title || 'Nuova chat';
    $('#ai-sub').textContent = ai.local ? 'Salvata su questo telefono' : 'Salvata sul tuo account';
    show('s-ai', 'in-push'); rAI();
    if (id) { try { aiMsgs = await aiStore.msgs(id); } catch (e) { toast(errMsg(e)); } if (ai.cur === id) rAI(); }
  }
  async function aiDelete(id) {
    if (!(await dialog({ title: 'Eliminare la chat?', text: 'La conversazione sarà cancellata da tutti i tuoi telefoni.', ok: 'Elimina', danger: true }))) { $$('.ail-item.open').forEach(o => o.classList.remove('open')); return; }
    try { await aiStore.del(id); ai.chats = (ai.chats || []).filter(c => c.id !== id); rAIList(); native.haptic('light'); toast('Chat eliminata'); } catch (e) { toast(errMsg(e)); }
  }
  const DANGER = /(aiuto|pericolo|mi segu|seguit|pedin|aggredi|aggression|minacc|picchi|violen|ferit|sangue|svenut|non respira|stupr|molest|rapin|ho paura|mi stanno|mi vuole|mi ha toccat)/i;
  const AI_CHIPS = ['Come aggiungo una persona alla cerchia?', 'Mi sento seguita/o: cosa faccio?', 'Perché non mi arrivano le notifiche?', "Cosa succede quando premo SOS?"];
  const mdLite = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\n)- (.+)/g, '$1• $2').replace(/\n/g, '<br>');
  function openAI() { openAIChat(null); aiMigrate().then(() => aiStore.list()).then(l => { ai.chats = l; }).catch(() => {}); }
  // nome da mostrare nei saluti: profilo, poi nome dell'account (Google), poi niente
  const myFirst = () => (st.p?.name || st.meta?.given_name || st.meta?.full_name?.split(' ')[0] || st.meta?.name?.split(' ')[0] || '').trim();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let aiRec = null;
  function aiDictate() {
    if (!SR) return;
    if (aiRec) { try { aiRec.stop(); } catch {} return; }
    try {
      aiRec = new SR(); aiRec.lang = locale(); aiRec.interimResults = true;
      const inp = $('#ai-txt'), base = inp.value ? inp.value + ' ' : '';
      $('#ai-mic').classList.add('on');
      aiRec.onresult = e => { inp.value = base + [...e.results].map(r => r[0].transcript).join(''); };
      aiRec.onend = aiRec.onerror = () => { aiRec = null; $('#ai-mic').classList.remove('on'); };
      aiRec.start();
    } catch { aiRec = null; $('#ai-mic').classList.remove('on'); }
  }
  setTimeout(() => { const m = $('#ai-mic'); if (m) m.hidden = !SR; });
  const AI_SUGG = [['Mi sento seguita/o: cosa faccio?', 'shield', 'red'], ['Come aggiungo una persona?', 'plus', 'violet'], ['Perché non mi arrivano le notifiche?', 'siren', 'amber']];
  function rAI() {
    const box = $('#ai-msgs'), empty = !aiMsgs.length && !aiBusy;
    $('#s-ai').classList.toggle('ai4-empty', empty);
    const tt = $('#ai-ttl'); if (tt) tt.hidden = empty;
    if (empty) {
      const nm = myFirst();
      box.innerHTML = `<div class="ai4-hero"><span class="ai4-logo" aria-hidden="true">${I('ai')}</span>
        <h1 class="ai4-greet"><span>${G() === GG.m ? 'Bentornato' : 'Bentornata'}${nm ? ',' : ''}</span>${nm ? `<br><b translate="no">${esc(nm)}</b>` : ''}</h1>
        <p class="ai4-q">Come posso aiutarti oggi?</p>
        <div class="ai4-sugg">${AI_SUGG.map(([q, ic, c]) => `<button class="ai4-sug" data-a="ai-chip" data-q="${esc(q)}"><i class="sq ${c}">${I(ic)}</i><span>${esc(q)}</span>${I('chev', 'chev')}</button>`).join('')}</div></div>`;
      return;
    }
    box.innerHTML = aiMsgs.map(m => m.role === 'user' ? `<div class="msg me" translate="no">${esc(m.text)}</div>`
      : m.role === 'danger' ? `<div class="msg danger"><b>Se sei in pericolo adesso, non aspettare la risposta:</b> tieni premuto SOS o chiama il 112. Per violenza o stalking c'è anche il 1522, gratis e attivo 24 ore su 24.<div class="row2"><button class="btn red" data-a="ai-sos">${I('alert')}Vai all'SOS</button><a class="btn ghost" href="tel:112">${I('phone')}112</a></div></div>`
      : m.role === 'err' ? `<div class="msg err">${mdLite(m.text)}<button class="chip" data-a="ai-diag">Verifica collegamento</button></div>`
      : m.role === 'local' ? `<div class="ai-row"><span class="ai-orb" aria-hidden="true"></span><div class="msg bot"><span class="ai-tag">Guida integrata</span>${mdLite(m.text)}</div></div>`
      : `<div class="ai-row"><span class="ai-orb" aria-hidden="true"></span><div class="msg bot" translate="no">${mdLite(m.text)}</div></div>`).join('')
      + (aiBusy ? `<div class="ai-row"><span class="ai-orb spin" aria-hidden="true"></span><div class="ai-think"><i></i><i></i><i></i></div></div>` : '')
      + (aiLeft != null && aiLeft <= 5 ? `<div class="ai-left">Messaggi rimasti oggi: ${aiLeft}</div>` : '');
    box.scrollTop = 1e9;
  }
  // Risposte di riserva, già dentro l'app: se il server dell'IA non risponde l'utente riceve comunque un aiuto utile.
  const AI_LOCAL = [
    [/(segu|pedin|paura|pericol|minacc|aggredi|aggression|violen|molest|stalk)/i, "**Se sei in pericolo adesso: tieni premuto SOS o chiama il 112.**\n- Vai verso un posto affollato e illuminato: un bar, un negozio, una farmacia.\n- Chiama qualcuno e resta al telefono mentre cammini.\n- Non andare a casa se pensi di essere seguita/o: aspetta in un luogo sicuro.\n- Per violenza o stalking c'è il **1522**, gratis e attivo 24 ore su 24."],
    [/(malore|svenut|non respira|ferit|sangue|infarto|incident)/i, "**Chiama subito il 112** e segui le indicazioni dell'operatore.\n- Se puoi, tieni premuto SOS: la tua cerchia riceve la posizione.\n- Non spostare la persona ferita se non è in pericolo immediato."],
    [/(aggiung|invit|codice|cerchia|amic|partner|grupp)/i, "Vai nella scheda **Cerchia** e tocca **+**:\n- **Invita** crea un codice di 6 caratteri valido 10 minuti: mandalo con **Condividi**;\n- se hai ricevuto un codice scegli **Ho un codice**.\nNei gruppi (fino a 8 persone) l'admin deve approvare chi entra."],
    [/(notific|non arriv|push|suon)/i, "Controlla questi punti:\n- **Impostazioni → Permessi**: le notifiche devono essere attive;\n- su Android togli Vicina dal **risparmio batteria** e attiva il canale **SOS**;\n- su iPhone, con la versione beta, gli SOS arrivano quando l'app è aperta."],
    [/(mappa|posizion|dove|live|gps|raggiung)/i, "Nella scheda **Mappa** vedi la posizione live di chi ha chiesto aiuto e il percorso fatto.\n- **Raggiungi** apre le indicazioni in **Apple Mappe** su iPhone e in **Google Maps** su Android.\n- La posizione si aggiorna finché la persona tocca **Sono al sicuro**."],
    [/(vocal|audio|microfon|registr)/i, "Dopo aver mandato l'SOS, nella schermata **SOS attivo** tocca **Registra un vocale**, parla e premi **Invia** (massimo 60 secondi).\nÈ facoltativo: tutta la tua cerchia lo può ascoltare."],
    [/(sicur|sto bene|chiud|annull|ferm)/i, "Quando sei al sicuro tocca **Sono al sicuro** nella schermata SOS attivo: tutti vengono avvisati e la posizione live si ferma.\nPrima che l'allarme parta puoi toccare **Annulla**."],
    [/(foto|fotocamer)/i, "Durante l'SOS l'app scatta in automatico una foto con la fotocamera posteriore e una con quella frontale. Le foto si cancellano da sole dopo 7 giorni."],
    [/(\bsos\b|allarme|premo|pulsante|cosa succede)/i, "Tieni premuto il pulsante **SOS** per 1,5 secondi:\n- parte subito l'allarme con la tua posizione a tutta la cerchia;\n- l'app scatta due foto (davanti e dietro);\n- la posizione resta **live** finché non tocchi **Sono al sicuro**;\n- se vuoi, puoi registrare un **messaggio vocale** che sentono tutti."],
    [/(account|password|elimin|esci|telefono|numero)/i, "In **Impostazioni** trovi il tuo telefono (lo vede solo chi riceve un tuo SOS), i permessi, **Esci** ed **Elimina account**. Se hai dimenticato la password, nella schermata di accesso tocca **Password dimenticata**."]
  ];
  const aiLocal = t => (AI_LOCAL.find(([re]) => re.test(t)) || [null, "Posso aiutarti con l'uso di Vicina e con la tua sicurezza. Prova a chiedermi ad esempio: \"come funziona l'SOS?\", \"come aggiungo una persona?\" o \"cosa faccio se mi sento seguita?\".\nIn emergenza tieni premuto **SOS** o chiama il **112**."])[1];

  async function sendAI(text) {
    text = (text || '').trim(); if (!text || aiBusy) return;
    $('#ai-txt').value = '';
    if (!ai.cur) {   // prima domanda: nasce la chat, col titolo preso dalla domanda
      const title = text.replace(/\s+/g, ' ').slice(0, 60);
      try { ai.cur = await aiStore.create(title); ai.title = title; $('#ai-title').textContent = title; $('#ai-sub').textContent = ai.local ? 'Assistente · salvata su questo telefono' : 'Assistente · salvata sul tuo account'; ai.chats = [{ id: ai.cur, title, at: Date.now() }, ...(ai.chats || [])]; }
      catch (e) { console.warn('chat ia', e); }
    }
    const chatId = ai.cur;
    aiMsgs.push({ role: 'user', text }); if (chatId) aiStore.add(chatId, 'user', text);
    if (DANGER.test(text)) { aiMsgs.push({ role: 'danger' }); native.vibrate(200); }
    aiBusy = true; rAI();
    try {
      const history = aiMsgs.filter(m => m.role === 'user' || m.role === 'model').slice(-12).map(m => ({ role: m.role, text: m.text }));
      const r = await api.askAI(history);
      aiMsgs.push({ role: 'model', text: r.reply }); aiLeft = r.left ?? null; if (chatId) aiStore.add(chatId, 'model', r.reply);
    } catch (e) {
      console.warn('assistente', e);
      // risposta di riserva + spiegazione dell'errore (non salvata: al prossimo invio si riprova il server)
      const lt = aiLocal(text); aiMsgs.push({ role: 'local', text: lt }); if (chatId) aiStore.add(chatId, 'local', lt);
      aiMsgs.push({ role: 'err', text: (e?.message || "L'assistente online non risponde.") + ' Ti ho risposto con la guida integrata.' });
    }
    aiBusy = false; if (chatId) { const c = (ai.chats || []).find(x => x.id === chatId); if (c) c.at = Date.now(); } if (ai.cur === chatId) rAI();
  }
  async function diagAI(btn) {
    await busy(btn, async () => {
      let r; try { r = await api.diagAI(); } catch (e) { r = { ok: false, errore: e?.message || 'nessuna risposta' }; }
      const righe = r.errore ? [r.errore]
        : [r.ok ? 'Collegamento riuscito: l\'assistente risponde.' : 'Il server risponde ma nessuna IA funziona.',
           'Configurati: ' + ((r.configurati || []).join(', ') || 'nessuno'),
           ...Object.entries(r.prove || {}).map(([k, v]) => k + ': ' + v),
           ...(r.contatore && r.contatore !== 'ok' ? ['Contatore: ' + r.contatore] : []),
           ...(r.consiglio ? [r.consiglio] : [])];
      aiMsgs.push({ role: r.ok ? 'local' : 'err', text: righe.join('\n') });
      rAI();
    });
  }
  $('#ai-txt').onkeydown = e => { if (e.key === 'Enter') sendAI($('#ai-txt').value); };

  // messaggio rapido: in tutte le chat della cerchia (e via SMS se richiesto)
  async function quickSendAll(text, { sms } = {}) {
    let n = 0;
    for (const c of convs()) { try { await api.sendText(c.id, st.uid, text); n++; } catch (e) { console.warn('rapido', e); } }
    if (sms && smsOn().length) { await smsDeliver(text, { auto: true }); n += smsOn().length; }
    return n;
  }
  /* ================= azioni (delegazione) ================= */
  tools = createTools({
    $, I, esc, toast, openSheet, closeSheet, native, ls, prefs, savePrefs, hhmm, mapsLink, wait,
    sos: () => { if (st.sosMine) { tab('home'); toast('Il tuo SOS è già attivo'); return Promise.resolve(); } return trigger(); },
    canSos: () => !!st.uid && canSos(), male: () => G() === GG.m, uid: () => st.uid, profile: () => st.p,
    showTools: () => tab('tools'),
    hasSms: () => smsOn().length > 0,
    micBlocked: () => micBlocked(),
    quickSend: (t, o) => quickSendAll(t, o)
  });
  extra = createExtra({
    $, I, esc, toast, openSheet, closeSheet, native, ls, prefs, savePrefs, hhmm, mapsLink, uid: () => st.uid, profile: () => st.p,
    smsList: () => smsList(),
    quickSend: (t, o) => quickSendAll(t, o),
    confirm: (title, text, ok) => dialog({ title, text, ok, cancel: 'No' }),
    places: api.places ? (lat, lng) => api.places(lat, lng) : null,
    showSafeOnMap: () => { prefs.mapSafe = true; savePrefs(); safeFly = true; tab('map'); if (mapApi) { safeFly = false; mapSafe(true); } },
    async status() { let perm = {}; try { perm = await native.permState(); } catch {} return { perm, circle: recipients().size + smsOn().length, sms: smsOn().length, phone: st.p?.phone || '' }; }
  }, tools);
  tools.setExtra(extra);
  extra.onSafeUpdate(() => { if (safeOn()) mapSafe(); });
  tools.setExtra(createMore({
    $, I, esc, toast, openSheet, closeSheet, native, ls, mapsLink, hhmm, uid: () => st.uid, profile: () => st.p,
    smsList: () => smsList(), quickSend: (t, o) => quickSendAll(t, o), simulate: () => simulateSos()
  }, tools, extra));
  tools.setExtra(createMore2({
    $, I, esc, toast, openSheet, closeSheet, native, ls, mapsLink, hhmm, uid: () => st.uid,
    smsList: () => smsList(), quickSend: (t, o) => quickSendAll(t, o)
  }, tools, extra));
  lock = createLock({
    $, I, esc, toast, openSheet, closeSheet, native, ls, prefs, savePrefs,
    dialog: o => dialog(o),
    ready: () => !!(st.uid && st.p && !$('#s-setup').classList.contains('on')),
    sos: async () => {
      for (let i = 0; i < 40 && !(st.uid && st.p && linksLoaded); i++) await wait(250);   // all'avvio: aspetta account e cerchia (max 10 s)
      if (st.sosMine || sending) return; if (!canSos()) { toast('Nessuno nella cerchia: chiama il 112'); return; } trigger();
    },
    logout: () => api.signOut().catch(() => {}),
    refresh: () => rMe(),
    afterOffer: () => { const f = lockAfter; lockAfter = null; f?.(); },
    onUnlock: () => { intro.start(); if (glass.supported) syncGlass(true); setTimeout(() => appello?.checkIncoming(), 600); }
  });
  if (api.demo) window.__vicinaDemo = api;   // solo modalità demo: per provare l'appello ricevuto
  // Appello «State tutti bene?» (appello.js)
  appello = createAppello({
    $, I, esc, toast, native, api, AV, hhmm, wait, errMsg, dialog: o => dialog(o),
    uid: () => st.uid, myName: () => `${st.p?.name || ''} ${st.p?.surname || ''}`.trim() || 'Tu', myPos: () => st.myPos || null,
    canCheck: () => recipients().size > 0, recipientsCount: () => recipients().size, addPeople: () => sheetAdd(),
    openSheet: (h, k) => openSheet(h, k), closeSheet: () => closeSheet(), curSheet: () => curSheet, quiet: () => !!prefs.quiet,
    nameOf: u => st.links.find(l => l.other === u)?.otherName || st.groups.flatMap(g => g.members).find(m => m.uid === u)?.name || '',
    chatWith: u => st.links.find(l => l.other === u)?.id || '', openChat: id => openThread(id), avatar: u => avUrl(u),
    wake: () => intro.done(true), refresh: () => rHome(),
    busy: () => !!(sending || st.sosMine || $('#ov-in').classList.contains('on') || $('#ov-send').classList.contains('on') || lock?.locked?.() || !st.p || $('#s-setup').classList.contains('on')),
    sos: () => { if (st.sosMine || sending) return; if (!canSos()) return toast('Aggiungi qualcuno alla cerchia: in pericolo chiama il 112'); trigger(); }
  });
  // Interprete d'emergenza (interprete.js): frasi pronte in italiano lette ad alta voce
  tools.setExtra(createInterprete({ $, I, esc, toast, native, openSheet: (h, k) => openSheet(h, k), closeSheet: () => closeSheet(), showOv: (...a) => tools.h.showOv(...a), closeOv: () => tools.h.closeOv() }));
  // Centrale di soccorso (centrale.js): diretta, walkie-talkie, soccorritori, scheda 112, prove
  centrale = createCentrale({
    $, I, esc, toast, native, api, AV, hhmm, wait, errMsg, dialog: o => dialog(o),
    uid: () => st.uid, myName: () => `${st.p?.name || ''} ${st.p?.surname || ''}`.trim() || 'Io', myPhone: () => st.p?.phone || '',
    myPos: () => st.myPos || null, getPos: () => native.getPos().catch(() => null), sosMine: () => st.sosMine, sosIn: () => st.sosIn,
    sosById: id => api.mySos?.().then(l => l.find(x => x.id === id)).catch(() => null),
    prefs: () => prefs, quiet: () => !!prefs.quiet, avatar: u => avUrl(u), medical: () => tools?.medicalLine() || '',
    openSheet: (h, k) => openSheet(h, k), closeSheet: () => closeSheet(), mapRefresh: () => { rMap(); if (homeApi) homeApi.setData({ me: st.myPos, people: mapPeople() }); },
    reverse: (lat, lng) => reverseAddr(lat, lng),
    firstAudio: (sosId, path) => { if (st.sosMine?.id === sosId && !st.sosMine.audio && voice.sentFor !== sosId) api.call('attachSosAudio', { sosId, path }).then(() => { voice.sentFor = sosId; rVoice(); }).catch(() => {}); }
  });
  // indirizzo da coordinate (Photon, dati OpenStreetMap): per la scheda del 112
  async function reverseAddr(lat, lng) {
    const ctl = new AbortController(); const tt = setTimeout(() => ctl.abort(), 5000);
    try {
      const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=it&limit=1`, { signal: ctl.signal });
      const f = (await r.json())?.features?.[0]?.properties; if (!f) return '';
      const street = [f.street || (f.type === 'street' ? f.name : ''), f.housenumber].filter(Boolean).join(' ');
      const place = f.name && f.name !== f.street && f.type !== 'street' && f.type !== 'house' ? f.name : '';
      return [place, street, [f.postcode, f.city || f.town || f.village || f.county].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    } catch { return ''; } finally { clearTimeout(tt); }
  }
  // blocco dell'app: la schermata del codice compare per prima, prima ancora del video di apertura
  if (intro.lockedAtBoot && lock.enabled()) lock.show('start'); else intro.start();
  tools.setExtra(createMore3({
    $, I, esc, toast, openSheet, closeSheet, native, ls, mapsLink, hhmm, uid: () => st.uid, profile: () => st.p,
    smsList: () => smsList(), quickSend: (t, o) => quickSendAll(t, o),
    sos: () => { if (st.sosMine) return Promise.resolve(); if (!canSos()) { toast('Aggiungi qualcuno alla cerchia: in pericolo chiama il 112'); return Promise.resolve(); } return trigger({ silent: true }); }
  }, tools, extra));

  /* ================= link vicina:// (scorciatoie, widget, Comandi) ================= */
  let pendingLink = null, pendingAdd = null, lastLink = { u: '', t: 0 };
  native.vx?.onUrl?.(url => {
    if (!/^vicina:/i.test(url || '')) return;
    if (/^vicina:\/\/auth/i.test(url)) { native.closeAuth?.(); api.oauthFinish?.(url).catch(e => toast(oauthMsg(e))); return; }
    if (/^vicina:\/\/sso/i.test(url)) {
      if (url === lastLink.u && Date.now() - lastLink.t < 4000) return;
      lastLink = { u: url, t: Date.now() };
      const go = () => ssoAsk(url);
      if (st.uid && st.p) go(); else { pendingAdd = go; toast('Accedi a Vicina: poi confermi l’accesso all’altra app'); }
      return;
    }
    if (url === lastLink.u && Date.now() - lastLink.t < 4000) return;
    if (/[?&]d=/.test(url)) extraLink(url);
    if (/^vicina:\/\/extra/i.test(url)) { lastLink = { u: url, t: Date.now() }; if (st.uid && st.p) openExtraScreen(); return; }
    lastLink = { u: url, t: Date.now() };
    const addCode = /^vicina:\/\/add\//i.test(url) ? parseInvite(url) : null;
    if (addCode) {
      const go = () => dialog({ title: 'Collegarti con questa persona?', text: `Hai aperto un invito di Vicina (codice ${addCode}). Se confermi entrate nella stessa cerchia.`, ok: 'Collegami', cancel: 'No' }).then(ok => ok && redeemCode(addCode));
      if (st.uid && st.p) go(); else pendingAdd = go;
      return;
    }
    if (st.uid && st.p && curScreen !== 's-load' && !curScreen.startsWith('s-setup')) extra.handleUrl(url); else pendingLink = url;
  });
  const shortcutItems = () => prefs.disguise
    ? [{ id: 'sos', title: 'Segnale', url: 'vicina://sos', icon: 'circle.fill' }, { id: 'siren', title: 'Suono', url: 'vicina://siren', icon: 'speaker.wave.2.fill' }, { id: 'walk', title: 'Percorso', url: 'vicina://walk', icon: 'map' }, { id: 'fake', title: 'Chiamata', url: 'vicina://fake', icon: 'phone' }]
    : [{ id: 'sos', title: 'SOS', sub: '5 secondi per annullare', url: 'vicina://sos', icon: 'exclamationmark.triangle.fill' }, { id: 'siren', title: 'Sirena', url: 'vicina://siren', icon: 'speaker.wave.3.fill' }, { id: 'walk', title: 'Accompagnami', url: 'vicina://walk', icon: 'figure.walk' }, { id: 'fake', title: 'Finta chiamata', url: 'vicina://fake', icon: 'phone.fill' }];
  native.vx?.setShortcuts?.(shortcutItems());

  /* ================= modalità anonima ================= */
  async function setDisguise(on, input) {
    if (on) {
      const ok = await dialog({ title: 'Anonimizzare Vicina?', text: `L'icona diventa una nuvoletta celeste, i colori diventano blu e spariscono le parole «SOS», «allarme» e simili, anche dalle notifiche. Tutte le funzioni restano uguali. ${native.platform === 'ios' ? 'iPhone ti mostrerà un avviso sul cambio di icona.' : 'Su Android l\'icona sulla schermata Home può sparire per un attimo: se serve, rimettila dall\'elenco delle app.'}`, ok: 'Anonimizza', cancel: 'Annulla' });
      if (!ok) { prefs.disguise = false; savePrefs(); if (input) input.checked = false; return; }
    }
    prefs.disguise = !!on; savePrefs();
    const r = await dz.apply(on, { fromUser: true });
    native.vx?.setShortcuts?.(shortcutItems());
    rMe();
    if (r?.icon === false && native.vx?.native) setTimeout(() => dz.syncIcon(), 1500);   // iPhone: secondo tentativo per l'icona
    toast(on ? (r?.icon === false ? 'Fatto. L\'icona si sistema da sola alla prossima apertura' : 'Fatto: Vicina ora è anonima') : (r?.icon === false ? 'Tema normale ripristinato. L\'icona torna normale alla prossima apertura' : 'Tema normale ripristinato'));
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-a]'); if (!t) return;
    const a = t.dataset.a, id = t.dataset.id;
    { const tl = toolCatalog().find(x => x[0] === a); if (tl) lastTool = { tl, at: Date.now() }; }
    try {
      if (lock && await lock.handle(a, t)) return;
      if (appello && await appello.handle(a, t)) return;
      if (centrale && await centrale.handle(a, t)) return;
      if (await tools.handle(a, t)) return;
      switch (a) {
        case 'wel-start': ls.set('seen', '1'); authMode('up'); show('s-auth'); break;
        case 'wel-login': ls.set('seen', '1'); authMode('in'); show('s-auth'); break;
        case 'auth-back': show('s-wel'); break;
        case 'pw-toggle': $('#pwd').type = $('#pwd').type === 'password' ? 'text' : 'password'; break;
        case 'auth-go': await doAuth(t); break;
        case 'oauth': await oauthGo(t); break;
        case 'auth-reset': {
          const em = $('#email').value.trim(); if (!em) return toast('Scrivi prima la tua email');
          await busy(t, async () => {
            try { await api.resetPassword(em); sheetReset(em); } catch (x) { toast(AE[x.code] || ('Invio non riuscito: ' + (x.message || x.code))); }
          });
          break;
        }
        case 'reset-confirm': {
          const code = $('#rs-code').value.trim(), pw = $('#rs-pwd').value;
          if (!/^\d{6,10}$/.test(code)) return toast('Inserisci il codice ricevuto via email');
          if (pw.length < 8) return toast('La nuova password deve avere almeno 8 caratteri');
          await busy(t, async () => {
            try { await api.confirmReset(t.dataset.email, code, pw); closeSheet(); toast('Password aggiornata'); }
            catch (x) { toast(AE[x.code] || errMsg(x)); }
          });
          break;
        }
        case 'setup-back':
          if (st.setup > 1) setup(st.setup - 1);
          else if (await dialog({ title: 'Uscire?', text: 'Potrai completare il profilo al prossimo accesso.', ok: 'Esci' })) await api.signOut();
          break;
        case 'setup-profile': {
          const dob = $('#pd').value, d = new Date(dob), n = new Date();
          let age = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) age--;
          if (isNaN(age) || age < 14) return toast('Per usare Vicina servono almeno 14 anni');
          const phone = $('#pp').value.trim();
          if (phone && !/^\+?[\d\s.-]{6,20}$/.test(phone)) return toast('Numero di telefono non valido');
          draft = { ...draft, name: $('#pn').value.trim(), surname: $('#ps').value.trim(), dob, phone };
          await busy(t, async () => {
            const data = { name: draft.name, surname: draft.surname, dob, gender: draft.gender, phone: phone || '' };
            if (!st.p) { await api.createProfile(st.uid, data); if (termsOk(null)) api.call('acceptTerms', { version: TERMS_VERSION }).catch(() => {}); } else await api.updateProfile(st.uid, { phone: data.phone });
            st.p = { ...data }; startData(); await refreshPerms(); setup(2);
          });
          break;
        }
        case 'setup-perms': await busy(t, async () => { await native.requestPerms(); await refreshPerms(); await registerPush(); }); ls.set('permAsked', '1'); setup(3); break;
        case 'setup-skip-perms': setup(3); break;
        case 'setup-done': { ls.set('setup:' + st.uid, '1'); const go = () => { if (!ls.get('guideSeen')) openGuide(); else tab('home'); }; lockAfter = go; if (!lock.offerAfterSetup()) { lockAfter = null; go(); } break; }
        case 'tab': closeSheet(); tab(t.dataset.tab); break;
        case 'add': sheetAdd(); break;
        case 'sms-add': sheetSms(null); setTimeout(() => $('#sm-name')?.focus(), 300); break;
        case 'sms-edit': sheetSms(id); break;
        case 'sms-save': {
          const name = $('#sm-name').value.trim(), phone = normPhone($('#sm-phone').value), on = $('#sm-on').checked;
          if (!name) return toast('Scrivi un nome');
          if (!/^\+?\d{6,15}$/.test(phone)) return toast('Numero di telefono non valido');
          const l = smsList(), cid = t.dataset.id;
          if (l.some(x => x.phone === phone && x.id !== cid)) return toast('Questo numero c\'è già');
          if (cid) Object.assign(l.find(x => x.id === cid) || {}, { name, phone, on });
          else { if (l.length >= 10) return toast('Massimo 10 contatti SMS'); l.push({ id: rid().slice(0, 12), name, phone, on }); }
          smsSave(l); closeSheet(); render(); native.haptic('light');
          toast(on ? `${name} riceverà i tuoi SOS via SMS` : 'Contatto salvato');
          if (on) smsPermCheck();
          break;
        }
        case 'sms-del': {
          if (!(await dialog({ title: 'Rimuovere il contatto?', text: 'Non riceverà più i tuoi SOS via SMS.', ok: 'Rimuovi' }))) break;
          smsSave(smsList().filter(x => x.id !== id)); closeSheet(); render(); toast('Contatto rimosso'); break;
        }
        case 'sms-resend': {
          const pos = await native.getPos({ precise: true }) || lastSms.pos;
          await smsDeliver(smsText(pos, lastSms.links), { auto: true }).then(r => toast(r === 'sent' ? 'SMS inviati di nuovo' : 'Premi Invia in Messaggi'));
          break;
        }
        case 'sms-photos': {
          if (!lastSms.imgs.length) return toast('Nessuna foto da inviare');
          if (!(await native.shareImages(lastSms.imgs, smsText(lastSms.pos)))) toast('Condivisione non disponibile');
          break;
        }
        case 'invite': sheetInvite(t.dataset.k); break;
        case 'code': sheetCode(); setTimeout(() => $('#code-in')?.focus(), 300); break;
        case 'newgroup': sheetNewGroup(); break;
        case 'inv-copy': { const c = $('#inv-code').textContent; if (/^[A-Z0-9]{6}$/.test(c)) { await native.copy(c); toast('Codice copiato'); } break; }
        case 'inv-share': { const c = $('#inv-code').textContent; if (/^[A-Z0-9]{6}$/.test(c)) await native.share({ title: 'Vicina', text: inviteText(c) }); break; }
        case 'grp-share': { const g = groups().find(x => x.id === id); if (g) await native.share({ title: 'Vicina', text: `Entra nel gruppo "${g.name}" su Vicina con il codice: ${g.code}` }); break; }
        case 'redeem': {
          const c = ($('#code-in').value || '').trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(c)) return toast('Il codice ha 6 caratteri');
          await busy(t, () => redeemCode(c));
          break;
        }
        case 'qr-scan': closeSheet(); scanQr(); break;
        case 'mkgroup': {
          const n = $('#g-name').value.trim(); if (!n) return toast('Dai un nome al gruppo');
          await busy(t, async () => {
            const r = await api.call('createGroup', { name: n });
            if (groups().some(g => g.id === r.groupId)) sheetGroup(r.groupId);
            else openSheet(`<h2>${esc(n)}</h2><p class="sub">Gruppo creato. Preparo il codice di invito…</p>`, 'group:' + r.groupId);
          });
          break;
        }
        case 'person': sheetPerson(id); break;
        case 'grp': sheetGroup(id); break;
        case 'unlink':
          if (await dialog({ title: 'Rimuovere dalla cerchia?', text: 'Non riceverete più gli SOS l\'uno dell\'altro e la chat sarà cancellata.', ok: 'Rimuovi', danger: true })) { await api.call('removeLink', { linkId: id }); closeSheet(); toast('Rimosso dalla cerchia'); }
          break;
        case 'decide': await api.call('decideJoin', { groupId: id, uid: t.dataset.uid, accept: t.dataset.ok === '1' }); break;
        case 'kick': if (await dialog({ title: 'Rimuovere dal gruppo?', text: 'La persona non riceverà più gli SOS del gruppo.', ok: 'Rimuovi', danger: true })) await api.call('removeMember', { groupId: id, uid: t.dataset.uid }); break;
        case 'leave': if (await dialog({ title: 'Uscire dal gruppo?', text: 'Per rientrare servirà di nuovo l\'approvazione dell\'admin.', ok: 'Esci', danger: true })) { await api.call('removeMember', { groupId: id, uid: st.uid }); closeSheet(); } break;
        case 'delgroup': if (await dialog({ title: 'Eliminare il gruppo?', text: 'Il gruppo e la sua chat verranno cancellati per tutti.', ok: 'Elimina', danger: true })) { await api.call('deleteGroup', { groupId: id }); closeSheet(); } break;
        case 'open': closeSheet(); closeIncoming(); openThread(id); break;
        case 'cf': st.cf = t.dataset.k || 'all'; rCircle(); break;
        case 'home-tools': sheetHomeTools(); break;
        case 'open-extra': openExtraScreen(); break;
        case 'open-social': openSocialApp(); break;
        case 'so-back': sBack(); break;
        case 'so-open': if (!(await native.openApp?.(SOCIAL.pkg, '', SOCIAL.scheme + 'feed'))) native.openUrl(SOCIAL.web); break;
        case 'so-install': socialInstall(t); break;
        case 'x-back': xBack(); break;
        case 'x-open': openExtra(t.dataset.u || 'vicina'); break;
        case 'x-install': installExtra(t); break;
        case 'app-install': appInvite(t); break;
        case 'x-agg-ai': xAggAI(t); break;
        case 'ht-add': homeToolsEdit('add', t.dataset.k); break;
        case 'ht-del': homeToolsEdit('del', t.dataset.k); break;
        case 'ht-up': homeToolsEdit('up', t.dataset.k); break;
        case 'ht-back': htBack(); break;
        case 'ht-reset': homeToolsEdit('reset'); break;
        case 'prof': closeSheet(); openProfile(t.dataset.uid); break;
        case 'my-prof': openProfile(st.uid); break;
        case 't-prof': { const c = convs().find(x => x.id === st.open); if (!c) break; if (c.k === 'g') sheetGroup(c.id); else openProfile(c.uid); break; }
        case 'pf-back': profUid = null; if (profFrom && profFrom !== 's-prof' && $('#' + profFrom)) { if (profFrom === 's-thread' && st.open) show('s-thread', 'in-pop'); else if (TABS_BY_SCREEN[profFrom]) tab(TABS_BY_SCREEN[profFrom], 'in-pop'); else show(profFrom, 'in-pop'); } else tab(st.tab || 'circle', 'in-pop'); break;
        case 'av-zoom': zoomAvatar(t.dataset.uid); break;
        case 'pf-copy': await native.copy(t.dataset.v); native.haptic('light'); toast('Numero copiato'); break;
        case 'pf-loc': await profLoc(t.dataset.uid, id); break;
        case 'ed-open': openEdit(); break;
        case 'ed-cancel': ed = null; if (edFrom === 's-prof') show('s-prof', 'in-pop'); else tab('me', 'in-pop'); break;
        case 'ed-save': await edSave(t); break;
        case 'ed-banner': edPick('banner'); break;
        case 'ed-avatar': edPick('avatar'); break;
        case 'ed-banner-del': { const v = edVals(); ed.banner = null; ed.delBanner = true; rEdit(v); break; }
        case 'att-menu': { const m = $('#att-menu'); m.hidden = !m.hidden; t.classList.toggle('on', !m.hidden); break; }
        case 'att': $('[data-a="att-menu"]')?.classList.remove('on'); await attach(t.dataset.k); break;
        case 'img-open': { const im = t.querySelector('img'); const f = t.dataset.f || im?.dataset.f || Object.keys(fileCache).find(k => fileCache[k] === im?.src); if (f) openImage(f); break; }
        case 'file-open': await openFile(t.dataset.f, t.dataset.n); break;
        case 'vn-play': { const b = t.closest('.vn'); if (b) await vnPlay(b); break; }
        case 'loc-open': native.openUrl(mapsUrl(t.dataset.lat, t.dataset.lng)); break;
        case 'thread-back': st.open = null; tab(['home', 'chat'].includes(st.tab) ? 'circle' : st.tab, 'in-pop'); break;
        case 'send': sendText(); break;
        case 'send-cancel': break;
        case 'safe': await markSafe(t); break;
        case 'voice-start': await voiceStart(); break;
        case 'terms-read': showTerms('read'); break;
        case 'terms-full': showTerms('gate-read'); break;
        case 'terms-back': if (termsMode === 'gate-read') showTerms('gate'); else if (st.p) tab('me', 'in-pop'); else show('s-auth', 'in-pop'); break;
        case 'terms-accept': await acceptTerms(t); break;
        case 'terms-decline': if (await dialog({ title: 'Non accetti i termini?', text: 'Senza accettare i Termini d\'uso non puoi usare Vicina. Verrai disconnesso.', ok: 'Esci', cancel: 'Rileggo', danger: true })) await api.signOut(); break;
        case 'upd-open': if (updNewer() || upd.err) rUpdSheet(true); else await checkUpdate(true); break;
        case 'upd-check': await checkUpdate(true); break;
        case 'upd-install': await installUpdate(t); break;
        case 'upd-perm': upd.cur.canInstall = false; await native.update.openInstallSettings().catch(() => {}); break;
        case 'upd-later': if (upd.last) ls.set('updSnooze:' + upd.last.code, String(Date.now())); closeSheet(); break;
        case 'upd-page': native.openUrl(t.dataset.u); break;
        case 'upd-ipa': await saveIpa(false); break;
        case 'upd-ipa-share': if (upd.saved?.uri) await native.update.shareFile(upd.saved.uri, 'Vicina ' + lastVersion()).catch(() => {}); break;
        case 'map-focus': { if ($('#ov-in').classList.contains('on')) { st.dismissed.add(st.shownIn); closeIncoming(); } closeSheet(); tab('map'); mapFocus(id, +t.dataset.lat, +t.dataset.lng); break; }
        case 'cp-map': tab('map'); { const p = mapPeople().find(x => x.id === id); if (p) mapFocus(id, p.lat, p.lng); } break;
        case 'map-nav': case 'map-open': { const p = mapPeople().find(x => x.id === id) || (() => { const x = st.sosIn.find(y => y.id === id); return x && { lat: x.lat, lng: x.lng, name: x.fromName }; })(); if (p && p.lat != null) native.openMaps(p.lat, p.lng, p.name, a === 'map-nav'); else toast('Posizione non disponibile'); break; }
        case 'map-me': { const me = await refreshMyPos(true); if (me && mapApi) mapApi.center(me.lat, me.lng); else if (!me) toast('Posizione non disponibile: attiva il GPS'); break; }
        case 'map-all': if (mapApi) mapApi.showAll(mapPeople(), st.myPos); break;
        case 'map-q-clear': { const q = $('#map-q'); q.value = ''; t.hidden = true; mapSafe(false); break; }
        case 'map-safe': prefs.mapSafe = !safeOn(); savePrefs(); native.haptic('light'); if (!safeOn()) toast('Luoghi sicuri nascosti'); await mapSafe(safeOn()); break;
        case 'map-retry': mapFailed = false; openMapTab(); break;
        case 'voice-send': await voiceSend(); break;
        case 'voice-cancel': voiceCancel(); break;
        case 'active-chat': { const c = st.sosMine?.chats?.[0]; if (c) openThread(c); break; }
        case 'in-close': st.dismissed.add(st.shownIn); closeIncoming(); rChats(); break;
        case 'in-open': { const s = st.sosIn.find(x => x.id === id); if (s) { st.dismissed.delete(id); showIncoming(s); } break; }
        case 'cx-open': { const s = st.sosIn.find(x => x.id === id); if (s) { st.dismissed.delete(id); showIncoming(s); } break; }
        case 'my-proofs': sheetMyProofs(); break;
        case 'ready-sheet': sheetReady(); break;
        case 'sos-set': sheetSosSet(); break;
        case 'priv-set': sheetPrivSet(); break;
        case 'lite-set': sheetLiteSet(); break;
        case 'lang-sheet': openSheet(`<h2>Lingua</h2><p class="sub">Tutta l'app cambia lingua: schermate, strumenti, avvisi e notifiche.</p><div class="card lang-list" translate="no">${LANGS.map(l => `<button class="row${l.code === curLang() ? ' on' : ''}" data-a="lang-set" data-l="${l.code}"><span class="lang-flag">${l.flag}</span><div class="fl"><b>${esc(l.name)}</b></div>${l.code === curLang() ? I('check', 'lang-ok') : ''}</button>`).join('')}</div>`, 'lang'); break;
        case 'lang-set': { const c = t.dataset.l; if (c === curLang()) { closeSheet(); break; } prefs.lang = c; savePrefs(); if (st.uid) await api.setLang?.(c).catch(() => {}); setLang(c); break; }
        case 'in-ack': await busy(t, async () => { await api.call('ackSos', { sosId: id }); st.dismissed.add(id); closeIncoming(); toast('Abbiamo avvisato che te ne occupi tu'); }); break;
        case 'in-chat': { const s = st.sosIn.find(x => x.id === id); st.dismissed.add(id); closeIncoming(); const c = s?.chats?.find(c => convs().some(x => x.id === c)); if (c) openThread(c); else tab('chat'); break; }
        case 'ai': closeSheet(); openAI(); break;
        case 'ai-list': openAIList(); break;
        case 'ail-back': show('s-ai', 'in-pop'); rAI(); break;
        case 'ai-back': tab(st.tab || 'home', 'in-pop'); break;
        case 'ai-new': if (aiBusy) break; if (curScreen === 's-ai' && !ai.cur) { $('#ai-txt').focus(); break; } openAIChat(null); break;
        case 'ai-open': { if (t.dataset.swiped) break; const it = t.closest('.ail-item'); if (it?.classList.contains('open')) { it.classList.remove('open'); break; } openAIChat(id); break; }
        case 'ai-del': await aiDelete(id); break;
        case 'ai-send': sendAI($('#ai-txt').value); break;
        case 'ai-chip': sendAI(t.dataset.q); break;
        case 'ai-mic': aiDictate(); break;
        case 'ai-diag': await diagAI(t); break;
        case 'ai-sos': tab('home'); toast('Tieni premuto il pulsante SOS'); break;
        case 'ai-clear': if (await dialog({ title: 'Nuova conversazione?', text: 'La conversazione con l\'assistente verrà cancellata da questo telefono.', ok: 'Cancella', danger: true })) { aiMsgs = []; aiSave(); rAI(); } break;
        case 'phone': sheetPhone(); break;
        case 'perm-sheet': sheetPerms(); break;
        case 'avatar': sheetAvatar(); break;
        case 'avatar-pick': pickAvatar(); break;
        case 'avatar-del': {
          if (!(await dialog({ title: 'Rimuovere la foto profilo?', text: 'La tua cerchia vedrà di nuovo le tue iniziali.', ok: 'Rimuovi', cancel: 'Annulla', danger: true }))) break;
          try { await api.removeAvatar(st.uid); st.p = { ...st.p, avatar: '' }; const a = { ...st.av }; delete a[st.uid]; st.av = a; render(); rMap(); closeSheet(); toast('Foto rimossa'); }
          catch (e) { toast(errMsg(e)); }
          break;
        }
        case 'perm-mic': {
          const r = native.media ? await native.media('mic') : await native.requestPerms().then(() => null);
          await refreshPerms();
          if ((r || perm.mic) === 'denied') await micBlocked();
          else if (perm.mic === 'granted') toast('Microfono attivo');
          rMe(); if (curSheet === 'perms') sheetPerms(); else if ($('#s-setup.on')) setup(2);
          break;
        }
        case 'guide': closeSheet(); openGuide(); break;
        case 'guide-next': if (gi === GUIDE.length - 1) closeGuide(); else guideGo(gi + 1); break;
        case 'guide-prev': guideGo(gi - 1); break;
        case 'guide-close': closeGuide(); break;
        case 'phone-save': {
          const v = $('#ph-in').value.trim(); if (v && !/^\+?[\d\s.-]{6,20}$/.test(v)) return toast('Numero non valido');
          await busy(t, async () => { await api.updateProfile(st.uid, { phone: v }); st.p.phone = v; closeSheet(); rMe(); toast('Salvato'); });
          break;
        }
        case 'perms': await busy(t, async () => { await native.requestPerms(); await refreshPerms(); await registerPush(); }); rMe(); if (curSheet === 'perms') sheetPerms(); if (Object.values(perm).includes('denied')) toast('Alcuni permessi sono bloccati: tocca «Apri» per attivarli dalle impostazioni'); break;
        case 'logout': if (await dialog({ title: 'Uscire da Vicina?', text: 'Finché non accedi di nuovo non riceverai gli SOS della tua cerchia.', ok: 'Esci', danger: true })) await api.signOut(); break;
        case 'delete':
          if (await dialog({ title: 'Eliminare l\'account?', text: 'Cancelleremo profilo, collegamenti, gruppi di cui sei admin, chat e foto. Non si può annullare.', ok: 'Elimina', danger: true })) {
            await busy(t, async () => { await api.call('deleteAccount'); await api.signOut().catch(() => {}); toast('Account eliminato'); });
          }
          break;
      }
    } catch (err) { console.warn(err); toast(errMsg(err)); }
  });

  /* ================= dati in tempo reale ================= */
  // foto profilo della cerchia: all'avvio, quando cambia la cerchia, quando l'app torna in primo piano e ogni 5 minuti
  let avT = null, avIv = null;
  function loadAvatars(now) {
    clearTimeout(avT);
    avT = setTimeout(async () => {
      if (!st.uid || !api.circleAvatars) return;
      try {
        const m = await api.circleAvatars();
        if (JSON.stringify(m) !== JSON.stringify(st.av)) { st.av = m; render(); rMap(); if (homeApi) homeApi.setData({ me: st.myPos || null, people: mapPeople() }); if (st.open) { const c = convs().find(x => x.id === st.open); if (c && $('#t-av')) $('#t-av').innerHTML = AV(c.name, c.k, 'sm', c.uid); } if (curSheet?.startsWith('group:')) refreshSheet(); }
      } catch {}
    }, now ? 0 : 700);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st.uid) loadAvatars(); });
  function startData() {
    if (unwatch) return;
    loadAvatars(true); clearInterval(avIv); avIv = setInterval(() => st.uid && loadAvatars(true), 5 * 60e3);
    api.setLang?.(curLang());   // le notifiche push arrivano nella lingua dell'app
    unwatch = api.watch(st.uid, {
      user: d => { st.muted = d?.mutedGroups || []; if (d) st.p = { ...st.p, ...pick(d) }; render(); },
      links: ls_ => {
        const before = new Set(st.links.map(l => l.id)), first = !linksLoaded; linksLoaded = true;
        st.links = ls_.map(l => { const o = l.uids.find(x => x !== st.uid); return { id: l.id, kind: l.kind, other: o, otherName: l.names?.[o] || 'Contatto' }; });
        const added = first ? null : st.links.find(l => !before.has(l.id));
        if (added) {
          if (curSheet === 'invite') closeSheet();
          if (Date.now() - justRedeemed > 20000 && !$('#s-setup').classList.contains('on')) {   // chi ha mostrato il QR riceve la conferma (chi ha scansionato l'ha già vista)
            native.haptic('medium'); native.vibrate([80, 60, 80]);
            dialog({ title: `${added.otherName} ora è nella tua cerchia`, text: `Ha scansionato il tuo QR (o inserito il tuo codice): adesso siete collegati e vi avvisate a vicenda in caso di SOS.`, ok: 'Va bene', cancel: 'Annulla collegamento' })
              .then(ok => { if (!ok) api.call('removeLink', { linkId: added.id }).then(() => toast('Collegamento annullato')).catch(e => toast(errMsg(e))); });
          } else toast('Collegamento riuscito con ' + added.otherName);
        }
        syncChats(); render(); refreshSheet(); loadAvatars(); if ($('#s-setup').classList.contains('on') && st.setup === 3) setup(3);
      },
      groups: gs => {
        st.groups = gs.map(g => ({ id: g.id, name: g.name, code: g.code, adminUid: g.adminUid, admin: g.adminUid === st.uid,
          members: Object.entries(g.members || {}).map(([uid, name]) => ({ uid, name })).sort((a, b) => (b.uid === g.adminUid) - (a.uid === g.adminUid)),
          req: Object.entries(g.requests || {}).map(([uid, name]) => ({ uid, name })) }));
        syncChats(); render(); refreshSheet(); loadAvatars(); if ($('#s-setup').classList.contains('on') && st.setup === 3) setup(3);
      },
      checks: list => appello?.set(list),
      sosIn: list => { st.sosIn = list.filter(s => Date.now() - s.at < 12 * 36e5); if (centrale?.rxId()) { if (st.sosIn.some(s => s.id === centrale.rxId())) centrale.renderRx(); else centrale.closeRx(true); } rSosBar(); if (st.sosIn.some(s => !(s.from in st.av))) loadAvatars(true); checkIncoming(); rChats(); rBadge(); rMap(); if (st.open) rThread(); { const k = st.sosIn.filter(x => x.active !== false).map(x => x.id).join(); if (k && k !== shareKey) setTimeout(shareMyPosForSos, 1500); shareKey = k; } },
      sosMine: list => {
        const was = !!st.sosMine; st.sosMine = list.filter(s => Date.now() - s.at < 12 * 36e5).sort((a, b) => b.at - a.at)[0] || null; watchCirclePos();
        if (st.sosMine) { const go = () => { if (!st.sosMine) return; if (sending) return setTimeout(go, 600); centrale?.onMine(st.sosMine, { silent: silentSos }); }; go(); }
        else centrale?.onMine(null);
        if (st.sosMine) { intro.done(true); if (live.sosId !== st.sosMine.id) startLive(st.sosMine.id, st.sosMine.liveUntil || st.sosMine.at + 12 * 36e5); rActive(); if (!sending && !silentSos && ['s-home', 's-active'].some(s => $('#' + s).classList.contains('on'))) show('s-active'); }
        else { silentSos = false; if (live.sosId) stopLive(false); if (was && $('#s-active').classList.contains('on')) tab('home'); }
        rMap();
      }
    });
  }
  const pick = d => ({ name: d.name, surname: d.surname, dob: d.dob, gender: d.gender, phone: d.phone || '', avatar: d.avatar || '', banner: d.banner || '', bio: d.bio || '', city: d.city || '', showBday: !!d.showBday });
  function refreshSheet() {
    if (!curSheet) return;
    if (curSheet.startsWith('group:')) sheetGroup(curSheet.slice(6));
  }
  function stopData() {
    unwatch?.(); unwatch = null; linksLoaded = false; Object.values(chatUn).forEach(f => f()); chatUn = {};
    Object.assign(st, { uid: null, email: '', p: null, links: [], groups: [], muted: [], threads: {}, sosIn: [], sosMine: null, av: {}, open: null, dismissed: new Set(), shownIn: null });
    closeSheet(); closeIncoming(); $('#ov-send').classList.remove('on'); appello?.reset(); centrale?.reset();
  }

  /* ================= push ================= */
  let pushReady = false;
  async function registerPush() {
    if (!st.uid) return;
    try {
      await native.pushInit({
        onToken: tok => st.uid && api.saveToken(st.uid, tok).catch(() => {}),
        onTap: data => {
          intro.done(true);
          if (!data) return;
          if (data.type === 'check' && data.checkId) { const go = (n = 0) => { if (!appello?.open(data.checkId) && n < 8) setTimeout(() => go(n + 1), 700); }; go(); return; }
          if (data.type === 'sos' && data.sosId) { st.dismissed.delete(data.sosId); const s = st.sosIn.find(x => x.id === data.sosId); if (s) showIncoming(s); }
          else if (data.chatId) setTimeout(() => openThread(data.chatId), 300);
        }
      });
      pushReady = true;
    } catch (e) { console.warn('push', e); }
  }

  /* ================= tasto indietro Android ================= */
  native.onBack(() => {
    if ($('#dlg-scrim').classList.contains('on')) { $('#dlg-scrim').click(); return true; }
    if ($('#scrim').classList.contains('on')) { closeSheet(); return true; }
    if ($('#ov-in').classList.contains('on')) { st.dismissed.add(st.shownIn); closeIncoming(); return true; }
    if (appello?.back()) return true;
    if ($('#zoom')?.classList.contains('on')) { $('#zoom .zoom-x')?.click(); return true; }
    if ($('#s-ai').classList.contains('on')) { tab(st.tab || 'home', 'in-pop'); return true; }
    if ($('#s-htools').classList.contains('on')) { htBack(); return true; }
    if ($('#s-extra').classList.contains('on')) { xBack(); return true; }
    if ($('#s-ailist').classList.contains('on')) { show('s-ai', 'in-pop'); rAI(); return true; }
    if ($('#s-prof').classList.contains('on')) { $('[data-a="pf-back"]')?.click(); return true; }
    if ($('#s-edit').classList.contains('on')) { $('[data-a="ed-cancel"]')?.click(); return true; }
    if ($('#s-guide').classList.contains('on')) { if (gi > 0) guideGo(gi - 1); else closeGuide(); return true; }
    if ($('#s-thread').classList.contains('on')) { $('[data-a="thread-back"]').click(); return true; }
    if ($('#s-terms').classList.contains('on')) { if (termsMode !== 'gate') $('#terms-back').click(); return true; }
    if ($('#s-auth').classList.contains('on')) { show('s-wel'); return true; }
    if ($('#s-setup').classList.contains('on') && st.setup > 1) { setup(st.setup - 1); return true; }
    if (st.uid && st.p && st.tab !== 'home') { tab('home'); return true; }
    return false;
  });

  /* ================= termini d'uso ================= */
  // Da accettare alla creazione dell'account e a ogni nuova versione. L'accettazione è salvata sul server
  // (profilo: versione + data) e anche sul telefono, così l'app non si blocca se il server non è aggiornato.
  let termsProfile = null, termsMode = 'read';
  const termsOk = p => Math.max(Number(p?.termsVersion || 0), Number(ls.get('terms:' + st.uid) || 0)) >= TERMS_VERSION;
  function showTerms(mode) {
    termsMode = mode;
    if (!$('#s-terms')) {   // index.html vecchio (senza la schermata dei termini): la creo qui, così l'accesso non si blocca
      const sec = document.createElement('section');
      sec.className = 'screen'; sec.id = 's-terms';
      sec.innerHTML = `<div class="topbar"><button class="iconbtn" data-a="terms-back" id="terms-back" aria-label="Indietro">${I('back')}</button></div><div class="sc" id="terms-body"></div><div class="foot" id="terms-foot"></div>`;
      ($('#s-setup') || $('#app') || document.body).insertAdjacentElement($('#s-setup') ? 'afterend' : 'beforeend', sec);
    }
    $('#terms-back').style.visibility = mode === 'gate' ? 'hidden' : 'visible';
    const full = `<h1 class="title">Termini d'uso</h1><p class="sub">Versione ${TERMS_VERSION} · aggiornati il ${TERMS_DATE}</p>
      <div class="terms-alert">${I('alert')}<div><b>Vicina non sostituisce il 112.</b> In pericolo chiama sempre e subito i soccorsi ufficiali.</div></div>
      ${TERMS_SECTIONS.map(([t, ps]) => `<section class="terms-sec"><h2>${t}</h2>${ps.map(x => `<p>${x}</p>`).join('')}</section>`).join('')}`;
    if (mode === 'gate') {
      $('#terms-body').innerHTML = `<h1 class="title">Prima di iniziare</h1><p class="sub">Leggi con attenzione: riguarda la tua sicurezza.</p>
        <div class="terms-key">${TERMS_KEY.map(([t, d], i) => `<div class="tk"><i class="ic-dot ${i < 2 ? 'red' : 'amber'}">${I(i < 2 ? 'alert' : 'live')}</i><div><b>${t}</b><span>${d}</span></div></div>`).join('')}</div>
        <button class="btn ghost" data-a="terms-full">${I('book')}Leggi i Termini d'uso completi</button>
        <label class="terms-chk"><input type="checkbox" id="tc1"><span>Ho letto e accetto i <b>Termini d'uso</b> e ho capito che <b>Vicina non sostituisce il 112</b> né i servizi di emergenza.</span></label>
        <label class="terms-chk"><input type="checkbox" id="tc2"><span>Approvo specificamente, ai sensi degli artt. 1341 e 1342 del Codice civile, le clausole 4 (limiti tecnici), 5 (assistente), 7 (limitazione di responsabilità) e 9 (modifiche e sospensione).</span></label>`;
      $('#terms-foot').innerHTML = `<button class="btn red" id="terms-ok" data-a="terms-accept" disabled>Accetto e continuo</button><button class="btn link" data-a="terms-decline">Non accetto</button>`;
      const chk = () => { $('#terms-ok').disabled = !($('#tc1').checked && $('#tc2').checked); };
      $('#tc1').onchange = chk; $('#tc2').onchange = chk;
    } else {
      $('#terms-body').innerHTML = full;
      $('#terms-foot').innerHTML = mode === 'gate-read' ? `<button class="btn" data-a="terms-back">Torna all'accettazione</button>` : '';
    }
    show('s-terms', 'in-push'); $('#terms-body').scrollTop = 0;
  }
  async function acceptTerms(btn) {
    await busy(btn, async () => {
      ls.set('terms:' + st.uid, String(TERMS_VERSION));
      if (termsProfile) await api.call('acceptTerms', { version: TERMS_VERSION }).catch(e => console.warn('termini (salvati sul telefono)', e));
      native.haptic('light');
      afterAuth(termsProfile);
    });
  }

  /* ================= aggiornamenti dell'app ================= */
  // Ogni build pubblicata su GitHub Releases ha un "version.json" con numero di versione, novità e link all'APK.
  // Android: scarica e installa da qui (Android chiede un solo tocco di conferma). iOS: avviso + istruzioni.
  async function updCurrent() {
    if (!upd.cur) { let c = null; try { c = await native.update?.current?.(); } catch {} upd.cur = c && c.code ? { ...BUILD, ...c } : { ...BUILD }; }
    return upd.cur;
  }
  async function checkUpdate(manual) {
    await updCurrent();
    if (!UPDATE_URL || !native.update) {
      if (manual) { upd.err = !UPDATE_URL ? 'Questa installazione è stata compilata senza l’indirizzo degli aggiornamenti (serve il nuovo vite.config.js e il workflow aggiornato su GitHub). Installa una volta la prossima versione compilata: da lì gli aggiornamenti arrivano da soli.' : 'Aggiornamenti non disponibili su questo dispositivo.'; rUpdSheet(true); }
      return;
    }
    if (upd.checking) return;
    upd.checking = true; upd.err = ''; if (manual) rUpdSheet(true);
    try {
      upd.last = await native.update.latest(UPDATE_URL);
      // iPhone: se l'ultima release non ha l'IPA (build solo Android) prendo la più recente che ce l'ha
      if (isIOS() && !upd.last?.ios?.ipa && native.update.latestIpa) { const i = await native.update.latestIpa(UPDATE_URL).catch(() => null); if (i) upd.last = { ...upd.last, ios: { ...(upd.last?.ios || {}), ...i } }; }
      if (isIOS() && upd.last?.ios?.ipa && !upd.last.ios.version) upd.last.ios.version = upd.last.version;
      ls.set('updChecked', String(Date.now()));
      // iPhone: il file della nuova versione si scarica da solo nell'app File (se non c'è già)
      if (isIOS() && updNewer() && native.update.saveIpa) {
        const name = `Vicina-${lastVersion()}.ipa`;
        if (!upd.saved || upd.savedCode !== lastCode()) { upd.saved = await native.update.savedIpa?.(name).catch(() => null) || null; upd.savedCode = upd.saved ? lastCode() : 0; }
        if (!upd.saved && !upd.busy && !st.sosMine) autoIpa = saveIpa(true);
      }
      const quiet = st.sosMine || sending || $('#ov-in').classList.contains('on') || $('#scrim').classList.contains('on') || !st.p;
      const snoozed = Date.now() - Number(ls.get('updSnooze:' + upd.last?.code) || 0) < 24 * 36e5;
      if (updNewer() && !manual && !quiet && !snoozed) rUpdSheet(true);
    } catch (e) { console.warn('aggiornamenti', e); upd.err = 'Non riesco a controllare gli aggiornamenti. Controlla la connessione e riprova.'; }
    upd.checking = false;
    if (manual || curSheet === 'update') rUpdSheet(manual);
    if (st.p) rMe();
  }
  const notesHtml = n => { const t = String(n || '').trim(); return t ? `<div class="upd-notes"><b>Novità</b>${mdLite(t.slice(0, 1200))}</div>` : ''; };
  function rUpdSheet(open) {
    if (!open && curSheet !== 'update') return;
    const c = upd.cur || BUILD, l = upd.last, android = !!native.update?.autoInstall, ios = native.platform === 'ios';
    let h;
    if (upd.checking) h = `<h2>Aggiornamenti</h2><p class="sub">Controllo se c'è una nuova versione…</p><div class="upd-bar"><i class="indet"></i></div>`;
    else if (upd.err) h = `<h2>Aggiornamenti</h2><p class="sub">${esc(upd.err)}</p><p class="note">Versione installata: ${esc(c.version)}</p><button class="btn" data-a="upd-check">Riprova</button>`;
    else if (!updNewer()) h = `<h2>Sei aggiornat${st.p?.gender === 'm' ? 'o' : 'a'}</h2><p class="sub">Hai già l'ultima versione di Vicina.</p>
      <div class="card upd-ver"><div class="row"><i class="ic-dot green">${I('check')}</i><div class="fl"><b>Versione ${esc(c.version)}</b><span>${l?.date ? 'Ultima pubblicata il ' + new Date(l.date).toLocaleDateString(globalThis.vLoc || 'it-IT') : 'Installata'}</span></div></div></div>
      <button class="btn ghost" data-a="upd-check">Controlla di nuovo</button>`;
    else if (android) {
      const a = l.android || {};
      h = `<h2>Aggiornamento disponibile</h2><p class="sub">Vicina <b>${esc(l.version)}</b> è pronta. Tu hai la ${esc(c.version)}.</p>${notesHtml(l.notes)}
        ${upd.busy ? `<div class="upd-bar"><i style="width:${upd.pct}%"></i></div><p class="note" style="text-align:center">${upd.pct < 100 ? `Scarico l'aggiornamento… ${upd.pct}%` : 'Apro l’installazione…'}</p>`
        : upd.done ? `<p class="note">Nella finestra di Android tocca <b>Aggiorna</b>. L'app si riapre aggiornata: i tuoi dati restano.</p><button class="btn ghost" data-a="upd-install">Non è comparso nulla? Riprova</button>`
        : c.canInstall === false ? `<div class="upd-perm">${I('lock')}<div><b>Serve un permesso, una volta sola</b><span>Tocca «Consenti», attiva <b>Consenti da questa fonte</b> e torna qui.</span></div></div>
             <button class="btn" data-a="upd-perm">Consenti</button><button class="btn ghost" data-a="upd-install">Ho già consentito: aggiorna</button>`
        : `<button class="btn red" data-a="upd-install" ${a.apk ? '' : 'disabled'}>${I('send')}Aggiorna ora</button>`}
        ${upd.busy ? '' : `<button class="btn link" data-a="upd-later">Più tardi</button>`}`;
    } else if (ios && l.ios?.ipa && native.update?.saveIpa) {
      // iPhone: scarico l'IPA (non firmato) e lo salvo nell'app File; poi lo installi tu con SideStore/AltStore/Sideloadly
      const name = `Vicina-${lastVersion()}.ipa`;
      h = `<h2>Nuova versione disponibile</h2><p class="sub">Vicina <b>${esc(lastVersion())}</b> è pronta. Tu hai la ${esc(c.version)}.</p>${notesHtml(l.ios.notes || l.notes)}
        ${upd.busy ? `<div class="upd-bar"><i style="width:${upd.pct}%"></i></div><p class="note" style="text-align:center">Scarico il file… ${upd.pct}%</p>`
        : upd.saved ? `<div class="upd-perm ok">${I('check')}<div><b>Salvato in File</b><span>File › Sul mio iPhone › Vicina › Aggiornamenti › ${esc(name)}</span></div></div>
             <div class="upd-steps"><b>Ora installalo tu:</b><ol><li>Tocca «Apri con…» qui sotto e scegli <b>SideStore</b> o <b>AltStore</b> (oppure trasferisci il file su computer e usa <b>Sideloadly</b>).</li><li>Si installa sopra la versione attuale: account, cerchia e chat restano.</li></ol></div>
             <button class="btn red" data-a="upd-ipa-share">${I('share')}Apri con…</button>`
        : `<div class="upd-steps"><b>Su iPhone l’aggiornamento si completa a mano:</b><ol><li>Tocca «Scarica in File»: il file <b>.ipa</b> viene salvato nell'app File (di solito lo fa già da sola appena trova la nuova versione).</li><li>Aprilo con SideStore, AltStore o Sideloadly per installarlo.</li></ol></div>
             <button class="btn red" data-a="upd-ipa">${I('share')}Scarica in File</button>`}
        ${(l.ios.release || l.release || l.ios.page) ? `<button class="btn ghost" data-a="upd-page" data-u="${esc(l.ios.release || l.release || l.ios.page)}">${I('book')}Apri la release ${esc(lastVersion())} su GitHub</button>` : ''}
        ${upd.busy ? '' : `<button class="btn link" data-a="upd-later">Più tardi</button>`}`;
    } else {
      const page = (ios && (l.ios?.release || l.ios?.page)) || l.release || l.page || '';
      h = `<h2>Nuova versione disponibile</h2><p class="sub">Vicina <b>${esc(lastVersion())}</b> è pronta. Tu hai la ${esc(c.version)}.</p>${notesHtml(l.notes)}
        <div class="upd-steps"><b>${ios ? 'Su iPhone l’aggiornamento si fa a mano:' : 'Come aggiornare:'}</b>
          <ol>${ios ? `<li>Apri la pagina di download qui sotto.</li><li>Scarica la nuova versione e installala con l'app che hai usato la prima volta (AltStore, SideStore o Sideloadly).</li><li>Si installa sopra quella vecchia: account e cerchia restano.</li>`
                    : `<li>Apri la pagina di download.</li><li>Scarica e installa la nuova versione.</li>`}</ol></div>
        ${page ? `<button class="btn red" data-a="upd-page" data-u="${esc(page)}">Apri la release ${esc(lastVersion())}</button>` : ''}
        <button class="btn link" data-a="upd-later">Più tardi</button>`;
    }
    openSheet(h, 'update');
  }
  let autoIpa = null;
  async function saveIpa(auto) {
    const ipa = upd.last?.ios?.ipa; if (!ipa || upd.busy) return;
    upd.busy = true; upd.pct = 0; upd.saved = null; if (!auto || curSheet === 'update') rUpdSheet(true);
    try {
      upd.saved = await native.update.saveIpa(ipa, `Vicina-${lastVersion()}.ipa`, p => { upd.pct = Math.max(0, Math.min(100, Math.round(p))); const b = $('.upd-bar i'); if (b) b.style.width = upd.pct + '%'; const t = $('.upd-bar + .note'); if (t) t.textContent = `Scarico il file… ${upd.pct}%`; });
      upd.savedCode = lastCode();
      native.haptic('light');
      if (auto) toast(`Vicina ${lastVersion()} scaricata in File › Vicina › Aggiornamenti`);
    } catch (e) { console.warn('ipa', e); if (!auto) toast('Download non riuscito: ' + (e?.message || 'riprova')); }
    upd.busy = false;
    if (!auto || curSheet === 'update') rUpdSheet(true);
    else if (upd.saved && !st.sosMine && !$('#ov-in').classList.contains('on') && !$('#scrim').classList.contains('on') && Date.now() - Number(ls.get('updSnooze:' + lastCode()) || 0) > 24 * 36e5) rUpdSheet(true);
  }
  async function installUpdate(btn) {
    const a = upd.last?.android; if (!a?.apk || upd.busy) return;
    if (!(await native.update.canInstall())) { upd.cur.canInstall = false; return rUpdSheet(true); }
    upd.cur.canInstall = true; upd.busy = true; upd.pct = 0; upd.done = false; rUpdSheet(true);
    try {
      await native.update.install(a.apk, p => { upd.pct = Math.max(0, Math.min(100, Math.round(p))); const b = $('.upd-bar i'); if (b) b.style.width = upd.pct + '%'; const t = $('.upd-bar + .note'); if (t) t.textContent = `Scarico l'aggiornamento… ${upd.pct}%`; });
      upd.done = true;
    } catch (e) { console.warn('installazione', e); toast('Aggiornamento non riuscito: ' + (e?.message || 'riprova')); }
    upd.busy = false; rUpdSheet(true);
  }

  /* ================= avvio ================= */
  if (api.demo) $('#demo-tag').hidden = false;
  setTimeout(() => checkUpdate(false), 8000);                       // controllo all'avvio…
  setInterval(() => checkUpdate(false), 6 * 36e5);                  // …e ogni 6 ore
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - Number(ls.get('updChecked') || 0) > 6 * 36e5) checkUpdate(false); });
  // browser: ritorno da Google / Apple con ?code=… nell'indirizzo
  if (!native.isNative && api.oauthFinish && /[?&#](code|error)=/.test(location.href)) {
    const back = location.href; history.replaceState(null, '', location.pathname);
    api.oauthFinish(back).catch(e => toast(oauthMsg(e)));
  }
  api.onAuth(async u => {
    if (!u) { stopData(); show(ls.get('seen') ? 's-auth' : 's-wel'); authMode(ls.get('seen') ? 'in' : 'up'); return; }
    if (st.uid === u.uid && st.p) return;
    st.uid = u.uid; st.email = u.email || ''; st.meta = u.meta || {};
    try {
      const p = await api.getProfile(u.uid);
      await refreshPerms();
      termsProfile = p;
      if (!termsOk(p)) {                             // nuovo account o termini aggiornati: accettazione obbligatoria
        try { return showTerms('gate'); }
        catch (e) { console.warn('termini', e); }   // se la schermata non si apre, non blocco l'accesso
      }
      afterAuth(p);
    } catch (e) { console.warn('accesso', e); toast('Accesso non completato: ' + (e?.message || errMsg(e))); show('s-auth'); }
  });
  async function afterAuth(p) {
    // copia locale del profilo: se il server lo perde (es. database azzerato), lo ricreo da solo senza rifare la registrazione
    const meKey = 'me:' + st.uid;
    if (!p) {
      try {
        const c = JSON.parse(ls.get(meKey) || 'null');
        if (c?.name && c?.surname && c?.dob && c?.gender) { await api.createProfile(st.uid, c); p = await api.getProfile(st.uid); }
      } catch (e) { console.warn('ripristino profilo', e); }
    }
    if (!p) {
      // accesso con Google / Apple: nome e cognome arrivano già compilati
      const m = st.meta || {}, full = String(m.full_name || m.name || '').trim().split(/\s+/);
      draft = { gender: null, name: (m.given_name || full[0] || '').slice(0, 40), surname: (m.family_name || full.slice(1).join(' ') || '').slice(0, 40) };
      return setup(1);
    }
    try { ls.set(meKey, JSON.stringify({ name: p.name, surname: p.surname, dob: p.dob, gender: p.gender, phone: p.phone || '' })); } catch {}
    st.p = pick(p); startData();
    if (ls.get('permAsked')) registerPush();
    setTimeout(() => { tools.restore(); extra.restore(); }, 600);
    if (pendingLink) { const u = pendingLink; pendingLink = null; setTimeout(() => extra.handleUrl(u), 1200); }
    if (pendingAdd) { const f = pendingAdd; pendingAdd = null; setTimeout(f, 1500); }
    if (!ls.get('setup:' + st.uid) && !ls.get('permAsked')) return setup(2);
    tab('home');
  }
  // tema anonimo salvato: si applica subito, già dalla prima schermata
  dz.apply(!!prefs.disguise);
  native.vx?.updateWidget?.(!!prefs.disguise);   // widget e testi di sistema nella lingua dell'app
}
