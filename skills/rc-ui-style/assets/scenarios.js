(() => {
  'use strict';
  const root = document.body;
  const button = document.getElementById('scenario-theme');
  if (!button) return;

  function renderTheme() {
    const dark = root.dataset.theme === 'dark';
    button.textContent = dark ? '切换浅色' : '切换深色';
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute('aria-label', dark ? '切换为浅色主题' : '切换为深色主题');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }

  button.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    renderTheme();
  });

  renderTheme();
})();