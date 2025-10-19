const mainView = document.getElementById('mainView');
const address = document.getElementById('address');
const tabsEl = document.getElementById('tabs');

const state = {
  tabs: [], // { id, title, url, viewId, sleeping }
  activeTabId: null,
  clipboardHistory: JSON.parse(localStorage.getItem('clipboardHistory')||'[]'),
  timeSpentByOrigin: JSON.parse(localStorage.getItem('timeSpentByOrigin')||'{}'), // origin -> seconds
  blockLimitsByOrigin: JSON.parse(localStorage.getItem('blockLimitsByOrigin')||'{}'), // origin -> minutes
  blockedOrigins: new Set(),
};

function saveClipboardHistory() {
  localStorage.setItem('clipboardHistory', JSON.stringify(state.clipboardHistory.slice(-10)));
}

function saveTimeSpent() {
  localStorage.setItem('timeSpentByOrigin', JSON.stringify(state.timeSpentByOrigin));
}
function saveBlockLimits() {
  localStorage.setItem('blockLimitsByOrigin', JSON.stringify(state.blockLimitsByOrigin));
}

function createTab(url) {
  const id = `t_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
  const tab = { id, title: 'New Tab', url: url || 'https://duckduckgo.com', viewId: id, sleeping: false, lastActive: Date.now() };
  state.tabs.push(tab);
  state.activeTabId = id;
  renderTabs();
  loadURLInMainView(tab.url);
}

function closeTab(id) {
  const idx = state.tabs.findIndex(t => t.id === id);
  if (idx === -1) return;
  state.tabs.splice(idx,1);
  if (state.activeTabId === id) {
    state.activeTabId = state.tabs[state.tabs.length-1]?.id || null;
    const nextUrl = state.tabs[state.tabs.length-1]?.url || 'about:blank';
    if (state.activeTabId) loadURLInMainView(nextUrl); else mainView.src = 'data:text/html,<h2>NovaBrowse</h2>';
  }
  renderTabs();
}

function switchToTab(id) {
  const tab = state.tabs.find(t => t.id === id);
  if (!tab) return;
  state.activeTabId = id;
  loadURLInMainView(tab.url);
  renderTabs();
}

function renderTabs() {
  tabsEl.innerHTML = '';
  state.tabs.forEach(t => {
    const el = document.createElement('div');
    el.className = 'tab' + (t.id === state.activeTabId ? ' active' : '');
    el.innerHTML = `<span class="title">${t.title}</span><button data-id="${t.id}" class="close">×</button>`;
    el.addEventListener('click', () => switchToTab(t.id));
    el.querySelector('.close').addEventListener('click', (e) => { e.stopPropagation(); closeTab(t.id); });
    tabsEl.appendChild(el);
  });
}

function loadURLInMainView(url) {
  const validUrl = /^(https?:|file:|data:)/i.test(url) ? url : `https://duckduckgo.com/?q=${encodeURIComponent(url)}`;
  // Focus Mode blocking
  try {
    const origin = new URL(validUrl).origin;
    const limitMin = state.blockLimitsByOrigin[origin];
    const spentSec = state.timeSpentByOrigin[origin] || 0;
    if (limitMin && spentSec >= limitMin*60) {
      showFocusBlock(origin, validUrl);
      return;
    }
  } catch {}
  hideFocusBlock();
  mainView.src = validUrl;
  address.value = validUrl;
}

// Duplicate tab detection
function openUrl(url) {
  const exists = state.tabs.find(t => normalizeUrl(t.url) === normalizeUrl(url));
  if (exists) {
    switchToTab(exists.id);
    flashTab(exists.id);
    return;
  }
  createTab(url);
}

function flashTab(id) {
  const idx = state.tabs.findIndex(t => t.id === id);
  const el = tabsEl.children[idx];
  if (!el) return;
  el.style.outline = '2px solid var(--accent)';
  setTimeout(()=> el.style.outline = '', 700);
}

// Address bar
address.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    openUrl(address.value.trim());
  }
});

// Toolbar buttons
const btnBack = document.getElementById('btn-back');
const btnForward = document.getElementById('btn-forward');
const btnReload = document.getElementById('btn-reload');
const btnHome = document.getElementById('btn-home');
const btnReader = document.getElementById('btn-reader');
const btnTts = document.getElementById('btn-tts');
const btnPrivacy = document.getElementById('btn-privacy');
const btnTools = document.getElementById('btn-tools');
const btnTheme = document.getElementById('btn-theme');

btnBack.onclick = () => mainView.canGoBack() && mainView.goBack();
btnForward.onclick = () => mainView.canGoForward() && mainView.goForward();
btnReload.onclick = () => mainView.reload();
btnHome.onclick = () => openUrl('data:text/html,'+encodeURIComponent(homeHtml()));
btnTheme.onclick = async () => {
  const dark = await window.nova.themeToggle();
  document.documentElement.classList.toggle('light', !dark);
};

function homeHtml(){
  return `
  <style>body{font-family:Inter,ui-sans-serif;display:grid;place-items:center;background:linear-gradient(135deg,#10121a,#0b0d12);color:#e8e8ea;height:100vh;margin:0} .wrap{width:min(900px,92vw)} .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px} .card{background:#161923;border:1px solid #262a36;border-radius:14px;padding:16px} input,button{border-radius:10px;border:1px solid #262a36;background:#0f1115;color:#e8e8ea;padding:10px;width:100%}
  </style>
  <div class="wrap">
    <h1>NovaBrowse</h1>
    <div class="grid">
      <div class="card"><h3>Bookmarks</h3><div id="homeBookmarks"></div></div>
      <div class="card"><h3>Notes</h3><div id="homeNotes"></div></div>
      <div class="card"><h3>Todo</h3><div id="homeTodo"></div></div>
      <div class="card"><h3>Quote</h3><div id="homeQuote"></div></div>
    </div>
  </div>`;
}

// Webview events
mainView.addEventListener('page-title-updated', (e) => {
  const tab = state.tabs.find(t => t.id === state.activeTabId);
  if (tab) { tab.title = e.title; renderTabs(); }
});
mainView.addEventListener('did-navigate-in-page', () => address.value = mainView.getURL());
mainView.addEventListener('did-navigate', () => address.value = mainView.getURL());

// Focus Mode overlay
let focusOverlay;
function ensureOverlay(){
  if (!focusOverlay){
    focusOverlay = document.createElement('div');
    focusOverlay.style.position = 'absolute';
    focusOverlay.style.inset = '0';
    focusOverlay.style.background = 'rgba(10,12,18,0.9)';
    focusOverlay.style.display = 'none';
    focusOverlay.style.alignItems = 'center';
    focusOverlay.style.justifyContent = 'center';
    focusOverlay.innerHTML = `<div style="background:var(--panel);border:1px solid var(--border);padding:20px;border-radius:12px;text-align:center;max-width:460px">
      <h3>Focus mode: Site blocked</h3>
      <p id="focusMsg" style="color:var(--muted)"></p>
      <button id="focusOverride">Allow 5 more minutes</button>
    </div>`;
    document.querySelector('.webviews').appendChild(focusOverlay);
    focusOverlay.querySelector('#focusOverride').onclick = () => {
      const url = focusOverlay.dataset.url;
      try{
        const origin = new URL(url).origin;
        const cur = state.timeSpentByOrigin[origin] || 0;
        state.timeSpentByOrigin[origin] = cur - (5*60); // subtract to allow 5 more minutes
        saveTimeSpent();
        hideFocusBlock();
        mainView.src = url;
      }catch{}
    };
  }
}
function showFocusBlock(origin, url){
  ensureOverlay();
  focusOverlay.style.display = 'flex';
  focusOverlay.dataset.url = url;
  const limitMin = state.blockLimitsByOrigin[origin];
  focusOverlay.querySelector('#focusMsg').textContent = `${origin} is limited to ${limitMin} minutes.`;
}
function hideFocusBlock(){ ensureOverlay(); focusOverlay.style.display = 'none'; }

// Simple TTS
btnTts.onclick = () => {
  mainView.executeJavaScript(`
    const sel = window.getSelection()?.toString();
    const text = sel || document.body.innerText.slice(0, 5000);
    const utter = new SpeechSynthesisUtterance(text);
    speechSynthesis.cancel();
    speechSynthesis.speak(utter);
  `);
};

// Reader mode via Readability in page
btnReader.onclick = () => {
  mainView.executeJavaScript(`
    (async () => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/@mozilla/readability@0.4.4/Readability.js';
      document.head.appendChild(script);
      await new Promise(r => script.onload = r);
      const doc = new Readability(document.cloneNode(true)).parse();
      if (!doc) return alert('Reader not available');
      document.body.innerHTML = '<article style="max-width:800px;margin:40px auto;font:18px/1.6 system-ui"><h1>'+doc.title+'</h1>'+doc.content+'</article>';
    })();
  `);
};

// Privacy dashboard toggle
btnPrivacy.onclick = () => {
  document.getElementById('privacyDashboard').classList.toggle('hidden');
};

// Quick tools toggle
btnTools.onclick = () => {
  document.getElementById('quickTools').classList.toggle('hidden');
};

// Init
createTab('data:text/html,'+encodeURIComponent(homeHtml()));

// Expose small helpers for components
window.NovaState = state;
window.NovaAPI = {
  openUrl, createTab, closeTab, switchToTab, saveClipboardHistory,
};

// Basic keyboard shortcuts (user-customizable later via IPC shortcuts)
window.addEventListener('keydown', (e) => {
  if (!e.ctrlKey) return;
  switch (e.key.toLowerCase()) {
    case 'n': e.preventDefault(); createTab(); break;
    case 'w': e.preventDefault(); if (state.activeTabId) closeTab(state.activeTabId); break;
    case 'd': e.preventDefault(); btnTheme.click(); break;
  }
});

// Resolve shortcuts from JSON mapping
(async function setupShortcuts(){
  try{
    const map = await window.nova.shortcuts.get();
    const handler = {
      newTab: () => createTab(),
      closeTab: () => state.activeTabId && closeTab(state.activeTabId),
      commandBar: () => {
        const bar = document.getElementById('commandBar');
        if (bar.classList.contains('hidden')) {
          const e = new KeyboardEvent('keydown', { ctrlKey: true, code: 'Space' });
          window.dispatchEvent(e);
        }
      },
      toggleDarkMode: async () => { const dark = await window.nova.themeToggle(); document.documentElement.classList.toggle('light', !dark); },
    };
    window.addEventListener('keydown', (e) => {
      const combo = [e.ctrlKey?'Ctrl':null, e.shiftKey?'Shift':null, e.altKey?'Alt':null, e.metaKey?'Meta':null, e.key.length===1?e.key.toUpperCase():e.key].filter(Boolean).join('+');
      const action = map[combo];
      if (action && handler[action]) { e.preventDefault(); handler[action](); }
    });
  }catch{}
})();

// Per-site timer tick
setInterval(() => {
  try{
    const url = mainView.getURL();
    const origin = new URL(url).origin;
    state.timeSpentByOrigin[origin] = (state.timeSpentByOrigin[origin]||0) + 1;
    saveTimeSpent();
    const limitMin = state.blockLimitsByOrigin[origin];
    if (limitMin && state.timeSpentByOrigin[origin] >= limitMin*60) {
      showFocusBlock(origin, url);
    }
  }catch{}
}, 1000);

// Helpers
function normalizeUrl(u){
  try{
    const url = new URL(u, 'https://placeholder/');
    url.hash = '';
    return url.href;
  }catch{ return u; }
}
