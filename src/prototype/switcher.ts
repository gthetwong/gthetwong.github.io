// PROTOTYPE — floating variant switcher. Dev-only (gated by the caller).
// Switching does a full navigation so each variant's WebGL/audio state starts clean.

export function mountSwitcher(keys: string[], current: string, name: string) {
  const bar = document.createElement('div');
  bar.setAttribute('data-prototype-switcher', '');
  bar.innerHTML = `
    <button data-dir="-1" aria-label="Previous variant">←</button>
    <span><b>${current}</b> ${name}</span>
    <button data-dir="1" aria-label="Next variant">→</button>
  `;
  const style = document.createElement('style');
  style.textContent = `
    [data-prototype-switcher] {
      position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%);
      z-index: 2147483647; display: flex; align-items: center; gap: 4px;
      padding: 4px; border-radius: 999px; background: #ff3b00; color: #fff;
      font: 500 13px/1 ui-sans-serif, system-ui, sans-serif;
      box-shadow: 0 6px 24px rgba(0,0,0,.35); user-select: none;
    }
    [data-prototype-switcher] span { padding: 0 10px; white-space: nowrap; }
    [data-prototype-switcher] button {
      all: unset; cursor: pointer; width: 30px; height: 30px; border-radius: 999px;
      display: grid; place-items: center; background: rgba(0,0,0,.18);
    }
    [data-prototype-switcher] button:hover { background: rgba(0,0,0,.35); }
  `;
  document.head.append(style);
  document.body.append(bar);

  const go = (dir: number) => {
    const i = keys.indexOf(current);
    const next = keys[(i + dir + keys.length) % keys.length];
    const url = new URL(location.href);
    url.searchParams.set('variant', next);
    location.replace(url);
  };
  bar.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b) go(Number(b.dataset.dir));
  });
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, [contenteditable]')) return;
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
}
