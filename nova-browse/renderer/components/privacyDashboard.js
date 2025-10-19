(function(){
  const root = document.getElementById('privacyDashboard');
  root.innerHTML = `<h3>Privacy Dashboard</h3>
  <div id="privacyStats"></div>
  <label><input type="checkbox" id="darkForAll"/> Night mode for all sites</label>`;

  const mainView = document.getElementById('mainView');
  const stats = { blocked: 0 };

  window.nova.privacy.onBlocked(() => {
    stats.blocked += 1;
    update();
  });

  function update(){
    document.getElementById('privacyStats').textContent = `Trackers blocked: ${stats.blocked}`;
  }
  update();

  const toggle = document.getElementById('darkForAll');
  toggle.addEventListener('change', () => {
    const enable = toggle.checked;
    mainView.executeJavaScript(`
      (function(){
        let style = document.getElementById('nova-global-dark');
        if (${enable}){
          if(!style){
            style = document.createElement('style');
            style.id = 'nova-global-dark';
            style.textContent = 'html{filter:invert(1) hue-rotate(180deg)} img,video,canvas{filter:invert(1) hue-rotate(180deg)}';
            document.head.appendChild(style);
          }
        } else {
          style?.remove();
        }
      })();
    `);
  });
})();
