(function(){
  const box = document.getElementById('downloads');
  box.innerHTML = '<h3>Downloads</h3><div id="dlList"></div>';
  const list = document.getElementById('dlList');
  const mainView = document.getElementById('mainView');

  function renderItem(d){
    const el = document.createElement('div');
    const pct = d.totalBytes ? Math.floor((d.receivedBytes||0)/d.totalBytes*100) : 0;
    el.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
      <span>${d.filename||d.id}</span>
      <span>${pct}%</span>
      <span>
        ${d.savePath?`<button data-open>Open Folder</button>`:''}
        ${d.savePath?`<button data-saveas>Save As</button>`:''}
      </span>
    </div>`;
    const openBtn = el.querySelector('[data-open]');
    const saveAsBtn = el.querySelector('[data-saveas]');
    if (openBtn) openBtn.onclick = () => window.nova.downloads.openFolder();
    if (saveAsBtn) saveAsBtn.onclick = async () => {
      const p = await window.nova.downloads.saveAs(d.savePath, d.filename);
      if (p) alert('Saved to '+p);
    };
    return el;
  }

  const items = new Map();

  window.nova.downloads.onStarted((d)=>{ items.set(d.id, d); list.appendChild(renderItem(d)); });
  window.nova.downloads.onProgress((d)=>{
    const prev = items.get(d.id) || {}; items.set(d.id, { ...prev, ...d });
    list.innerHTML = '';
    items.forEach(v => list.appendChild(renderItem(v)));
  });
  window.nova.downloads.onDone((d)=>{
    const prev = items.get(d.id) || {}; items.set(d.id, { ...prev, ...d });
    list.innerHTML = '';
    items.forEach(v => list.appendChild(renderItem(v)));
  });

  window.nova.downloads.onPreview((d)=>{
    const { path, mime } = d;
    const viewer = document.createElement('div');
    viewer.style.maxHeight = '320px';
    viewer.style.overflow = 'auto';
    if (mime.startsWith('image/')) {
      const img = document.createElement('img');
      img.src = `file://${path}`;
      img.style.maxWidth = '100%';
      viewer.appendChild(img);
    } else if (mime === 'application/pdf') {
      const frame = document.createElement('iframe');
      frame.src = `file://${path}`;
      frame.style.width = '100%';
      frame.style.height = '300px';
      viewer.appendChild(frame);
    } else {
      const pre = document.createElement('pre');
      pre.textContent = 'Preview available in folder';
      viewer.appendChild(pre);
    }
    list.prepend(viewer);
  });
})();
