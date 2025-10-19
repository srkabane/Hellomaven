(function(){
  const root = document.getElementById('quickTools');
  root.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button id="toolScreenshot">Screenshot</button>
      <button id="toolQR">QR Code</button>
      <button id="toolCopyTitle">Copy Title+Link</button>
      <button id="toolSavePDF">Save as PDF</button>
      <button id="toolPasteRecent">Paste Recent</button>
    </div>
    <div id="qrPreview"></div>
    <div id="previewBox"></div>
  `;
  const mainView = document.getElementById('mainView');

  document.getElementById('toolCopyTitle').onclick = async () => {
    const title = await mainView.executeJavaScript('document.title');
    const url = mainView.getURL();
    window.nova.clipboard.writeText(`${title} - ${url}`);
  };

  document.getElementById('toolSavePDF').onclick = async () => {
    const wcId = mainView.getWebContentsId();
    await window.nova.webview.printToPDF(wcId, { printBackground: true });
  };

  document.getElementById('toolQR').onclick = async () => {
    const url = mainView.getURL();
    const dataUrl = await window.nova.tools.qrForText(url);
    const img = new Image();
    img.src = dataUrl; img.style.width = '160px';
    const box = document.getElementById('qrPreview');
    box.innerHTML = ''; box.appendChild(img);
  };

  // Screenshot current page (uses webContentsId of <webview>)
  document.getElementById('toolScreenshot').onclick = async () => {
    const wcId = mainView.getWebContentsId();
    const dataUrl = await window.nova.webview.capture(wcId);
    if (!dataUrl) return;
    const img = new Image();
    img.src = dataUrl; img.style.maxWidth = '100%'; img.style.borderRadius = '8px';
    const box = document.getElementById('previewBox');
    box.innerHTML = ''; box.appendChild(img);
  };

   // Paste Recent from clipboard history
  document.getElementById('toolPasteRecent').onclick = async () => {
    const items = (window.NovaState.clipboardHistory || []).slice(-10).reverse();
    if (!items.length) return alert('No clipboard history');
    const pick = items[0];
    await window.nova.clipboard.writeText(pick);
    alert('Copied to clipboard:\n' + pick.slice(0, 200));
  };
})();
