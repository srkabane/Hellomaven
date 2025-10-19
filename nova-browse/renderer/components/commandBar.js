(function(){
  const bar = document.getElementById('commandBar');
  bar.innerHTML = `<input id="cmdInput" placeholder="Type a command..." style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--fg);"/>`;
  const input = document.getElementById('cmdInput');

  const commands = {
    'open downloads': () => document.getElementById('downloads').classList.toggle('hidden'),
    'toggle dark mode': async () => { const dark = await window.nova.themeToggle(); document.documentElement.classList.toggle('light', !dark); },
    'save session': async () => { const name = prompt('Session name?'); if(name) await window.NovaSessions.save(name); },
    'clear cache': async () => { location.reload(); },
    'split view': () => window.NovaSplit.enableSplit(),
    'single view': () => window.NovaSplit.disableSplit(),
    'pin site': async () => {
      const url = document.getElementById('mainView').getURL();
      const title = await document.getElementById('mainView').executeJavaScript('document.title');
      await window.nova.pinned.pin(url, title);
      alert('Pinned app created');
    },
    'open pinned': async () => {
      const db = await window.nova.pinned.list();
      const ids = Object.keys(db);
      if (!ids.length) return alert('No pinned apps');
      const pick = ids[0];
      await window.nova.pinned.open(pick);
    },
  };

  function open(){ bar.classList.remove('hidden'); input.focus(); }
  function close(){ bar.classList.add('hidden'); input.value=''; }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.code === 'Space') { e.preventDefault(); open(); }
    if (e.key === 'Escape' && !bar.classList.contains('hidden')) { close(); }
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const cmd = input.value.trim().toLowerCase();
      const fn = commands[cmd];
      if (fn) fn();
      else alert('Unknown command');
      close();
    }
  });
})();
