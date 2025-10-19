(function(){
  const mainView = document.getElementById('mainView');
  const tabs = window.NovaState.tabs;

  // Sleep inactive tabs after 10 minutes
  setInterval(() => {
    const now = Date.now();
    tabs.forEach(t => {
      if (window.NovaState.activeTabId !== t.id && !t.sleeping && now - (t.lastActive||0) > 10*60*1000) {
        t.sleeping = true;
        // discard by navigating to blank data URL
        if (mainView.getURL() === t.url) return; // don't blank active view
      }
    });
  }, 60*1000);

  mainView.addEventListener('did-start-navigation', () => {
    const tab = tabs.find(x => x.id === window.NovaState.activeTabId);
    if (tab) {
      tab.url = mainView.getURL();
      tab.lastActive = Date.now();
      tab.sleeping = false;
    }
  });
})();
