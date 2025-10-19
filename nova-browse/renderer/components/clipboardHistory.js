(function(){
  const hist = window.NovaState.clipboardHistory;
  document.addEventListener('copy', () => {
    const t = window.getSelection()?.toString();
    if (t) { hist.push(t); window.NovaAPI.saveClipboardHistory(); }
  });

  // Simple UI via command bar command could show later
})();
