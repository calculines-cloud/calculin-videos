// Animación de fiesta, compartida por la pantalla del anfitrión y la de la tele.
// Los niveles de respuesta (toque, revelar, fiesta) siguen la idea de «feedback tiers» de la skill game-feel
// de gamedev-skills/awesome-gamedev-agent-skills (Apache-2.0); el código es propio.
export const quieto = () => document.body.classList.contains('quieto') || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DURA = { toque: 700, revela: 1100, bien: 900, mal: 600, fiesta: 1300, podio: 3200 };

/** Confeti recortado al escenario: nunca cae sobre el vídeo de YouTube, que no se puede tapar. */
export function confeti(espera = 0) {
  if (quieto()) return;
  setTimeout(() => {
    const r = document.querySelector('.escenario')?.getBoundingClientRect();
    if (!r) return;
    const d = document.createElement('div');
    d.className = 'confeti'; d.setAttribute('aria-hidden', 'true');
    d.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    d.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;--d:${(Math.random() * .9).toFixed(2)}s;--g:${Math.round(Math.random() * 900 - 450)}deg;--x:${Math.round(Math.random() * 200 - 100)}px;background:var(--c${1 + Math.floor(Math.random() * 5)})"></i>`).join('');
    document.body.append(d);
    setTimeout(() => d.remove(), 4500);
  }, espera);
}
