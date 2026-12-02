// Applies the saved theme before the first paint, so the page never flashes the other one.
try {
  const saved = localStorage.getItem('portal-theme');
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
} catch {}
