(() => {
  const modules = window.AstroModules || {};
  let activeTab = 'moonphases';
  let lastTime = performance.now();

  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');
  const toggleThemeBtn = document.getElementById('toggleTheme');

  // Initialize all modules once
  Object.values(modules).forEach((m) => m.init && m.init());

  function switchTab(name) {
    activeTab = name;
    tabBtns.forEach((btn) => {
      const isAct = btn.dataset.tab === name;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    tabPanels.forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${name}`);
    });
    if (modules[activeTab] && modules[activeTab].resize) {
      requestAnimationFrame(() => modules[activeTab].resize());
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  toggleThemeBtn.addEventListener('click', () => {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    html.setAttribute('data-theme', next);
    toggleThemeBtn.textContent = next === 'light' ? '☾' : '☀';
    if (modules[activeTab] && modules[activeTab].render) modules[activeTab].render();
  });

  window.addEventListener('resize', () => {
    if (modules[activeTab] && modules[activeTab].resize) modules[activeTab].resize();
  });

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (modules[activeTab] && modules[activeTab].tick) {
      modules[activeTab].tick(dt);
    }
    requestAnimationFrame(loop);
  }

  // Initial resize for default tab
  switchTab('moonphases');
  requestAnimationFrame(loop);

  // Register Offline PWA Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
