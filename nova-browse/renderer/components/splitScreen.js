(function(){
  const split = document.getElementById('splitContainer');
  const a = document.getElementById('viewA');
  const b = document.getElementById('viewB');
  const splitter = document.getElementById('splitter');
  const mainView = document.getElementById('mainView');

  let dragging = false;
  splitter.addEventListener('mousedown', () => dragging = true);
  window.addEventListener('mouseup', () => dragging = false);
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const rect = split.getBoundingClientRect();
    const ratio = Math.min(0.8, Math.max(0.2, (e.clientX - rect.left) / rect.width));
    split.style.gridTemplateColumns = `${ratio*100}% 6px ${(1-ratio)*100}%`;
  });

  function enableSplit(urlLeft, urlRight){
    split.classList.remove('hidden');
    mainView.classList.add('hidden');
    a.src = urlLeft || 'https://developer.mozilla.org';
    b.src = urlRight || 'https://news.ycombinator.com';
  }

  function disableSplit(){
    split.classList.add('hidden');
    mainView.classList.remove('hidden');
  }

  window.NovaSplit = { enableSplit, disableSplit };
})();
