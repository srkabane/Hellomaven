(function(){
  const key = 'sessions';

  async function save(name){
    const tabs = window.NovaState.tabs.map(t => ({ title: t.title, url: t.url }));
    await window.nova.sessions.save(name, tabs);
    alert('Session saved');
  }
  async function list(){ return await window.nova.sessions.list(); }
  async function restore(name){
    const tabs = await window.nova.sessions.restore(name);
    tabs.forEach(t => window.NovaAPI.openUrl(t.url));
  }

  // minimal UI via command bar
  window.NovaSessions = { save, list, restore };
})();
