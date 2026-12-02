import { createSignal } from 'solid-js';

export type ThemeChoice = 'device' | 'light' | 'dark';
const KEY = 'portal-theme';

function saved(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'device';
  } catch {
    return 'device';
  }
}

const [theme, setThemeSignal] = createSignal<ThemeChoice>(saved());

export { theme };

/** Follows the device, or holds light or dark. The two cross-fade where the browser can. */
export function setTheme(choice: ThemeChoice) {
  const run = () => {
    if (choice === 'device') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = choice;
  };
  try {
    if (choice === 'device') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {}
  setThemeSignal(choice);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !calm) document.startViewTransition(run);
  else run();
}
