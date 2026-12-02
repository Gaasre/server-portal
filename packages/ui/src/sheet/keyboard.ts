const typing =
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="file"], [type="color"], [type="hidden"], [type="image"]), textarea, [contenteditable]';

let users = 0;
let stop = () => {};

/**
 * Keeps --keyboard-overlap on the page: how much of the box that fixed elements sit in the on-screen
 * keyboard covers. ui-sdk works this out from window.innerHeight, but some iOS browsers shrink that box
 * for the keyboard while innerHeight keeps the full height, so a sheet was lifted by the keyboard twice.
 * Measuring the box itself is right either way. Returns a function that stops it.
 */
export function followKeyboard(): () => void {
  if (users++ === 0) stop = start();
  return () => {
    if (--users === 0) stop();
  };
}

function start() {
  const view = window.visualViewport;
  if (!view) return () => {};
  const root = document.documentElement;
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;top:0;bottom:0;left:0;width:0;visibility:hidden;pointer-events:none';
  document.body.append(box);

  const measure = (event?: Event) => {
    // Moving from one field to the next keeps the keyboard up.
    const next = event instanceof FocusEvent && event.type === 'focusout' ? event.relatedTarget : null;
    if (next instanceof Element && next.matches(typing)) return;
    const field = document.activeElement?.matches(typing) ?? false;
    // A pinch zoom shrinks the part you can see too, with no keyboard.
    const covered = box.getBoundingClientRect().bottom - view.offsetTop - view.height;
    const px = field && view.scale <= 1.01 ? Math.max(0, Math.round(covered)) : 0;
    root.style.setProperty('--keyboard-overlap', `${px}px`);
  };

  measure();
  view.addEventListener('resize', measure);
  view.addEventListener('scroll', measure);
  document.addEventListener('focusin', measure);
  document.addEventListener('focusout', measure);
  return () => {
    view.removeEventListener('resize', measure);
    view.removeEventListener('scroll', measure);
    document.removeEventListener('focusin', measure);
    document.removeEventListener('focusout', measure);
    box.remove();
    root.style.removeProperty('--keyboard-overlap');
  };
}
