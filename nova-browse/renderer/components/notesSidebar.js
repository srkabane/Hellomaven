(function(){
  const container = document.getElementById('notesSidebar');
  container.classList.add('notes');

  function getKey(){
    const tab = window.NovaState.tabs.find(t=>t.id===window.NovaState.activeTabId);
    const u = tab?.url || 'global';
    return 'notes:'+new URL(u, 'https://placeholder/').origin;
  }

  function readNotes(){ return JSON.parse(localStorage.getItem(getKey())||'[]'); }
  function writeNotes(v){ localStorage.setItem(getKey(), JSON.stringify(v)); }

  function render(){
    const notes = readNotes();
    container.innerHTML = `<h3>Notes</h3>
      <textarea id="noteInput" rows="5" style="width:100%;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--fg);"></textarea>
      <button id="addNote">Add</button>
      <div id="noteList"></div>`;
    document.getElementById('addNote').onclick = () => {
      const text = document.getElementById('noteInput').value.trim();
      if (!text) return;
      const arr = readNotes();
      arr.unshift({ text, time: Date.now() });
      writeNotes(arr);
      render();
    };
    const list = document.getElementById('noteList');
    readNotes().forEach((n,i)=>{
      const el = document.createElement('div');
      el.className = 'note';
      el.innerHTML = `<div>${n.text}</div><small>${new Date(n.time).toLocaleString()}</small>`;
      el.addEventListener('dblclick', ()=>{
        const arr = readNotes(); arr.splice(i,1); writeNotes(arr); render();
      });
      list.appendChild(el);
    });
  }

  render();
})();
